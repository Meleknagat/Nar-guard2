"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl, Html } from "@react-three/drei";
import { useLab, partRegistry, labControls } from "@/lib/labStore";
import { useSim, LEVEL_HEX } from "@/lib/sim/store";
import { physicalAt } from "@/lib/sim/engine";
import { GatewayAssembly, GW_ANTENNA_TOP, NODE_ANTENNA_TOP, NodeAssembly } from "./hardware/assemblies";
import { Effects, LabLights, NightEnvironment, Workbench } from "./common";
import { EmitRings, LinkArc, SimPackets, arcCurve } from "./world/radio";

const { ACTION } = CameraControlsImpl;


type Mode = "explore" | "twin";

const VIEWS = {
  node: { pos: [15, 13, 19] as const, target: [0, 2.6, -1] as const },
  gateway: { pos: [2, 15, 25] as const, target: [0.5, 2.2, 0.5] as const },
  twin: { pos: [7, 27, 56] as const, target: [2.5, 3.2, 0] as const },
};

export default function LabCanvas({ mode, interactive, wheelZoom, active = true }: { mode: Mode; interactive: boolean; wheelZoom: boolean; active?: boolean }) {
  const [ready, setReady] = useState(false);
  return (
    <Canvas
      shadows
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ fov: 30, near: 0.5, far: 400, position: mode === "twin" ? [...VIEWS.twin.pos] : [...VIEWS.node.pos] }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={() => setReady(true)}
      onPointerMissed={() => {
        if (mode === "explore") useLab.getState().select(null);
      }}
      style={{ touchAction: interactive ? "none" : "pan-y" }}
      aria-label={mode === "explore" ? "Modèle 3D interactif du matériel Nar-Guard" : "Jumeau numérique simulé de Nar-Guard"}
    >
      <color attach="background" args={["#060c0a"]} />
      <FovFit />
      <fog attach="fog" args={["#060c0a", 55, 130]} />
      <LabLights shadowSize={mode === "twin" ? 34 : 18} />
      <Suspense fallback={null}>
        <NightEnvironment />
      </Suspense>
      <Workbench />
      {mode === "explore" ? <ExploreContent /> : <TwinContent />}
      <Controls mode={mode} interactive={interactive} wheelZoom={wheelZoom} />
      {ready && <Effects bloom={0.75} threshold={0.85} />}
    </Canvas>
  );
}

/* ---------------------------------------------------------------- explore */

function ExploreContent() {
  const site = useLab((s) => s.site);
  return site === "node" ? <NodeAssembly interactive scope="explore" /> : <GatewayAssembly interactive scope="explore" />;
}

/* -------------------------------------------------------------------- twin */

const NODE_OFF: [number, number, number] = [-15, 0, 0];
const GW_OFF: [number, number, number] = [14, 0, -1];
const add = (a: readonly number[], b: readonly number[]): [number, number, number] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function TwinContent() {
  const nodeTop = add(NODE_ANTENNA_TOP, NODE_OFF);
  const gwTop = add(GW_ANTENNA_TOP, GW_OFF);
  const attacker: [number, number, number] = [30, 8.5, 14];
  const curve = useMemo(() => arcCurve(nodeTop, gwTop, 7), [nodeTop, gwTop]);
  const attackerCurve = useMemo(() => arcCurve(attacker, gwTop, 3), [gwTop]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <group position={NODE_OFF}>
        <NodeAssembly scope="twin" wiresGlow />
        <RiskRing />
        <SensorTags />
      </group>
      <group position={GW_OFF}>
        <GatewayAssembly scope="twin" />
        <PiStatus />
      </group>
      <LinkArc curve={curve} opacity={0.25} />
      <SimPackets curve={curve} attackerCurve={attackerCurve} size={0.42} />
      <EmitRings position={nodeTop} at={() => useSim.getState().txAt} />
      <EmitRings position={gwTop} at={() => useSim.getState().gwRxAt - 50} idle={false} />
      <EmitRings position={gwTop} at={() => useSim.getState().gwRejectAt} color="#ff3b4a" idle={false} />
      <Attacker position={attacker} />
      <DistanceTag a={nodeTop} b={gwTop} />
    </group>
  );
}

function RiskRing() {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const lvl = useSim.getState().detection.level;
    col.set(LEVEL_HEX[lvl]);
    if (mat.current) {
      mat.current.color.lerp(col, 0.08);
      const urgent = lvl === "ALERTE" || lvl === "CRITIQUE";
      mat.current.opacity = urgent ? 0.55 + Math.sin(clock.elapsedTime * 6) * 0.3 : 0.4;
    }
    if (ring.current) ring.current.rotation.z += 0.002;
  });
  return (
    <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.03, -1]}>
      <ringGeometry args={[8.4, 8.7, 96, 1]} />
      <meshBasicMaterial ref={mat} color="#3ddc84" transparent opacity={0.4} toneMapped={false} />
    </mesh>
  );
}

/** Live sensor tags (physical values as the simulated sensors see them). */
function SensorTags() {
  const [v, setV] = useState({ t: 19.8, h: 62, smoke: 34, light: 29, flame: null as number | null, ky: false });
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useSim.getState();
      const p = physicalAt(s.controls, s.effects, s.simTime);
      setV({ t: p.t, h: p.h, smoke: p.smoke, light: p.light, flame: p.flame, ky: s.controls.ky026Preview });
    }, 300);
    return () => window.clearInterval(id);
  }, []);
  const tag = "mono whitespace-nowrap rounded-md border border-[var(--line-2)] bg-[rgba(6,12,10,0.78)] px-2 py-1 text-[10px] leading-tight text-[var(--ink)]";
  return (
    <>
      <Html position={[-2.9, 5.8, 2.6]} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
        <div className={tag}>
          <div className="text-[8px] uppercase tracking-[0.15em] text-[var(--muted)]">DHT11 · D5</div>
          {v.t.toFixed(1)} °C · {Math.round(v.h)} %
        </div>
      </Html>
      <Html position={[-0.76, 10.2, 2.4]} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
        <div className={tag}>
          <div className="text-[8px] uppercase tracking-[0.15em] text-[var(--muted)]">Lumière · A2</div>
          {Math.round(v.light)} / 1023
        </div>
      </Html>
      <Html position={[0.76, 8.0, 2.4]} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
        <div className={`${tag} !border-dashed !border-[var(--sim)]`}>
          <div className="text-[8px] uppercase tracking-[0.15em] text-[var(--sim)]">KY-026 · A1</div>
          {v.ky ? (v.flame ? "flamme : 1" : "flamme : 0") : "null — à obtenir"}
        </div>
      </Html>
      <Html position={[2.41, 12.4, 3.2]} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
        <div className={tag}>
          <div className="text-[8px] uppercase tracking-[0.15em] text-[var(--muted)]">MQ-2 · A0</div>
          fumée {Math.round(v.smoke)}
        </div>
      </Html>
    </>
  );
}

function PiStatus() {
  const det = useSim((s) => s.detection);
  const seq = useSim((s) => s.piLastSeq);
  const color = LEVEL_HEX[det.level];
  return (
    <Html position={[7.2, 5.2, 1]} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
      <div className="mono w-[168px] rounded-lg border bg-[rgba(6,12,10,0.85)] p-2 text-[10px] text-[var(--ink)]" style={{ borderColor: color }}>
        <div className="flex items-center justify-between text-[8px] uppercase tracking-[0.15em] text-[var(--muted)]">
          <span>Raspberry Pi</span>
          <span>seq {seq ?? "—"}</span>
        </div>
        <div className="mt-1 text-[13px] font-semibold tracking-wider" style={{ color }}>
          {det.level}
        </div>
        <div className="mt-0.5 text-[9px] text-[var(--ink-2)]">
          RSSI {det.rssi ?? "—"} dBm · SNR {det.snr ?? "—"} dB
        </div>
      </div>
    </Html>
  );
}

function Attacker({ position }: { position: [number, number, number] }) {
  const g = useRef<THREE.Group>(null);
  const [show, setShow] = useState(false);
  useFrame(() => {
    const list = useSim.getState().inFlight;
    const now = performance.now();
    const active = list.some((f) => f.origin === "attacker" && now - f.start < 4500);
    if (active !== show) setShow(active);
    if (g.current) g.current.visible = active;
  });
  return (
    <group ref={g} position={[position[0], 0, position[2]]} visible={false}>
      <mesh position={[0, position[1] / 2, 0]}>
        <cylinderGeometry args={[0.12, 0.3, position[1], 12]} />
        <meshBasicMaterial color="#ff3b4a" wireframe transparent opacity={0.6} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[2.4, 0.8, 1.6]} />
        <meshBasicMaterial color="#ff3b4a" wireframe transparent opacity={0.5} />
      </mesh>
      {show && (
        <Html position={[0, position[1] + 1.4, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
          <div className="mono whitespace-nowrap rounded-md border border-[var(--risk-critique)] bg-[rgba(30,6,8,0.85)] px-2 py-1 text-[10px] text-[#ffb3b8]">
            émetteur tiers 868 MHz (simulé)
          </div>
        </Html>
      )}
    </group>
  );
}

function DistanceTag({ a, b }: { a: [number, number, number]; b: [number, number, number] }) {
  const mid: [number, number, number] = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 7.8, (a[2] + b[2]) / 2];
  return (
    <Html position={mid} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
      <div className="mono whitespace-nowrap rounded-full border border-[var(--line-2)] bg-[rgba(6,12,10,0.8)] px-3 py-1 text-[10px] tracking-wider text-[var(--signal)]">
        LoRa 868 MHz · essais réels à 1–2 m
      </div>
    </Html>
  );
}

/* --------------------------------------------------------------- controls */

function Controls({ mode, interactive, wheelZoom }: { mode: Mode; interactive: boolean; wheelZoom: boolean }) {
  const ref = useRef<CameraControlsImpl>(null);
  const site = useLab((s) => s.site);
  const selected = useLab((s) => s.selected);
  const exploded = useLab((s) => s.exploded);

  useEffect(() => {
    labControls[mode] = ref.current;
    return () => {
      labControls[mode] = null;
    };
  }, [mode]);

  // Default framing per site
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const v = mode === "twin" ? VIEWS.twin : VIEWS[site];
    c.setLookAt(v.pos[0], v.pos[1], v.pos[2], v.target[0], v.target[1], v.target[2], true);
  }, [mode, site]);

  // Focus on the selected component
  useEffect(() => {
    const c = ref.current;
    if (!c || mode !== "explore") return;
    if (!selected) {
      const v = VIEWS[useLab.getState().site];
      c.setLookAt(v.pos[0], v.pos[1], v.pos[2], v.target[0], v.target[1], v.target[2], true);
      return;
    }
    const t = window.setTimeout(() => {
      const obj = partRegistry.get(`explore:${selected}`);
      if (!obj) return;
      const box = new THREE.Box3().setFromObject(obj);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3()).length();
      const dist = Math.max(7, size * 1.55);
      const dir = new THREE.Vector3(0.55, 0.62, 1).normalize();
      // shift target left so the info panel on the right doesn't cover the part
      c.setLookAt(center.x + dir.x * dist, center.y + dir.y * dist, center.z + dir.z * dist, center.x + dist * 0.12, center.y, center.z, true);
    }, exploded ? 380 : 30);
    return () => window.clearTimeout(t);
  }, [selected, mode, exploded]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      enabled={interactive}
      smoothTime={0.55}
      minDistance={5}
      maxDistance={mode === "twin" ? 95 : 60}
      maxPolarAngle={Math.PI * 0.47}
      minPolarAngle={0.15}
      mouseButtons={{ left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.TRUCK, wheel: wheelZoom ? ACTION.DOLLY : ACTION.NONE }}
      touches={{ one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY_TRUCK, three: ACTION.NONE }}
    />
  );
}

/** Widen the field of view on portrait screens so the whole assembly stays in frame. */
function FovFit() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useEffect(() => {
    const a = size.width / Math.max(1, size.height);
    camera.fov = a < 1.2 ? Math.min(48, 30 / Math.pow(a / 1.2, 0.42)) : 30;
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}
