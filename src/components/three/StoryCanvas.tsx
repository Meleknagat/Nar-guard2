"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { SHOTS, storyState } from "@/lib/story";
import { GatewayAssembly, GW_ANTENNA_TOP, NODE_ANTENNA_TOP, NodeAssembly } from "./hardware/assemblies";
import { Effects, NightEnvironment } from "./common";
import { Forest, Island, Particles, Stars } from "./world/nature";
import { EmitRings, LinkArc, arcCurve } from "./world/radio";

const S = 0.42; // hardware scale in the diorama
const B_POS: [number, number, number] = [44, -3, -30];
const FIRE: [number, number, number] = [-9.6, 0.1, 7.4];
const TOWER: [number, number, number] = [-62, -8, -66];

const scaleAdd = (p: readonly number[], off: readonly number[]): [number, number, number] => [p[0] * S + off[0], p[1] * S + off[1], p[2] * S + off[2]];
const NODE_TOP = scaleAdd(NODE_ANTENNA_TOP, [0, 0, 0]);
const GW_TOP = scaleAdd(GW_ANTENNA_TOP, B_POS);

export default function StoryCanvas() {
  const [ready, setReady] = useState(false);
  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      camera={{ fov: 34, near: 0.3, far: 600, position: SHOTS.hero.pos }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      onCreated={() => setReady(true)}
      aria-hidden
    >
      <color attach="background" args={["#04080a"]} />
      <fogExp2 attach="fog" args={["#06100f", 0.0105]} />
      <FrameloopGate />
      <CameraRig />
      <SceneLights />
      <Suspense fallback={null}>
        <NightEnvironment warm={0.9} />
        <World />
      </Suspense>
      <Stars />
      {ready && <Effects bloom={1.05} threshold={0.78} />}
    </Canvas>
  );
}

function FrameloopGate() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  const last = useRef(true);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (storyState.visible !== last.current) {
        last.current = storyState.visible;
        setFrameloop(storyState.visible ? "always" : "never");
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [setFrameloop]);
  return null;
}

const ease = (t: number) => t * t * (3 - 2 * t);

function CameraRig() {
  const pos = useMemo(() => new THREE.Vector3(...SHOTS.hero.pos), []);
  const target = useMemo(() => new THREE.Vector3(...SHOTS.hero.target), []);
  const goalP = useMemo(() => new THREE.Vector3(), []);
  const goalT = useMemo(() => new THREE.Vector3(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const first = useRef(true);
  useFrame(({ camera, clock }, dt) => {
    const from = SHOTS[storyState.from] ?? SHOTS.hero;
    const to = SHOTS[storyState.to] ?? from;
    const k = ease(Math.min(1, Math.max(0, storyState.t)));
    goalP.copy(a.set(...from.pos)).lerp(b.set(...to.pos), k);
    goalT.copy(a.set(...from.target)).lerp(b.set(...to.target), k);
    // Wide shots arc upward in between so the camera never clips through trees
    goalP.y += Math.sin(k * Math.PI) * (storyState.from !== storyState.to ? 4 : 0);

    if (!storyState.reduced) {
      const tt = clock.elapsedTime;
      const dist = goalP.distanceTo(goalT);
      goalP.x += Math.sin(tt * 0.13) * dist * 0.025 + storyState.pointerX * dist * 0.03;
      goalP.y += Math.cos(tt * 0.11) * dist * 0.012 - storyState.pointerY * dist * 0.02;
    }
    const lambda = first.current ? 1 : 1 - Math.exp(-dt * 2.6);
    first.current = false;
    pos.lerp(goalP, lambda);
    target.lerp(goalT, lambda);
    camera.position.copy(pos);
    camera.lookAt(target);
    const pc = camera as THREE.PerspectiveCamera;
    const fov = THREE.MathUtils.lerp(from.fov ?? 34, to.fov ?? 34, k);
    if (Math.abs(pc.fov - fov) > 0.01) {
      pc.fov += (fov - pc.fov) * lambda;
      pc.updateProjectionMatrix();
    }
  });
  return null;
}

function SceneLights() {
  return (
    <>
      <hemisphereLight args={["#6f8fb0", "#07100b", 0.5]} />
      {/* moonlight */}
      <directionalLight
        position={[-30, 50, 25]}
        intensity={1.25}
        color="#bcd2ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-far={140}
      />
      {/* ember rim from the fire side */}
      <pointLight position={[FIRE[0], 3, FIRE[2]]} color="#ff6a2b" intensity={60} distance={30} decay={2} />
      <directionalLight position={[20, 6, -30]} intensity={0.7} color="#ff9a5a" />
      <pointLight position={[1.5, 3.5, 3]} color="#5cf0c8" intensity={6} distance={9} decay={2} />
    </>
  );
}

/* ------------------------------------------------------------------ world */

function World() {
  const curve = useMemo(() => arcCurve(NODE_TOP, GW_TOP, 18), []);
  const avoidA = useMemo(
    () => [
      { x: 0, z: 0, r: 5.4 },
      { x: FIRE[0], z: FIRE[2], r: 1.6 },
    ],
    [],
  );
  const avoidB = useMemo(() => [{ x: 0, z: 0, r: 7.2 }], []);
  return (
    <group>
      {/* Site 1 — forest, no network */}
      <group>
        <Island radius={17.5} depth={9} seed={3} flatCenter={6} />
        <Forest radius={17.5} clearing={5.2} count={90} avoid={avoidA} seed={5} />
        <group scale={S}>
          <NodeAssembly scope="story" wiresGlow />
        </group>
        <NodePlinthGlow />
        <Fire />
        <Fireflies />
        <SiteLabel position={[0, -3.5, 17]} kicker="Site 1 · forêt" text="Pas de GSM, pas de Wi-Fi" shot={["problem", "solution"]} />
      </group>

      {/* Site 2 — monitoring centre, the only place with Internet */}
      <group position={B_POS}>
        <Island radius={10} depth={6} seed={9} top="#1a221c" flatCenter={7.5} />
        <Forest radius={10} clearing={7.4} count={22} avoid={avoidB} seed={12} heightScale={0.85} />
        <group scale={S}>
          <GatewayAssembly scope="story" />
        </group>
        <Cabin position={[-1.5, 0, -5.2]} />
        <Uplink />
        <PlannedOutputs />
        <SiteLabel position={[0, -2.6, 10]} kicker="Site 2 · centre de surveillance" text="Seul site relié à Internet" shot={["solution"]} />
      </group>

      {/* LoRa radio link */}
      <LinkArc curve={curve} opacity={0.45} />
      <StoryPackets curve={curve} />
      <EmitRings position={NODE_TOP} at={() => loopAt(0)} scale={0.5} />
      <EmitRings position={GW_TOP} at={() => loopAt(1300)} scale={0.5} idle={false} />

      <CellTower />
      <FlowPacket curve={curve} />
    </group>
  );
}

/** Scripted packet cadence for the story (not the simulation). */
const LOOP = 3600;
function loopAt(offset: number) {
  const n = performance.now();
  return n - ((n - offset) % LOOP);
}

function StoryPackets({ curve }: { curve: THREE.Curve<THREE.Vector3> }) {
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const show = storyState.from === "solution" || storyState.to === "solution" || storyState.from === "final" || storyState.to === "final" || storyState.to === "problem";
    const k = (performance.now() % LOOP) / 1300;
    const vis = show && k <= 1 && storyState.flow <= 0.01;
    if (core.current) {
      core.current.visible = vis;
      if (vis) curve.getPointAt(k, core.current.position);
    }
    if (halo.current) {
      halo.current.visible = vis;
      if (vis) curve.getPointAt(Math.max(0, k - 0.02), halo.current.position);
    }
  });
  return (
    <>
      <mesh ref={core}>
        <sphereGeometry args={[0.45, 16, 12]} />
        <meshBasicMaterial color="#8ffbe0" toneMapped={false} />
      </mesh>
      <mesh ref={halo}>
        <sphereGeometry args={[1.1, 16, 12]} />
        <meshBasicMaterial color="#5cf0c8" transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </>
  );
}

/** The packet that follows the 8 steps of "Fonctionnement", driven by scroll. */
function FlowPacket({ curve }: { curve: THREE.Curve<THREE.Vector3> }) {
  const g = useRef<THREE.Group>(null);
  const path = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    // waypoints: one per step boundary
    const sensors = v(0.1, 1.3, 1.1);
    const uno = v(0.3, 1.1, -1.7);
    const antenna = v(...NODE_TOP);
    const gwAnt = v(...GW_TOP);
    const gwUno = v(B_POS[0] - 2.7, B_POS[1] + 0.9, B_POS[2]);
    const cable = v(B_POS[0] + 0.4, B_POS[1] + 0.25, B_POS[2] + 1.5);
    const pi = v(B_POS[0] + 3.2, B_POS[1] + 0.8, B_POS[2] + 0.4);
    const holo = v(B_POS[0] + 4.6, B_POS[1] + 4.6, B_POS[2]);
    const phone = v(B_POS[0] + 6.6, B_POS[1] + 9.4, B_POS[2]);
    pts.push(sensors, uno, antenna, gwAnt, gwUno, cable, pi, holo, phone);
    return pts;
  }, []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    const f = storyState.flow; // 0..8
    const inFlow = storyState.from.startsWith("flow") || storyState.to.startsWith("flow");
    grp.visible = inFlow && f > 0.02 && f < 7.98;
    if (!grp.visible) return;
    // Step n (1..8) spans f ∈ [n-1, n]. Waypoints: 0 sensors, 1 uno, 2 antenna, 3 gw antenna,
    // 4 gw uno, 5 cable, 6 pi, 7 detection, 8 phone.
    const step = Math.min(7, Math.floor(f)); // 0-based
    const m = Math.min(1, Math.max(0, (f - step - 0.15) / 0.7));
    const P = grp.position;
    const lerp = (i: number, j: number, k: number) => P.copy(path[i]).lerp(path[j], k);
    let big = false;
    switch (step) {
      case 0:
        P.copy(path[0]);
        break;
      case 1:
        lerp(0, 1, m);
        break;
      case 2:
        if (m < 0.5) lerp(1, 2, m * 2);
        else {
          curve.getPointAt((m - 0.5) * 1.0, P);
          big = true;
        }
        break;
      case 3:
        if (m < 0.6) {
          curve.getPointAt(0.5 + (m / 0.6) * 0.5, P);
          big = true;
        } else lerp(3, 4, (m - 0.6) / 0.4);
        break;
      case 4:
        if (m < 0.5) lerp(4, 5, m * 2);
        else lerp(5, 6, (m - 0.5) * 2);
        break;
      case 5:
        P.copy(path[6]);
        break;
      case 6:
        lerp(6, 7, m);
        break;
      default:
        lerp(7, 8, m);
    }
    const pulse = 1 + Math.sin(clock.elapsedTime * 8) * 0.15;
    grp.scale.setScalar(pulse * (big ? 2.6 : 1));
    tmp.copy(P);
  });
  return (
    <group ref={g} visible={false}>
      <mesh>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshBasicMaterial color="#b6fff0" toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.42, 16, 12]} />
        <meshBasicMaterial color="#5cf0c8" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

function NodePlinthGlow() {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[-0.1, 0.04, -0.5]}>
      <ringGeometry args={[3.6, 3.75, 96]} />
      <meshBasicMaterial color="#5cf0c8" transparent opacity={0.5} toneMapped={false} />
    </mesh>
  );
}

function Fire() {
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (light.current) light.current.intensity = 40 + Math.sin(clock.elapsedTime * 13) * 8 + Math.sin(clock.elapsedTime * 5.3) * 10;
  });
  const strength = () => (storyState.to === "hero" && storyState.from === "hero" ? 0.35 : 1);
  return (
    <group position={FIRE}>
      <pointLight ref={light} position={[0, 1.2, 0]} color="#ff5a1f" intensity={40} distance={14} decay={2} />
      {/* smoke plume */}
      <Particles
        count={180}
        seed={21}
        life={[5, 9]}
        spawn={(r, o) => o.set((r() - 0.5) * 1.2, 0.8 + r() * 0.5, (r() - 0.5) * 1.2)}
        velocity={(r, o) => o.set(0.35 + r() * 0.3, 1.1 + r() * 0.8, -0.15 + r() * 0.3)}
        size={[2.2, 11]}
        color={(t, s, c) => c.setRGB(0.32 + s * 0.08 - t * 0.12, 0.3 + s * 0.06 - t * 0.12, 0.3 + s * 0.05 - t * 0.1)}
        alpha={(t) => Math.min(1, t * 6) * (1 - t) * 0.55}
        soft={0.0}
        turbulence={0.5}
        active={strength}
      />
      {/* embers */}
      <Particles
        count={90}
        seed={4}
        life={[1.5, 3.5]}
        spawn={(r, o) => o.set((r() - 0.5) * 1.4, 0.3 + r() * 0.4, (r() - 0.5) * 1.4)}
        velocity={(r, o) => o.set((r() - 0.5) * 0.8, 1.4 + r() * 2.2, (r() - 0.5) * 0.8)}
        size={[0.5, 0.15]}
        color={(t, s, c) => c.setRGB(1, 0.42 + s * 0.3 - t * 0.2, 0.12)}
        alpha={(t) => (1 - t) * 1.2}
        additive
        soft={0.15}
        turbulence={1.2}
      />
      {/* glowing ground */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.06, 0]}>
        <circleGeometry args={[1.3, 32]} />
        <meshBasicMaterial color="#ff5a1f" transparent opacity={0.75} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <coneGeometry args={[0.5, 1.3, 12, 1, true]} />
        <meshBasicMaterial color="#ffb347" transparent opacity={0.85} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Fireflies() {
  return (
    <Particles
      count={70}
      seed={33}
      life={[4, 8]}
      spawn={(r, o) => {
        const a = r() * Math.PI * 2;
        const d = 2 + r() * 13;
        o.set(Math.cos(a) * d, 0.5 + r() * 4, Math.sin(a) * d);
      }}
      velocity={(r, o) => o.set((r() - 0.5) * 0.3, (r() - 0.3) * 0.25, (r() - 0.5) * 0.3)}
      size={[0.35, 0.35]}
      color={(_, s, c) => c.setRGB(0.55 + s * 0.3, 1, 0.75)}
      alpha={(t) => Math.sin(t * Math.PI) * 0.9}
      additive
      soft={0.1}
      turbulence={0.3}
    />
  );
}

function Cabin({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 2.8, 3.4]} />
        <meshStandardMaterial color="#232a2b" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.25, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
        <boxGeometry args={[2.75, 2.75, 3.7]} />
        <meshStandardMaterial color="#141818" roughness={0.8} />
      </mesh>
      {[-1.4, 0.2].map((x) => (
        <mesh key={x} position={[x, 1.5, 1.71]}>
          <planeGeometry args={[0.9, 0.7]} />
          <meshBasicMaterial color="#ffcf7a" toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[1.7, 1.0, 1.71]}>
        <planeGeometry args={[0.8, 1.8]} />
        <meshStandardMaterial color="#0b0d0d" />
      </mesh>
    </group>
  );
}

/** Internet uplink: only the monitoring centre has it. */
function Uplink() {
  const m = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (m.current) m.current.opacity = 0.18 + Math.sin(clock.elapsedTime * 2) * 0.06;
  });
  return (
    <group position={[-1.5, 0, -5.2]}>
      <mesh position={[0, 4.6 + 10, 0]}>
        <cylinderGeometry args={[0.05, 0.4, 20, 16, 1, true]} />
        <meshBasicMaterial ref={m} color="#9ad7ff" transparent opacity={0.2} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** Planned outputs (dashboard + Telegram): drawn as wireframe holograms — "à développer". */
function PlannedOutputs() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = Math.sin(clock.elapsedTime * 1.2) * 0.15;
  });
  return (
    <group ref={g}>
      {/* detection gauge above the Pi */}
      <group position={[4.6, 4.6, 0]}>
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[1.3, 0.05, 8, 64, Math.PI * 1.5]} />
          <meshBasicMaterial color="#f2c14e" transparent opacity={0.7} toneMapped={false} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.0, 0.03, 8, 64]} />
          <meshBasicMaterial color="#e9eef2" transparent opacity={0.3} wireframe />
        </mesh>
      </group>
      {/* phone */}
      <group position={[6.6, 9.4, 0]} rotation={[0, -0.5, 0]}>
        <mesh>
          <boxGeometry args={[1.6, 3.2, 0.14]} />
          <meshBasicMaterial color="#e9eef2" wireframe transparent opacity={0.35} />
        </mesh>
        <mesh position={[0, 0.2, 0.08]}>
          <planeGeometry args={[1.3, 1.0]} />
          <meshBasicMaterial color="#ff7a29" transparent opacity={0.55} toneMapped={false} />
        </mesh>
      </group>
      <FlowHoloLabels />
    </group>
  );
}

function FlowHoloLabels() {
  const [vis, setVis] = useState(false);
  useFrame(() => {
    const v = storyState.to === "flow-7" || storyState.to === "flow-8" || storyState.from === "flow-7" || storyState.from === "flow-8";
    if (v !== vis) setVis(v);
  });
  if (!vis) return null;
  return (
    <>
      <Html position={[4.6, 6.4, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="mono whitespace-nowrap rounded-full border border-dashed border-[var(--ink-2)] bg-[rgba(6,12,10,0.7)] px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
          Détection · à développer
        </div>
      </Html>
      <Html position={[6.6, 11.6, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="mono whitespace-nowrap rounded-full border border-dashed border-[var(--ink-2)] bg-[rgba(6,12,10,0.7)] px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
          Telegram · à développer
        </div>
      </Html>
    </>
  );
}

function CellTower() {
  const rings = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (beacon.current) beacon.current.opacity = Math.sin(t * 3) > 0.2 ? 1 : 0.15;
    rings.current?.children.forEach((c, i) => {
      const k = (t * 0.25 + i / 4) % 1;
      c.scale.setScalar(2 + k * 16);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.35;
    });
  });
  const legs = useMemo(() => {
    const out: { p: [number, number, number]; r: [number, number, number]; h: number }[] = [];
    const h = 16;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      out.push({ p: [Math.cos(a) * 0.9, h / 2, Math.sin(a) * 0.9], r: [Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06], h });
    }
    return out;
  }, []);
  const [vis, setVis] = useState(false);
  useFrame(() => {
    const v = storyState.to === "problem" || storyState.from === "problem";
    if (v !== vis) setVis(v);
  });
  return (
    <group position={TOWER}>
      <Island radius={4} depth={5} seed={41} flatCenter={3} />
      {legs.map((l, i) => (
        <mesh key={i} position={l.p} rotation={l.r}>
          <cylinderGeometry args={[0.07, 0.12, l.h, 6]} />
          <meshStandardMaterial color="#5a6670" metalness={0.6} roughness={0.5} />
        </mesh>
      ))}
      {[3, 6, 9, 12].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.85 - y * 0.02, 0.04, 4, 4]} />
          <meshStandardMaterial color="#5a6670" metalness={0.6} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 16.4, 0]}>
        <sphereGeometry args={[0.28, 12, 8]} />
        <meshBasicMaterial ref={beacon} color="#ff2a2a" transparent toneMapped={false} />
      </mesh>
      <group ref={rings} position={[0, 15, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation-x={Math.PI / 2}>
            <torusGeometry args={[1, 0.03, 6, 64]} />
            <meshBasicMaterial color="#ff8a8a" transparent opacity={0.2} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {vis && (
        <Html position={[0, 20, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <div className="mono whitespace-nowrap rounded-full border border-[rgba(255,120,120,0.5)] bg-[rgba(20,6,6,0.7)] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-[#ffb3b3]">
            Réseau opérateur · hors de portée du massif
          </div>
        </Html>
      )}
    </group>
  );
}

function SiteLabel({ position, kicker, text, shot }: { position: [number, number, number]; kicker: string; text: string; shot: string[] }) {
  const [vis, setVis] = useState(false);
  useFrame(() => {
    const v = shot.includes(storyState.to) || (shot.includes(storyState.from) && storyState.t < 0.5);
    if (v !== vis) setVis(v);
  });
  if (!vis) return null;
  return (
    <Html position={position} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className="whitespace-nowrap text-center">
        <div className="eyebrow !text-[var(--signal)]">{kicker}</div>
        <div className="font-display mt-1 text-2xl uppercase text-[var(--ink)]">{text}</div>
      </div>
    </Html>
  );
}
