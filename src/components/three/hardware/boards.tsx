"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useSim } from "@/lib/sim/store";
import {
  Chip,
  ElCap,
  Header,
  Led,
  M,
  PCB_T,
  Pcb,
  SmdField,
  TactButton,
  drawTraces,
  useCanvasTexture,
} from "./parts";

const now = () => performance.now();
const flash = (at: number, ms = 140) => {
  const d = now() - at;
  return d >= 0 && d < ms ? 1 - d / ms : 0;
};
const flicker = (at: number, ms = 420) => {
  const d = now() - at;
  if (d < 0 || d > ms) return 0;
  return Math.sin(d * 0.09) > 0 ? 1 : 0.15;
};

/* =========================================================== Arduino Uno */

export const UNO_W = 6.86;
export const UNO_D = 5.34;
export const UNO_HEADER_H = 0.85;
/** SMA position on the shield (shield-local). The antenna mounts at SMA_TIP. */
export const SMA_Z = 0.3;
export const SMA_TIP: [number, number, number] = [-4.0, 0.16 + 0.32, SMA_Z];
/** Height at which a stacked shield's PCB starts. */
export const SHIELD_Y = PCB_T + UNO_HEADER_H;

function px(x: number, w: number, W: number) {
  return ((x + w / 2) / w) * W;
}
function pz(z: number, d: number, H: number) {
  return ((z + d / 2) / d) * H;
}

function useUnoTexture() {
  return useCanvasTexture(1400, 1090, (ctx, W, H) => {
    ctx.fillStyle = "#0a8790";
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.35;
    drawTraces(ctx, W, H, "#29b3bb", 7);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#f3f7f6";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const X = (x: number) => px(x, UNO_W, W);
    const Z = (z: number) => pz(z, UNO_D, H);
    ctx.font = "700 92px Arial, sans-serif";
    ctx.fillText("UNO", X(-0.55), Z(0.95));
    ctx.font = "600 28px Arial, sans-serif";
    ctx.fillText("R3", X(-0.55), Z(1.35));
    ctx.font = "600 30px Arial, sans-serif";
    ctx.fillText("DIGITAL (PWM~)", X(0.9), Z(-1.98));
    ctx.fillText("ANALOG IN", X(2.29), Z(2.0));
    ctx.fillText("POWER", X(0.25), Z(2.0));
    ctx.font = "500 20px Arial, sans-serif";
    const dig = ["AREF", "GND", "13", "12", "~11", "~10", "~9", "8"];
    dig.forEach((t, i) => ctx.fillText(t, X(-1.553 + 0.254 * (i + 2)), Z(-2.12)));
    const dig2 = ["7", "~6", "~5", "4", "~3", "2", "TX1", "RX0"];
    dig2.forEach((t, i) => ctx.fillText(t, X(1.14 + 0.254 * i), Z(-2.12)));
    const an = ["A0", "A1", "A2", "A3", "A4", "A5"];
    an.forEach((t, i) => ctx.fillText(t, X(1.66 + 0.254 * i), Z(2.15)));
    const pw = ["IOREF", "RST", "3V3", "5V", "GND", "GND", "VIN"];
    pw.forEach((t, i) => ctx.fillText(t, X(-0.385 + 0.254 * i), Z(2.15)));
    ctx.font = "600 22px Arial, sans-serif";
    ctx.fillText("L", X(-0.42), Z(-1.78));
    ctx.fillText("TX", X(-0.42), Z(-1.48));
    ctx.fillText("RX", X(-0.42), Z(-1.23));
    ctx.fillText("ON", X(2.6), Z(-1.2));
    ctx.font = "500 18px Arial, sans-serif";
    ctx.fillText("ICSP", X(2.92), Z(-0.62));
    ctx.fillText("RESET", X(-2.78), Z(-1.8));
  });
}

function useAtmegaLabel() {
  return useCanvasTexture(512, 110, (ctx, W, H) => {
    ctx.fillStyle = "#17181b";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#8b8f96";
    ctx.font = "600 30px Arial, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText("ATMEGA328P-PU", 30, H / 2 - 14);
    ctx.font = "400 20px Arial, sans-serif";
    ctx.fillText("1832  AU", 30, H / 2 + 22);
    ctx.beginPath();
    ctx.arc(14, H / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function ArduinoUno({ role }: { role: "node" | "gw" }) {
  const tex = useUnoTexture();
  const atmega = useAtmegaLabel();
  return (
    <group>
      <Pcb w={UNO_W} d={UNO_D} color="#0a8790" map={tex} chamfer={0.18} holes={[[-2.03, 2.42], [-1.9, -2.4], [3.18, 1.91], [3.18, -0.88]]} />
      {/* USB-B */}
      <group position={[-3.23, 0, -1.13]}>
        <mesh position={[0, PCB_T + 0.55, 0]} castShadow>
          <boxGeometry args={[1.65, 1.1, 1.2]} />
          <primitive object={M.silver()} attach="material" />
        </mesh>
        <mesh position={[-0.83, PCB_T + 0.55, 0]}>
          <boxGeometry args={[0.02, 0.8, 0.85]} />
          <meshStandardMaterial color="#1a1c1f" />
        </mesh>
      </group>
      {/* DC barrel jack */}
      <group position={[-2.93, 0, 1.89]}>
        <mesh position={[0, PCB_T + 0.55, 0]} castShadow>
          <boxGeometry args={[1.4, 1.1, 0.9]} />
          <primitive object={M.blackPlastic()} attach="material" />
        </mesh>
        <mesh position={[-0.71, PCB_T + 0.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.32, 0.32, 0.02, 20]} />
          <meshStandardMaterial color="#050505" />
        </mesh>
      </group>
      <ElCap position={[-1.85, 0, 1.6]} />
      <ElCap position={[-1.85, 0, 2.2]} r={0.28} h={0.55} />
      {/* regulator */}
      <mesh position={[-2.33, PCB_T + 0.08, 0.95]} castShadow>
        <boxGeometry args={[0.65, 0.16, 0.36]} />
        <primitive object={M.chip()} attach="material" />
      </mesh>
      {/* headers */}
      <Header count={10} position={[-0.41, 0, -2.41]} height={UNO_HEADER_H} />
      <Header count={8} position={[2.03, 0, -2.41]} height={UNO_HEADER_H} />
      <Header count={8} position={[0.25, 0, 2.42]} height={UNO_HEADER_H} />
      <Header count={6} position={[2.29, 0, 2.42]} height={UNO_HEADER_H} />
      <Header count={3} rows={2} female={false} pinLen={0.6} position={[2.92, 0, -0.12]} rotationY={Math.PI / 2} />
      <Header count={3} rows={2} female={false} pinLen={0.6} position={[-1.95, 0, -2.05]} />
      {/* ATmega328P DIP-28 in socket */}
      <group position={[1.27, 0, 0.67]}>
        <mesh position={[0, PCB_T + 0.07, 0]}>
          <boxGeometry args={[3.7, 0.14, 0.95]} />
          <primitive object={M.blackPlastic()} attach="material" />
        </mesh>
        <mesh position={[0, PCB_T + 0.32, 0]} castShadow>
          <boxGeometry args={[3.56, 0.34, 0.75]} />
          <meshStandardMaterial map={atmega} roughness={0.5} />
        </mesh>
        {Array.from({ length: 14 }).map((_, i) => (
          <group key={i}>
            <mesh position={[-1.65 + i * 0.254, PCB_T + 0.2, 0.41]}>
              <boxGeometry args={[0.07, 0.18, 0.06]} />
              <primitive object={M.silver()} attach="material" />
            </mesh>
            <mesh position={[-1.65 + i * 0.254, PCB_T + 0.2, -0.41]}>
              <boxGeometry args={[0.07, 0.18, 0.06]} />
              <primitive object={M.silver()} attach="material" />
            </mesh>
          </group>
        ))}
      </group>
      {/* 16U2 USB chip */}
      <Chip w={0.5} d={0.5} h={0.09} position={[-1.63, 0, -0.73]} legs={4} legCount={6} />
      {/* crystal */}
      <mesh position={[-0.95, PCB_T + 0.18, -0.15]} rotation={[0, 0, 0]} castShadow>
        <capsuleGeometry args={[0.18, 0.5, 6, 12]} />
        <primitive object={M.silver()} attach="material" />
      </mesh>
      <TactButton position={[-2.78, 0, -2.23]} cap="#b22c2c" />
      <SmdField
        items={[
          [-0.2, -0.4],
          [0.1, -0.4],
          [-0.2, -0.9, 1.57],
          [0.5, -1.0],
          [0.9, -1.0],
          [-1.2, 0.5],
          [-1.2, 0.9],
          [2.5, -1.8],
          [2.2, -1.5, 1.57],
          [-0.7, 1.6],
          [-0.3, 1.6],
        ]}
      />
      {/* LEDs: L is on D13 (SPI clock of the radio) → flickers on radio activity; TX = USB serial out */}
      <Led
        color="#ffb02e"
        position={[-0.68, 0, -1.78]}
        intensity={() => {
          const s = useSim.getState();
          return role === "node" ? flicker(s.txAt) : flicker(s.gwRxAt - 120);
        }}
      />
      <Led
        color="#ffb02e"
        position={[-0.68, 0, -1.48]}
        intensity={() => (role === "gw" ? flash(useSim.getState().gwRxAt, 260) : 0)}
      />
      <Led color="#ffb02e" position={[-0.68, 0, -1.23]} intensity={() => 0} />
      <Led color="#41ff7a" position={[2.6, 0, -1.5]} intensity={() => 0.45} />
    </group>
  );
}

/* ====================================================== Dragino shield */

function useShieldTexture() {
  return useCanvasTexture(1400, 1090, (ctx, W, H) => {
    ctx.fillStyle = "#15212d";
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.45;
    drawTraces(ctx, W, H, "#26405a", 21);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#e9eef2";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const X = (x: number) => px(x, UNO_W, W);
    const Z = (z: number) => pz(z, UNO_D, H);
    ctx.font = "700 46px Arial, sans-serif";
    ctx.fillText("LoRa / GPS Shield", X(0.6), Z(1.55));
    ctx.font = "500 30px Arial, sans-serif";
    ctx.fillText("v1.3 · 868 MHz", X(0.6), Z(1.95));
    ctx.font = "500 22px Arial, sans-serif";
    ctx.fillText("DIO1  DIO2", X(0.05), Z(-1.05));
    ctx.fillText("GPS", X(2.15), Z(-0.95));
    ctx.fillText("ANT", X(-3.0), Z(SMA_Z - 0.45));
    ctx.strokeStyle = "#e9eef2";
    ctx.lineWidth = 3;
    ctx.strokeRect(X(-2.9), Z(-0.95), X(-1.05) - X(-2.9), Z(0.95) - Z(-0.95));
  });
}

export function DraginoShield() {
  const tex = useShieldTexture();
  return (
    <group>
      <Pcb w={UNO_W} d={UNO_D} color="#15212d" map={tex} chamfer={0.18} />
      {/* stacking female headers on top */}
      <Header count={10} position={[-0.41, 0, -2.41]} height={0.85} />
      <Header count={8} position={[2.03, 0, -2.41]} height={0.85} />
      <Header count={8} position={[0.25, 0, 2.42]} height={0.85} />
      <Header count={6} position={[2.29, 0, 2.42]} height={0.85} />
      {/* HopeRF HRF96 radio module (shield can) */}
      <group position={[-1.95, 0, 0]}>
        <mesh position={[0, PCB_T + 0.05, 0]}>
          <boxGeometry args={[1.7, 0.1, 1.7]} />
          <meshStandardMaterial color="#1f6b3a" roughness={0.6} />
        </mesh>
        <mesh position={[0, PCB_T + 0.22, 0]} castShadow>
          <boxGeometry args={[1.52, 0.24, 1.52]} />
          <primitive object={M.silver()} attach="material" />
        </mesh>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[-0.75 + i * 0.21, PCB_T + 0.06, 0.88]}>
            <boxGeometry args={[0.1, 0.05, 0.1]} />
            <primitive object={M.gold()} attach="material" />
          </mesh>
        ))}
      </group>
      {/* Edge SMA connector pointing outwards */}
      <group position={[-3.25, PCB_T + 0.32, SMA_Z]} rotation={[0, 0, Math.PI / 2]}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.64, 0.25, 0.64]} />
          <primitive object={M.gold()} attach="material" />
        </mesh>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.6, 6]} />
          <primitive object={M.gold()} attach="material" />
        </mesh>
      </group>
      {/* Quectel LC86L GPS + ceramic patch antenna */}
      <group position={[1.9, 0, -0.1]}>
        <mesh position={[0, PCB_T + 0.12, 0]} castShadow>
          <boxGeometry args={[1.3, 0.22, 1.3]} />
          <primitive object={M.silver()} attach="material" />
        </mesh>
        <mesh position={[0, PCB_T + 0.42, 0]} castShadow>
          <boxGeometry args={[1.2, 0.38, 1.2]} />
          <primitive object={M.ceramic()} attach="material" />
        </mesh>
        <mesh position={[0, PCB_T + 0.615, 0]}>
          <boxGeometry args={[0.82, 0.01, 0.82]} />
          <primitive object={M.silver()} attach="material" />
        </mesh>
        <mesh position={[0.18, PCB_T + 0.63, 0.18]}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 12]} />
          <primitive object={M.gold()} attach="material" />
        </mesh>
      </group>
      {/* DIO jumpers (original jumpers kept) */}
      <group position={[0.05, 0, -0.6]}>
        <Header count={3} rows={2} female={false} pinLen={0.5} />
        {[-0.254, 0, 0.254].map((x, i) => (
          <mesh key={i} position={[x, PCB_T + 0.5, 0]} castShadow>
            <boxGeometry args={[0.22, 0.5, 0.48]} />
            <meshStandardMaterial color={i === 1 ? "#1b1b1b" : "#2a2a2a"} roughness={0.5} />
          </mesh>
        ))}
      </group>
      <TactButton position={[-2.75, 0, 1.75]} />
      <Chip w={0.55} d={0.4} position={[0.3, 0, 0.6]} legs={2} legCount={4} />
      <SmdField items={[[-0.5, 0.4], [-0.5, 0.75], [0.9, 0.9, 1.57], [1.0, -1.4], [-0.9, -1.5], [2.7, 1.1]]} />
    </group>
  );
}

/* ========================================================= whip antenna */

/** 868 MHz whip on an SMA hinge. Origin = SMA tip; the whip stands vertical. */
export function WhipAntenna({ length = 8.5 }: { length?: number }) {
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.5, 6]} />
        <primitive object={M.gold()} attach="material" />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.65, 0, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.28, 0.5, 20]} />
        <primitive object={M.rubber()} attach="material" />
      </mesh>
      <mesh position={[-0.95, 0.2, 0]} castShadow>
        <sphereGeometry args={[0.3, 20, 16]} />
        <primitive object={M.rubber()} attach="material" />
      </mesh>
      <mesh position={[-0.95, 0.35 + length / 2, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.27, length, 20]} />
        <primitive object={M.rubber()} attach="material" />
      </mesh>
      <mesh position={[-0.95, 0.35 + length + 0.05, 0]}>
        <sphereGeometry args={[0.14, 16, 10]} />
        <primitive object={M.rubber()} attach="material" />
      </mesh>
    </group>
  );
}

/* ========================================================= Raspberry Pi */

export const RPI_W = 8.5;
export const RPI_D = 5.6;

function useRpiTexture() {
  return useCanvasTexture(1500, 988, (ctx, W, H) => {
    ctx.fillStyle = "#1c6a3b";
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.4;
    drawTraces(ctx, W, H, "#2f8a52", 3);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#f1f5f2";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const X = (x: number) => px(x, RPI_W, W);
    const Z = (z: number) => pz(z, RPI_D, H);
    ctx.font = "600 44px Arial, sans-serif";
    ctx.fillText("Raspberry Pi 3 Model B+", X(-0.6), Z(1.15));
    ctx.font = "500 22px Arial, sans-serif";
    ctx.fillText("PWR  ACT", X(-3.55), Z(-1.45));
    ctx.fillText("HDMI", X(-1.05), Z(1.65));
    ctx.fillText("CAMERA", X(0.25), Z(-0.25));
    ctx.fillText("DISPLAY", X(-3.85), Z(1.95));
    // gold mounting rings drawn on texture
    ctx.strokeStyle = "#d7b15b";
    ctx.lineWidth = 14;
    for (const [x, z] of [
      [-3.9, -2.45],
      [1.9, -2.45],
      [-3.9, 2.45],
      [1.9, 2.45],
    ] as const) {
      ctx.beginPath();
      ctx.arc(X(x), Z(z), 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

export function RaspberryPi3BPlus() {
  const tex = useRpiTexture();
  const act = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    if (!act.current) return;
    const d = now() - useSim.getState().piAt;
    act.current.emissiveIntensity = d >= 0 && d < 380 ? (Math.sin(d * 0.08) > 0 ? 6 : 0.3) : 0.15;
  });
  return (
    <group>
      <Pcb w={RPI_W} d={RPI_D} color="#1c6a3b" map={tex} chamfer={0.3} />
      {/* GPIO 2×20 */}
      <Header count={20} rows={2} female={false} pinLen={0.85} position={[-1.0, 0, -2.45]} />
      {/* SoC with heat spreader */}
      <mesh position={[-1.2, PCB_T + 0.09, -0.2]} castShadow>
        <boxGeometry args={[1.45, 0.12, 1.45]} />
        <primitive object={M.chip()} attach="material" />
      </mesh>
      <mesh position={[-1.2, PCB_T + 0.17, -0.2]} castShadow>
        <boxGeometry args={[1.25, 0.06, 1.25]} />
        <primitive object={M.silver()} attach="material" />
      </mesh>
      {/* wireless module can */}
      <mesh position={[-3.15, PCB_T + 0.1, -0.75]} castShadow>
        <boxGeometry args={[1.15, 0.18, 1.35]} />
        <primitive object={M.silver()} attach="material" />
      </mesh>
      {/* LAN7515 */}
      <Chip w={0.9} d={0.9} h={0.1} position={[1.55, 0, -0.2]} legs={4} legCount={8} />
      {/* USB double stacks */}
      {[-1.9, -0.1].map((z) => (
        <group key={z} position={[3.6, 0, z]}>
          <mesh position={[0, PCB_T + 0.8, 0]} castShadow>
            <boxGeometry args={[1.75, 1.6, 1.32]} />
            <primitive object={M.silver()} attach="material" />
          </mesh>
          {[0.45, 1.15].map((y) => (
            <mesh key={y} position={[0.88, PCB_T + y, 0]}>
              <boxGeometry args={[0.02, 0.48, 1.05]} />
              <meshStandardMaterial color="#111" />
            </mesh>
          ))}
        </group>
      ))}
      {/* Ethernet */}
      <group position={[3.45, 0, 1.78]}>
        <mesh position={[0, PCB_T + 0.68, 0]} castShadow>
          <boxGeometry args={[2.1, 1.35, 1.6]} />
          <primitive object={M.silver()} attach="material" />
        </mesh>
        <mesh position={[1.06, PCB_T + 0.6, 0]}>
          <boxGeometry args={[0.02, 0.9, 1.1]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[1.07, PCB_T + 1.15, 0.45]}>
          <boxGeometry args={[0.02, 0.15, 0.2]} />
          <meshStandardMaterial color="#ffcc33" emissive="#ffcc33" emissiveIntensity={0.6} toneMapped={false} />
        </mesh>
      </group>
      {/* HDMI */}
      <mesh position={[-1.05, PCB_T + 0.3, 2.35]} castShadow>
        <boxGeometry args={[1.5, 0.6, 1.15]} />
        <primitive object={M.silver()} attach="material" />
      </mesh>
      {/* micro USB power */}
      <mesh position={[-3.19, PCB_T + 0.15, 2.55]} castShadow>
        <boxGeometry args={[0.8, 0.3, 0.55]} />
        <primitive object={M.silver()} attach="material" />
      </mesh>
      {/* audio jack */}
      <group position={[1.1, 0, 2.3]}>
        <mesh position={[0, PCB_T + 0.3, 0]} castShadow>
          <boxGeometry args={[0.7, 0.6, 1.2]} />
          <primitive object={M.blackPlastic()} attach="material" />
        </mesh>
        <mesh position={[0, PCB_T + 0.3, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.2, 18]} />
          <primitive object={M.blackPlastic()} attach="material" />
        </mesh>
      </group>
      {/* CSI / DSI FPC connectors */}
      <mesh position={[0.25, PCB_T + 0.25, 0.4]} castShadow>
        <boxGeometry args={[0.45, 0.5, 2.2]} />
        <meshStandardMaterial color="#e8e2d0" roughness={0.6} />
      </mesh>
      <mesh position={[-3.85, PCB_T + 0.25, 1.1]} castShadow>
        <boxGeometry args={[0.45, 0.5, 2.0]} />
        <meshStandardMaterial color="#e8e2d0" roughness={0.6} />
      </mesh>
      {/* PoE header */}
      <Header count={2} rows={2} female={false} pinLen={0.6} position={[2.55, 0, -2.0]} />
      {/* LEDs */}
      <mesh position={[-3.95, PCB_T + 0.04, -1.2]}>
        <boxGeometry args={[0.16, 0.08, 0.1]} />
        <meshStandardMaterial color="#ff3030" emissive="#ff2020" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <mesh position={[-3.7, PCB_T + 0.04, -1.2]}>
        <boxGeometry args={[0.16, 0.08, 0.1]} />
        <meshStandardMaterial ref={act} color="#38ff6a" emissive="#38ff6a" emissiveIntensity={0.15} toneMapped={false} />
      </mesh>
      <SmdField items={[[-0.2, 0.7], [0.0, 1.6], [-2.2, 0.8], [-2.4, 1.3], [2.3, 0.9], [2.4, -1.0], [-2.2, -1.6], [0.6, -1.6]]} />
    </group>
  );
}

/** USB cable as a tube along a smooth curve with plugs at both ends. */
export function Cable({
  points,
  color = "#2b2f35",
  radius = 0.16,
  pulseColor,
  pulseAt,
}: {
  points: [number, number, number][];
  color?: string;
  radius?: number;
  pulseColor?: string;
  pulseAt?: () => number;
}) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), [points]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 96, radius, 10, false), [curve, radius]);
  const pulse = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!pulse.current || !pulseAt) return;
    const d = now() - pulseAt();
    const dur = 320;
    if (d >= 0 && d < dur) {
      pulse.current.visible = true;
      curve.getPointAt(Math.min(1, d / dur), pulse.current.position);
    } else pulse.current.visible = false;
  });
  return (
    <group>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {pulseColor && (
        <mesh ref={pulse} visible={false}>
          <sphereGeometry args={[radius * 2.2, 16, 12]} />
          <meshBasicMaterial color={pulseColor} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
