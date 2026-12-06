"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { easing } from "maath";
import { HARDWARE, type ComponentId } from "@/lib/content";
import { partRegistry, useLab } from "@/lib/labStore";
import { useSim } from "@/lib/sim/store";
import { ArduinoUno, Cable, DraginoShield, RaspberryPi3BPlus, SHIELD_Y, SMA_TIP, WhipAntenna } from "./boards";
import { BB_H, BB_RAIL_Z, Breadboard, DHT11Module, KY026Ghost, LDRModule, MQ2Module, Wire, bbX, bbZ } from "./sensors";

const HW = Object.fromEntries(HARDWARE.map((h) => [h.id, h]));

/* ------------------------------------------------------------------ Part */

interface PartProps {
  id: ComponentId;
  explode: [number, number, number];
  anchor: [number, number, number];
  interactive: boolean;
  scope: string; // registry prefix so two canvases don't collide
  index?: number;
  children: ReactNode;
}

function Part({ id, explode, anchor, interactive, scope, index, children }: PartProps) {
  const g = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const hovered = useLab((s) => s.hovered === id);
  const selected = useLab((s) => s.selected === id);
  const showLabels = useLab((s) => s.showLabels);
  const zero = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(...explode), [explode]);

  useEffect(() => {
    if (!inner.current) return;
    const key = `${scope}:${id}`;
    partRegistry.set(key, inner.current);
    return () => {
      partRegistry.delete(key);
    };
  }, [id, scope]);

  useFrame((_, dt) => {
    if (!g.current) return;
    const ex = interactive ? useLab.getState().exploded : false;
    easing.damp3(g.current.position, ex ? target : zero, 0.32, dt);
  });

  return (
    <group
      ref={g}
      onPointerOver={
        interactive
          ? (e) => {
              e.stopPropagation();
              useLab.getState().setHovered(id);
              document.body.style.cursor = "pointer";
            }
          : undefined
      }
      onPointerOut={
        interactive
          ? () => {
              if (useLab.getState().hovered === id) useLab.getState().setHovered(null);
              document.body.style.cursor = "";
            }
          : undefined
      }
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation();
              const cur = useLab.getState().selected;
              useLab.getState().select(cur === id ? null : id);
            }
          : undefined
      }
    >
      <group ref={inner}>{children}</group>
      {interactive && (hovered || selected) && <Brackets target={inner} color={selected ? "#ff6a2b" : "#5cf0c8"} />}
      {interactive && showLabels && (
        <Html position={anchor} center zIndexRange={[30, 10]} style={{ pointerEvents: "auto" }}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const cur = useLab.getState().selected;
              useLab.getState().select(cur === id ? null : id);
            }}
            onPointerEnter={() => useLab.getState().setHovered(id)}
            onPointerLeave={() => useLab.getState().setHovered(null)}
            className={`group flex items-center gap-2 whitespace-nowrap rounded-full border px-1 py-1 pr-1 text-left transition-colors focus-ring ${
              selected
                ? "border-[var(--ember)] bg-[rgba(255,106,43,0.18)]"
                : "border-[var(--line-2)] bg-[rgba(8,14,11,0.72)] hover:border-[var(--signal)]"
            }`}
            style={{ backdropFilter: "blur(8px)" }}
            aria-label={`${HW[id]?.name ?? id} — afficher les détails`}
          >
            <span
              className={`mono grid h-5 w-5 place-items-center rounded-full text-[10px] ${
                selected ? "bg-[var(--ember)] text-black" : "bg-[var(--ink)] text-black"
              } ${HW[id]?.status === "blocked" ? "!bg-[var(--sim)]" : ""}`}
            >
              {index ?? "•"}
            </span>
            <span
              className={`mono max-w-0 overflow-hidden text-[10px] uppercase tracking-[0.12em] text-[var(--ink)] transition-all duration-300 group-hover:max-w-[180px] group-hover:pr-2 ${
                hovered || selected ? "max-w-[180px] pr-2" : ""
              }`}
            >
              {HW[id]?.short}
            </span>
          </button>
        </Html>
      )}
    </group>
  );
}

/** HUD-style corner brackets around an object's bounding box (computed in parent space). */
function Brackets({ target, color }: { target: React.RefObject<THREE.Group | null>; color: string }) {
  const ref = useRef<THREE.LineSegments>(null);
  useLayoutEffect(() => {
    const t = target.current;
    const l = ref.current;
    if (!t || !l || !t.parent) return;
    t.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(t, true);
    const inv = new THREE.Matrix4().copy(t.parent.matrixWorld).invert();
    box.applyMatrix4(inv);
    box.expandByScalar(0.25);
    const { min, max } = box;
    const s = new THREE.Vector3().subVectors(max, min).multiplyScalar(0.22);
    const pts: number[] = [];
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) {
          const dx = x === min.x ? s.x : -s.x;
          const dy = y === min.y ? s.y : -s.y;
          const dz = z === min.z ? s.z : -s.z;
          pts.push(x, y, z, x + dx, y, z, x, y, z, x, y + dy, z, x, y, z, x, y, z + dz);
        }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    l.geometry.dispose();
    l.geometry = geo;
  });
  return (
    <lineSegments ref={ref}>
      <bufferGeometry />
      <lineBasicMaterial color={color} toneMapped={false} />
    </lineSegments>
  );
}

/* ------------------------------------------------------- wires visibility */

function WireGroup({ children, interactive }: { children: ReactNode; interactive: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const { exploded, showWires } = useLab.getState();
    g.current.visible = interactive ? !exploded && showWires : true;
  });
  return <group ref={g}>{children}</group>;
}

/* ============================================================ Node layout */

const UNO_Z = -4.2;
const BB_Z = 2.2;
const ROW_E_Z = BB_Z + bbZ(4) - 0.08; // modules stand in row e
const ROW_A_Z = BB_Z + bbZ(0); // wires leave from row a (behind the modules)
const ROW_B_Z = BB_Z + bbZ(1);
const HEADER_TOP = SHIELD_Y + 0.16 + 0.85;
const railHole = (x: number) => {
  // nearest power-rail hole (25 holes in 5 groups)
  let best = -3.3;
  for (let g = 0; g < 5; g++)
    for (let k = 0; k < 5; k++) {
      const hx = -3.3 + g * 1.5 + k * 0.254;
      if (Math.abs(hx - x) < Math.abs(best - x)) best = hx;
    }
  return best;
};

/** Pin positions on the shield's stacking headers (node assembly coordinates). */
export const NODE_PINS = {
  D5: [1.649, HEADER_TOP, UNO_Z - 2.41] as [number, number, number],
  A0: [1.655, HEADER_TOP, UNO_Z + 2.42] as [number, number, number],
  A1: [1.909, HEADER_TOP, UNO_Z + 2.42] as [number, number, number],
  A2: [2.163, HEADER_TOP, UNO_Z + 2.42] as [number, number, number],
  V5: [0.377, HEADER_TOP, UNO_Z + 2.42] as [number, number, number],
  GND: [0.631, HEADER_TOP, UNO_Z + 2.42] as [number, number, number],
};

const COLS = {
  dht: { center: 3, sig: 2, vcc: 3, gnd: 4 },
  ldr: { center: 11.5, sig: 10, vcc: 13, gnd: 12 },
  ky: { center: 17.5, sig: 16, vcc: 18, gnd: 17 },
  mq2: { center: 24.5, sig: 26, vcc: 23, gnd: 24 },
};
const colX = (c: number) => (Number.isInteger(c) ? bbX(c) : (bbX(Math.floor(c)) + bbX(Math.ceil(c))) / 2);
const hole = (c: number, z: number): [number, number, number] => [bbX(c), BB_H, z];

/** World-ish (assembly) position of the antenna tip for radio animations. */
export const NODE_ANTENNA_TOP: [number, number, number] = [SMA_TIP[0] - 0.95, SHIELD_Y + SMA_TIP[1] + 0.35 + 8.5, UNO_Z + SMA_TIP[2]];

export function NodeAssembly({ interactive = false, scope = "lab", wiresGlow = false }: { interactive?: boolean; scope?: string; wiresGlow?: boolean }) {
  const p = { interactive, scope };
  const wires = useMemo(
    () => [
      { from: hole(COLS.dht.sig, ROW_A_Z), to: NODE_PINS.D5, color: "#f5c93a", label: "D5", lift: 2.2 },
      { from: hole(COLS.ldr.sig, ROW_A_Z), to: NODE_PINS.A2, color: "#3ccf6e", label: "A2", lift: 1.4 },
      { from: hole(COLS.mq2.sig, ROW_A_Z), to: NODE_PINS.A0, color: "#ff8a2a", label: "A0", lift: 1.2 },
      { from: [railHole(-3.0), BB_H, BB_Z + BB_RAIL_Z.backPlus] as [number, number, number], to: NODE_PINS.V5, color: "#e0362c", label: "5V", lift: 1.0 },
      { from: [railHole(-2.4), BB_H, BB_Z + BB_RAIL_Z.backMinus] as [number, number, number], to: NODE_PINS.GND, color: "#1b1b1b", label: "GND", lift: 0.8 },
      ...[COLS.dht, COLS.ldr, COLS.mq2].flatMap((c) => [
        { from: hole(c.vcc, ROW_B_Z), to: [railHole(bbX(c.vcc)), BB_H, BB_Z + BB_RAIL_Z.backPlus] as [number, number, number], color: "#e0362c", label: "", lift: 0.35 },
        { from: hole(c.gnd, ROW_B_Z), to: [railHole(bbX(c.gnd)) + 0.127, BB_H, BB_Z + BB_RAIL_Z.backMinus] as [number, number, number], color: "#1b1b1b", label: "", lift: 0.3 },
      ]),
    ],
    [],
  );
  const glowRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!glowRef.current) return;
    glowRef.current.visible = wiresGlow || (interactive && useLab.getState().showWires && !useLab.getState().exploded);
    glowRef.current.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
      if (m) m.opacity = 0.25 + 0.25 * Math.sin(clock.elapsedTime * 3 - i);
    });
  });

  return (
    <group>
      <Part id="uno-node" index={1} explode={[0, -0.6, -1.6]} anchor={[-2.9, 1.5, UNO_Z + 2.0]} {...p}>
        <group position={[0, 0, UNO_Z]}>
          <ArduinoUno role="node" />
        </group>
      </Part>
      <Part id="shield-node" index={2} explode={[0, 3.2, -1.6]} anchor={[-1.95, SHIELD_Y + 0.9, UNO_Z]} {...p}>
        <group position={[0, SHIELD_Y, UNO_Z]}>
          <DraginoShield />
        </group>
      </Part>
      <Part id="antenna-node" index={3} explode={[-1.2, 4.6, -1.6]} anchor={[NODE_ANTENNA_TOP[0], 7.5, NODE_ANTENNA_TOP[2]]} {...p}>
        <group position={[SMA_TIP[0], SHIELD_Y + SMA_TIP[1], UNO_Z + SMA_TIP[2]]}>
          <WhipAntenna />
        </group>
      </Part>
      <Part id="breadboard" index={4} explode={[0, -0.4, 2.2]} anchor={[3.6, 1.1, BB_Z + 2.4]} {...p}>
        <group position={[0, 0, BB_Z]}>
          <Breadboard />
        </group>
      </Part>
      <Part id="dht11" index={5} explode={[-0.8, 2.6, 3.6]} anchor={[colX(COLS.dht.center), 4.3, ROW_E_Z + 1.0]} {...p}>
        <group position={[colX(COLS.dht.center), 0, ROW_E_Z]}>
          <DHT11Module />
        </group>
      </Part>
      <Part id="ldr" index={6} explode={[-0.2, 3.2, 3.6]} anchor={[colX(COLS.ldr.center), 4.8, ROW_E_Z + 0.9]} {...p}>
        <group position={[colX(COLS.ldr.center), 0, ROW_E_Z]}>
          <LDRModule />
        </group>
      </Part>
      <Part id="ky026" index={7} explode={[0.2, 3.2, 3.6]} anchor={[colX(COLS.ky.center), 4.8, ROW_E_Z + 0.9]} {...p}>
        <group position={[colX(COLS.ky.center), 0, ROW_E_Z]}>
          <KY026Ghost />
        </group>
      </Part>
      <Part id="mq2" index={8} explode={[0.8, 2.6, 3.6]} anchor={[colX(COLS.mq2.center), 5.0, ROW_E_Z + 1.6]} {...p}>
        <group position={[colX(COLS.mq2.center), 0, ROW_E_Z]}>
          <MQ2Module />
        </group>
      </Part>

      <WireGroup interactive={interactive}>
        {wires.map((w, i) => (
          <Wire key={i} from={w.from} to={w.to} color={w.color} lift={w.lift} />
        ))}
        <Wire from={hole(COLS.ky.sig, ROW_A_Z)} to={NODE_PINS.A1} color="#c9a8ff" lift={1.3} ghost />
        <group ref={glowRef}>
          {wires
            .filter((w) => w.label)
            .map((w, i) => (
              <WireGlow key={i} from={w.from} to={w.to} lift={w.lift} color={w.color === "#1b1b1b" ? "#8899aa" : w.color} />
            ))}
        </group>
        {interactive && <WireLabels wires={wires.filter((w) => w.label)} />}
      </WireGroup>
    </group>
  );
}

function WireGlow({ from, to, lift, color }: { from: [number, number, number]; to: [number, number, number]; lift: number; color: string }) {
  const geo = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const top = Math.max(a.y, b.y) + lift;
    const mid = a.clone().lerp(b, 0.5);
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, 0.6, 0)), new THREE.Vector3(mid.x, top, mid.z), b.clone().add(new THREE.Vector3(0, 0.6, 0)), b]);
    return new THREE.TubeGeometry(curve, 64, 0.13, 8, false);
  }, [from, to, lift]);
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial color={color} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  );
}

function WireLabels({ wires }: { wires: { from: [number, number, number]; to: [number, number, number]; label: string; lift: number; color: string }[] }) {
  const show = useLab((s) => s.showWires && s.showLabels && !s.exploded);
  if (!show) return null;
  return (
    <>
      {wires.map((w) => {
        const top = Math.max(w.from[1], w.to[1]) + w.lift;
        const pos: [number, number, number] = [(w.from[0] + w.to[0]) / 2, top + 0.2, (w.from[2] + w.to[2]) / 2];
        return (
          <Html key={w.label} position={pos} center zIndexRange={[9, 0]} style={{ pointerEvents: "none" }}>
            <span className="mono rounded-sm px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-black" style={{ background: w.color === "#1b1b1b" ? "#9aa7b4" : w.color }}>
              {w.label}
            </span>
          </Html>
        );
      })}
    </>
  );
}

/* ========================================================= Gateway layout */

const GW_UNO_X = -6.5;
const PI_X = 7.6;
const PI_Z = 1.03;
/** Gateway antenna tip in assembly coordinates (Uno rotated 180°). */
export const GW_ANTENNA_TOP: [number, number, number] = [GW_UNO_X - SMA_TIP[0] + 0.95, SHIELD_Y + SMA_TIP[1] + 0.35 + 8.5, -SMA_TIP[2]];

export function GatewayAssembly({ interactive = false, scope = "lab" }: { interactive?: boolean; scope?: string }) {
  const p = { interactive, scope };
  const usbStart: [number, number, number] = [GW_UNO_X + 4.06, 0.71, 1.13];
  const usbEnd: [number, number, number] = [PI_X - 4.48, 0.61, PI_Z + 0.1];
  const cablePts = useMemo<[number, number, number][]>(
    () => [
      [usbStart[0] + 1.6, usbStart[1], usbStart[2]],
      [usbStart[0] + 2.6, 0.45, usbStart[2] + 0.6],
      [(usbStart[0] + usbEnd[0]) / 2, 0.22, 3.6],
      [usbEnd[0] - 2.6, 0.45, usbEnd[2] + 0.8],
      [usbEnd[0] - 1.7, usbEnd[1], usbEnd[2]],
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <group>
      <Part id="uno-gw" index={1} explode={[-0.6, -0.6, 0]} anchor={[GW_UNO_X + 2.9, 1.5, -2.0]} {...p}>
        <group position={[GW_UNO_X, 0, 0]} rotation={[0, Math.PI, 0]}>
          <ArduinoUno role="gw" />
        </group>
      </Part>
      <Part id="shield-gw" index={2} explode={[-0.6, 3.2, 0]} anchor={[GW_UNO_X + 1.95, SHIELD_Y + 0.9, 0]} {...p}>
        <group position={[GW_UNO_X, SHIELD_Y, 0]} rotation={[0, Math.PI, 0]}>
          <DraginoShield />
        </group>
      </Part>
      <Part id="antenna-gw" index={3} explode={[0.6, 4.6, 0]} anchor={[GW_ANTENNA_TOP[0], 7.5, GW_ANTENNA_TOP[2]]} {...p}>
        <group position={[GW_UNO_X - SMA_TIP[0], SHIELD_Y + SMA_TIP[1], -SMA_TIP[2]]} rotation={[0, Math.PI, 0]}>
          <WhipAntenna />
        </group>
      </Part>
      <Part id="rpi" index={4} explode={[3.2, 0, 0]} anchor={[PI_X - 1.2, 1.5, PI_Z - 0.2]} {...p}>
        <group position={[PI_X, 0, PI_Z]} rotation={[0, Math.PI, 0]}>
          <RaspberryPi3BPlus />
        </group>
      </Part>
      <WireGroup interactive={interactive}>
        {/* USB-B plug */}
        <mesh position={[usbStart[0] + 0.8, usbStart[1], usbStart[2]]} castShadow>
          <boxGeometry args={[1.6, 1.0, 1.15]} />
          <meshStandardMaterial color="#2b2f35" roughness={0.5} />
        </mesh>
        {/* USB-A plug */}
        <mesh position={[usbEnd[0] - 0.9, usbEnd[1], usbEnd[2]]} castShadow>
          <boxGeometry args={[1.8, 0.75, 1.3]} />
          <meshStandardMaterial color="#2b2f35" roughness={0.5} />
        </mesh>
        <Cable points={cablePts} pulseColor="#5cf0c8" pulseAt={() => useSim.getState().gwRxAt} />
        {interactive && <UsbLabel position={[(usbStart[0] + usbEnd[0]) / 2, 1.0, 3.6]} />}
      </WireGroup>
    </group>
  );
}

function UsbLabel({ position }: { position: [number, number, number] }) {
  const show = useLab((s) => s.showWires && s.showLabels && !s.exploded);
  if (!show) return null;
  return (
    <Html position={position} center zIndexRange={[9, 0]} style={{ pointerEvents: "none" }}>
      <span className="mono whitespace-nowrap rounded-sm bg-[var(--signal)] px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-black">
        USB · /dev/ttyACM0 · 9600 bauds
      </span>
    </Html>
  );
}
