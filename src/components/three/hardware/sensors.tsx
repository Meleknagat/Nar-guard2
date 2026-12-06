"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useSim } from "@/lib/sim/store";
import { physicalAt } from "@/lib/sim/engine";
import { Chip, Header, Led, M, PCB_T, Pcb, Trimmer, useCanvasTexture } from "./parts";

/* ========================================================== Breadboard */

export const BB_W = 8.25;
export const BB_D = 5.5;
export const BB_H = 0.85;
export const BB_COLS = 30;
/** x of breadboard column c (0..29) */
export const bbX = (c: number) => -3.683 + c * 0.254;
/** z of terminal row: 0..4 = a..e (back half), 5..9 = f..j (front half) */
export const bbZ = (r: number) => (r < 5 ? -1.29 + r * 0.254 : 0.27 + (r - 5) * 0.254);
export const BB_RAIL_Z = { backPlus: -2.2, backMinus: -1.95, frontMinus: 1.95, frontPlus: 2.2 };

export function Breadboard() {
  const tex = useCanvasTexture(1650, 1100, (ctx, W, H) => {
    ctx.fillStyle = "#efede6";
    ctx.fillRect(0, 0, W, H);
    const X = (x: number) => ((x + BB_W / 2) / BB_W) * W;
    const Z = (z: number) => ((z + BB_D / 2) / BB_D) * H;
    const hole = (x: number, z: number) => {
      ctx.fillStyle = "#2a2a28";
      ctx.fillRect(X(x) - 8, Z(z) - 8, 16, 16);
    };
    for (let c = 0; c < BB_COLS; c++) for (let r = 0; r < 10; r++) hole(bbX(c), bbZ(r));
    // power rails: 25 holes in 5 groups
    for (const rz of Object.values(BB_RAIL_Z)) {
      for (let g = 0; g < 5; g++)
        for (let k = 0; k < 5; k++) hole(-3.3 + g * 1.5 + k * 0.254, rz);
    }
    // center groove
    ctx.fillStyle = "#cfccc2";
    ctx.fillRect(0, Z(-0.09), W, Z(0.09) - Z(-0.09));
    // rail lines
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#d33a2c";
    ctx.beginPath();
    ctx.moveTo(X(-3.8), Z(-2.42));
    ctx.lineTo(X(3.8), Z(-2.42));
    ctx.moveTo(X(-3.8), Z(2.42));
    ctx.lineTo(X(3.8), Z(2.42));
    ctx.stroke();
    ctx.strokeStyle = "#2b5fc4";
    ctx.beginPath();
    ctx.moveTo(X(-3.8), Z(-1.73));
    ctx.lineTo(X(3.8), Z(-1.73));
    ctx.moveTo(X(-3.8), Z(1.73));
    ctx.lineTo(X(3.8), Z(1.73));
    ctx.stroke();
    ctx.fillStyle = "#8a877d";
    ctx.font = "600 24px Arial, sans-serif";
    ctx.textAlign = "center";
    for (let c = 0; c < BB_COLS; c += 5) ctx.fillText(String(c + 1), X(bbX(c)), Z(-1.52));
    ["a", "b", "c", "d", "e"].forEach((l, i) => ctx.fillText(l, X(-3.95), Z(bbZ(i)) + 8));
    ["f", "g", "h", "i", "j"].forEach((l, i) => ctx.fillText(l, X(-3.95), Z(bbZ(i + 5)) + 8));
  });
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#e6e3da", roughness: 0.7 });
    const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    return [side, side, top, side, side, side];
  }, [tex]);
  return (
    <mesh position={[0, BB_H / 2, 0]} material={mats} castShadow receiveShadow>
      <boxGeometry args={[BB_W, BB_H, BB_D]} />
    </mesh>
  );
}

/* ---------------------------------------------------------------------- */
/* Sensor modules are modelled lying flat with their pin row on the +z edge,
   then stood up (rotation X +90°) so the pins go down into the breadboard
   and the components face the viewer (+z). */

function StandUp({ children, d, lift = 0.35 }: { children: React.ReactNode; d: number; lift?: number }) {
  return (
    <group position={[0, BB_H + lift + d / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
      {children}
    </group>
  );
}

function PinRow({ n, d }: { n: number; d: number }) {
  // Male pins sticking out of the +z edge (they become vertical once stood up)
  return (
    <group position={[0, PCB_T / 2, d / 2]}>
      <Header count={n} female={false} pinLen={0.01} position={[0, -PCB_T - 0.12, 0.12]} />
      {Array.from({ length: n }).map((_, i) => (
        <mesh key={i} position={[-((n - 1) * 0.254) / 2 + i * 0.254, 0, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
          <boxGeometry args={[0.064, 0.9, 0.064]} />
          <primitive object={M.gold()} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

/* ================================================================ DHT11 */

export function DHT11Module() {
  const grid = useCanvasTexture(256, 320, (ctx, W, H) => {
    ctx.fillStyle = "#2f80d8";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#123a6b";
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < 4; c++) ctx.fillRect(22 + c * 56, 22 + r * 42, 38, 22);
  });
  const mats = useMemo(() => {
    const side = M.bluePlastic();
    const top = new THREE.MeshStandardMaterial({ map: grid, roughness: 0.45 });
    return [side, side, top, side, side, side];
  }, [grid]);
  const cloud = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!cloud.current) return;
    const s = useSim.getState();
    const p = physicalAt(s.controls, s.effects, s.simTime);
    const k = p.breath;
    cloud.current.visible = k > 0.02;
    cloud.current.scale.setScalar(0.6 + k * 1.4);
    (cloud.current.material as THREE.MeshBasicMaterial).opacity = k * 0.35;
  });
  const d = 2.4;
  return (
    <StandUp d={d}>
      <Pcb w={1.5} d={d} color="#1d3f8a" chamfer={0.08} />
      <mesh position={[0, PCB_T + 0.3, -0.25]} material={mats} castShadow>
        <boxGeometry args={[1.25, 0.58, 1.6]} />
      </mesh>
      <PinRow n={3} d={d} />
      <mesh ref={cloud} position={[0, 1.4, -0.3]} visible={false}>
        <sphereGeometry args={[0.8, 18, 14]} />
        <meshBasicMaterial color="#cfe8ff" transparent opacity={0} depthWrite={false} />
      </mesh>
    </StandUp>
  );
}

/* ================================================================= MQ-2 */

export function MQ2Module() {
  const meshTex = useCanvasTexture(256, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(220,224,228,1)";
    ctx.lineWidth = 5;
    for (let i = 0; i <= W; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, H);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(W, i);
      ctx.stroke();
    }
  });
  useMemo(() => {
    meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping;
    meshTex.repeat.set(4, 2);
  }, [meshTex]);
  const heater = useRef<THREE.MeshStandardMaterial>(null);
  const heaterLight = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const s = useSim.getState();
    const p = physicalAt(s.controls, s.effects, s.simTime);
    const smokeK = Math.min(1, Math.max(0, (p.smoke - s.controls.smokeBase) / 60));
    const breathe = 0.85 + Math.sin(clock.elapsedTime * 2.2) * 0.15;
    if (heater.current) heater.current.emissiveIntensity = (2.2 + smokeK * 3) * breathe;
    if (heaterLight.current) heaterLight.current.intensity = (0.6 + smokeK * 1.6) * breathe;
  });
  const d = 3.2;
  return (
    <StandUp d={d}>
      <Pcb w={2.1} d={d} color="#1b3d84" chamfer={0.1} />
      <group position={[0, 0, -0.45]}>
        <mesh position={[0, PCB_T + 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.95, 0.95, 0.3, 32]} />
          <primitive object={M.bakelite()} attach="material" />
        </mesh>
        <mesh position={[0, PCB_T + 0.32, 0]}>
          <cylinderGeometry args={[0.86, 0.86, 0.06, 32]} />
          <primitive object={M.steel()} attach="material" />
        </mesh>
        {/* heater element seen through the mesh */}
        <mesh position={[0, PCB_T + 0.62, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.45, 20]} />
          <meshStandardMaterial ref={heater} color="#ff7a2a" emissive="#ff5a12" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        <pointLight ref={heaterLight} position={[0, PCB_T + 0.9, 0]} color="#ff7a2a" intensity={0.6} distance={3} decay={2} />
        {/* stainless double mesh cap */}
        <mesh position={[0, PCB_T + 0.72, 0]} castShadow>
          <cylinderGeometry args={[0.82, 0.82, 0.78, 40, 1, true]} />
          <meshStandardMaterial
            color="#d9dde2"
            metalness={0.85}
            roughness={0.35}
            alphaMap={meshTex}
            transparent
            alphaTest={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, PCB_T + 1.11, 0]}>
          <cylinderGeometry args={[0.82, 0.82, 0.02, 40]} />
          <meshStandardMaterial color="#d9dde2" metalness={0.85} roughness={0.35} alphaMap={meshTex} transparent alphaTest={0.3} />
        </mesh>
      </group>
      <Trimmer position={[0.55, 0, 0.9]} />
      <Chip w={0.5} d={0.4} position={[-0.45, 0, 0.85]} legs={2} legCount={4} />
      <Led color="#ff3b30" position={[-0.6, 0, 1.25]} intensity={() => 0.55} />
      <Led
        color="#3cff7a"
        position={[-0.25, 0, 1.25]}
        intensity={() => {
          const s = useSim.getState();
          const p = physicalAt(s.controls, s.effects, s.simTime);
          return p.smoke > s.controls.smokeBase + 25 ? 0.9 : 0;
        }}
      />
      <PinRow n={4} d={d} />
    </StandUp>
  );
}

/* ======================================================== Photoresistor */

export function LDRModule() {
  const ldrTex = useCanvasTexture(128, 128, (ctx, W, H) => {
    ctx.fillStyle = "#c8532d";
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f3e3b5";
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const y = 24 + i * 16;
      ctx.moveTo(26, y);
      ctx.lineTo(102, y);
      if (i < 5) ctx.lineTo(i % 2 ? 26 : 102, y + 16);
    }
    ctx.stroke();
  });
  const cover = useRef<THREE.Group>(null);
  const torch = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const s = useSim.getState();
    const p = physicalAt(s.controls, s.effects, s.simTime);
    if (cover.current) {
      const target = p.covered ? 0.45 : 2.6;
      cover.current.position.y += (target - cover.current.position.y) * Math.min(1, dt * 8);
      cover.current.visible = cover.current.position.y < 2.5;
    }
    if (torch.current) torch.current.visible = p.torch;
  });
  const d = 3.0;
  return (
    <StandUp d={d}>
      <Pcb w={1.45} d={d} color="#1a1f2a" chamfer={0.08} />
      <group position={[0, 0, -1.05]}>
        <mesh position={[0, PCB_T + 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.27, 32]} />
          <meshStandardMaterial map={ldrTex} roughness={0.3} />
        </mesh>
        <mesh position={[0, PCB_T + 0.2, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.24, 32]} />
          <meshStandardMaterial color="#d8c9a0" roughness={0.3} transparent opacity={0.8} />
        </mesh>
        {/* hand / cache lowering onto the sensor */}
        <group ref={cover} position={[0, 2.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.3, 0.12, 1.3]} />
            <meshStandardMaterial color="#2a2522" roughness={0.9} />
          </mesh>
        </group>
        {/* torch light cone */}
        <group ref={torch} visible={false}>
          <mesh position={[0, 1.6, 0]}>
            <coneGeometry args={[0.7, 2.6, 32, 1, true]} />
            <meshBasicMaterial color="#fff6d8" transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight position={[0, 1.2, 0]} color="#fff3d0" intensity={4} distance={4} />
        </group>
      </group>
      <Trimmer position={[0.0, 0, 0.0]} />
      <Chip w={0.45} d={0.4} position={[-0.2, 0, 0.85]} legs={2} legCount={4} />
      <Led color="#ff3b30" position={[0.4, 0, 0.75]} intensity={() => 0.5} />
      <Led
        color="#3cff7a"
        position={[0.4, 0, 1.0]}
        intensity={() => {
          const s = useSim.getState();
          const p = physicalAt(s.controls, s.effects, s.simTime);
          return p.light < 500 ? 0.8 : 0;
        }}
      />
      <PinRow n={4} d={d} />
    </StandUp>
  );
}

/* ========================================== KY-026 — pending, hologram */

export function KY026Ghost() {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const s = useSim.getState();
    const on = s.controls.ky026Preview;
    if (mat.current) mat.current.opacity = (on ? 0.55 : 0.28) + Math.sin(clock.elapsedTime * 3) * 0.06;
    if (flame.current) {
      const p = physicalAt(s.controls, s.effects, s.simTime);
      flame.current.visible = p.flame === 1;
      flame.current.scale.y = 1 + Math.sin(clock.elapsedTime * 18) * 0.12;
    }
  });
  const d = 3.0;
  return (
    <StandUp d={d}>
      <group>
        <mesh position={[0, PCB_T / 2, 0]}>
          <boxGeometry args={[1.45, PCB_T, d]} />
          <meshBasicMaterial ref={mat} color="#c9a8ff" wireframe transparent opacity={0.3} />
        </mesh>
        <mesh position={[0, PCB_T + 0.45, -1.0]}>
          <cylinderGeometry args={[0.25, 0.25, 0.6, 16, 1, true]} />
          <meshBasicMaterial color="#c9a8ff" wireframe transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, PCB_T + 0.78, -1.0]}>
          <sphereGeometry args={[0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color="#c9a8ff" wireframe transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, PCB_T + 0.3, 0.1]}>
          <boxGeometry args={[0.9, 0.6, 0.9]} />
          <meshBasicMaterial color="#c9a8ff" wireframe transparent opacity={0.35} />
        </mesh>
        {/* flame (only in the explicit KY-026 preview) */}
        <mesh ref={flame} position={[0, PCB_T + 1.8, -1.0]} visible={false}>
          <coneGeometry args={[0.28, 0.9, 16]} />
          <meshBasicMaterial color="#ff9a2e" toneMapped={false} transparent opacity={0.9} />
        </mesh>
      </group>
    </StandUp>
  );
}

/* ================================================================ Wires */

export function Wire({
  from,
  to,
  color,
  lift = 1.4,
  ghost = false,
  radius = 0.055,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
  lift?: number;
  ghost?: boolean;
  radius?: number;
}) {
  const geo = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const top = Math.max(a.y, b.y) + lift;
    const mid = a.clone().lerp(b, 0.5);
    const curve = new THREE.CatmullRomCurve3([
      a,
      a.clone().add(new THREE.Vector3(0, 0.6, 0)),
      new THREE.Vector3(mid.x, top, mid.z),
      b.clone().add(new THREE.Vector3(0, 0.6, 0)),
      b,
    ]);
    return new THREE.TubeGeometry(curve, 64, radius, 8, false);
  }, [from, to, lift, radius]);
  return (
    <group>
      <mesh geometry={geo} castShadow={!ghost}>
        {ghost ? (
          <meshBasicMaterial color={color} transparent opacity={0.35} wireframe />
        ) : (
          <meshStandardMaterial color={color} roughness={0.45} />
        )}
      </mesh>
      {!ghost && (
        <>
          <mesh position={[from[0], from[1] + 0.3, from[2]]}>
            <boxGeometry args={[0.24, 0.55, 0.24]} />
            <primitive object={M.blackPlastic()} attach="material" />
          </mesh>
          <mesh position={[to[0], to[1] + 0.3, to[2]]}>
            <boxGeometry args={[0.24, 0.55, 0.24]} />
            <primitive object={M.blackPlastic()} attach="material" />
          </mesh>
        </>
      )}
    </group>
  );
}
