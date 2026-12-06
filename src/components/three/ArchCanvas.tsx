"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, RoundedBox } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ARCH_EDGES, ARCH_NODES, STATUS_HEX, type ArchEdge, type ArchId, type ArchNode } from "@/lib/architecture";

const isSolid = (s: string) => s === "done" || s === "partial";
const byId = new Map(ARCH_NODES.map((n) => [n.id, n]));

/** Diagram coordinates → scene. On narrow screens the chain runs top to bottom instead of left to right. */
function place(n: ArchNode, vertical: boolean): THREE.Vector3 {
  return new THREE.Vector3(...(vertical ? n.vpos : n.pos));
}

function curveOf(e: ArchEdge, vertical: boolean) {
  const a = place(byId.get(e.from)!, vertical);
  const b = place(byId.get(e.to)!, vertical);
  const m = a.clone().lerp(b, 0.5);
  if (vertical) m.x += e.arc ?? 0;
  else m.y += e.arc ?? 0;
  m.z += e.arc ? 0.6 : 0;
  return new THREE.QuadraticBezierCurve3(a, m, b);
}

function Block({ n, vertical, selected, onSelect }: { n: ArchNode; vertical: boolean; selected: boolean; onSelect: (id: ArchId | null) => void }) {
  const [hover, setHover] = useState(false);
  const color = STATUS_HEX[n.status];
  const solid = isSolid(n.status);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...n.size)), [n.size]);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const pos = useMemo(() => place(n, vertical), [n, vertical]);
  useFrame((_, dt) => {
    if (!mat.current) return;
    const target = selected ? 0.55 : hover ? 0.3 : solid ? 0.1 : 0.03;
    mat.current.emissiveIntensity = THREE.MathUtils.damp(mat.current.emissiveIntensity, target, 8, dt);
  });
  return (
    <group position={pos}>
      <RoundedBox
        args={n.size}
        radius={0.12}
        smoothness={3}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(selected ? null : n.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
      >
        <meshStandardMaterial
          ref={mat}
          color={solid ? "#122019" : "#0b100e"}
          emissive={color}
          emissiveIntensity={0.1}
          roughness={0.45}
          metalness={0.25}
          transparent
          opacity={solid ? 1 : 0.4}
        />
      </RoundedBox>
      <lineSegments geometry={edges} onUpdate={(s) => s.computeLineDistances()} scale={1.012}>
        <lineDashedMaterial color={color} dashSize={solid ? 10 : 0.14} gapSize={solid ? 0 : 0.1} transparent opacity={solid ? 0.9 : 0.75} />
      </lineSegments>
      <Html position={[0, -n.size[1] / 2 - 0.42, 0]} center className="pointer-events-none select-none" zIndexRange={[20, 0]}>
        <div className="whitespace-nowrap text-center">
          <div className="font-display text-[15px] font-bold uppercase leading-none tracking-wide" style={{ color: solid ? "var(--ink)" : "var(--ink-2)" }}>
            {n.label}
          </div>
          {!vertical && (
            <div className="mono mt-0.5 text-[9.5px]" style={{ color }}>
              {n.sub}
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}

function Link({ e, vertical, reduced }: { e: ArchEdge; vertical: boolean; reduced: boolean }) {
  const curve = useMemo(() => curveOf(e, vertical), [e, vertical]);
  const pts = useMemo(() => curve.getPoints(48), [curve]);
  const solid = isSolid(e.status);
  const color = STATUS_HEX[e.status];
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  const count = e.arc ? 3 : 2;
  useFrame(({ clock }) => {
    if (!solid) return;
    dots.current.forEach((m, i) => {
      if (!m) return;
      const t = reduced ? (i + 0.5) / count : (clock.elapsedTime * (e.arc ? 0.22 : 0.35) + i / count) % 1;
      m.position.copy(curve.getPointAt(t));
    });
  });
  const mid = curve.getPoint(0.5);
  const labelPos: [number, number, number] = vertical ? [mid.x + 0.35, mid.y, mid.z] : [mid.x, mid.y + (e.arc ? 0.45 : 0.35), mid.z];
  return (
    <group>
      <Line points={pts} color={color} lineWidth={solid ? 2 : 1.2} dashed={!solid} dashSize={0.22} gapSize={0.16} transparent opacity={solid ? 0.85 : 0.5} />
      {solid &&
        Array.from({ length: count }, (_, i) => (
          <mesh key={i} ref={(m) => void (dots.current[i] = m)}>
            <sphereGeometry args={[0.11, 16, 16]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
        ))}
      {e.label && (
        <Html
          position={labelPos}
          center={!vertical}
          style={vertical ? { transform: "translateY(-50%)" } : undefined}
          className="pointer-events-none select-none"
          zIndexRange={[10, 0]}
        >
          <div className="mono whitespace-nowrap rounded bg-black/60 px-1.5 py-0.5 text-[9.5px]" style={{ color }}>
            {e.label}
          </div>
        </Html>
      )}
    </group>
  );
}

function Zone({ x, w, label }: { x: number; w: number; label: string }) {
  return (
    <group position={[x, -4.4, -0.8]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w, 0.04]} />
        <meshBasicMaterial color="#2a3a33" />
      </mesh>
      <Html position={[0, -0.35, 0]} center className="pointer-events-none select-none">
        <div className="eyebrow whitespace-nowrap !text-[9px]">{label}</div>
      </Html>
    </group>
  );
}

/** Keeps the whole chain in frame whatever the aspect ratio, with a light pointer parallax. */
function Scene({ selected, onSelect, reduced }: { selected: ArchId | null; onSelect: (id: ArchId | null) => void; reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const vertical = aspect < 1.05;
  useFrame((state, dt) => {
    const z = vertical
      ? THREE.MathUtils.clamp(Math.max(40, 15 / (0.69 * aspect)), 40, 80)
      : THREE.MathUtils.clamp(24 * Math.max(1, 1.9 / aspect), 24, 64);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, z, 4, dt);
    camera.lookAt(0, vertical ? 0 : -0.2, 0);
    if (g.current && !reduced) {
      g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, state.pointer.x * (vertical ? 0.04 : 0.07), 3, dt);
      g.current.rotation.x = THREE.MathUtils.damp(g.current.rotation.x, -state.pointer.y * 0.05, 3, dt);
    }
  });
  return (
    <group ref={g} position={vertical ? [-0.25, -3.1, 0] : [-1.5, 0, 0]}>
      {ARCH_EDGES.map((e) => (
        <Link key={`${e.from}-${e.to}-${vertical}`} e={e} vertical={vertical} reduced={reduced} />
      ))}
      {ARCH_NODES.map((n) => (
        <Block key={n.id} n={n} vertical={vertical} selected={selected === n.id} onSelect={onSelect} />
      ))}
      {!vertical && (
        <>
          <Zone x={-7.8} w={7} label="Site surveillé · forêt" />
          <Zone x={7} w={15} label="Centre de surveillance" />
        </>
      )}
    </group>
  );
}

export default function ArchCanvas({
  selected,
  onSelect,
  reduced,
  active = true,
}: {
  selected: ArchId | null;
  onSelect: (id: ArchId | null) => void;
  reduced: boolean;
  active?: boolean;
}) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 1.2, 24], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => onSelect(null)}
      aria-label="Architecture 3D de Nar-Guard"
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 10]} intensity={1.2} />
      <pointLight position={[-8, 2, 4]} intensity={20} color="#ff6a2b" distance={14} />
      <Scene selected={selected} onSelect={onSelect} reduced={reduced} />
    </Canvas>
  );
}
