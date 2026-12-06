"use client";

/*
 * Shared procedural building blocks for the hardware models.
 * Unit: 1 = 10 mm. Boards lie in the XZ plane, Y is up, PCB top at y = PCB_T.
 */

import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, type ThreeElements } from "@react-three/fiber";

export const PCB_T = 0.16;
export const PITCH = 0.254;

/* ------------------------------------------------------------ materials */

const cache = new Map<string, THREE.Material>();
function mat<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) {
    m = make();
    cache.set(key, m);
  }
  return m;
}

export const M = {
  gold: () => mat("gold", () => new THREE.MeshStandardMaterial({ color: "#d9b25a", metalness: 1, roughness: 0.28 })),
  silver: () => mat("silver", () => new THREE.MeshStandardMaterial({ color: "#c9ccd0", metalness: 1, roughness: 0.22 })),
  steel: () => mat("steel", () => new THREE.MeshStandardMaterial({ color: "#9aa0a6", metalness: 0.9, roughness: 0.38 })),
  blackPlastic: () => mat("blackPlastic", () => new THREE.MeshStandardMaterial({ color: "#121314", roughness: 0.55, metalness: 0.05 })),
  chip: () => mat("chip", () => new THREE.MeshStandardMaterial({ color: "#16171a", roughness: 0.42, metalness: 0.1 })),
  rubber: () => mat("rubber", () => new THREE.MeshStandardMaterial({ color: "#0e0f10", roughness: 0.8 })),
  whitePlastic: () => mat("whitePlastic", () => new THREE.MeshStandardMaterial({ color: "#ecebe4", roughness: 0.62 })),
  bluePlastic: () => mat("bluePlastic", () => new THREE.MeshStandardMaterial({ color: "#2f7fd8", roughness: 0.45 })),
  potBlue: () => mat("potBlue", () => new THREE.MeshStandardMaterial({ color: "#2457c5", roughness: 0.5 })),
  brass: () => mat("brass", () => new THREE.MeshStandardMaterial({ color: "#c59a3c", metalness: 0.9, roughness: 0.35 })),
  ceramic: () => mat("ceramic", () => new THREE.MeshStandardMaterial({ color: "#c9a77a", roughness: 0.7 })),
  bakelite: () => mat("bakelite", () => new THREE.MeshStandardMaterial({ color: "#2a1d16", roughness: 0.6 })),
  smd: () => mat("smd", () => new THREE.MeshStandardMaterial({ color: "#3a2a1c", roughness: 0.6 })),
  capBlue: () => mat("capBlue", () => new THREE.MeshStandardMaterial({ color: "#1d2a6b", roughness: 0.4, metalness: 0.2 })),
  usbGray: () => mat("usbGray", () => new THREE.MeshStandardMaterial({ color: "#3b3f45", roughness: 0.55 })),
};

/* ---------------------------------------------------------- canvas tex */

export function useCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  deps: unknown[] = [],
) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Draw faint copper traces + vias on a PCB canvas. Deterministic pseudo-random. */
export function drawTraces(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, seed = 1) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < 70; i++) {
    ctx.lineWidth = r() < 0.8 ? 2 : 4;
    let x = r() * w;
    let y = r() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      const len = 20 + r() * 120;
      const dir = Math.floor(r() * 8);
      const ang = (dir * Math.PI) / 4;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = color;
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, 3 + r() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* --------------------------------------------------------------- shapes */

/** Board outline with optional chamfered corners, extruded to PCB thickness. */
export function boardGeometry(w: number, d: number, chamfer = 0.12, notch?: { x: number; z: number }) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const c = chamfer;
  s.moveTo(-hw + c, -hd);
  if (notch) {
    s.lineTo(hw - notch.x, -hd);
    s.lineTo(hw, -hd + notch.z);
  } else {
    s.lineTo(hw - c, -hd);
    s.lineTo(hw, -hd + c);
  }
  s.lineTo(hw, hd - c);
  s.lineTo(hw - c, hd);
  s.lineTo(-hw + c, hd);
  s.lineTo(-hw, hd - c);
  s.lineTo(-hw, -hd + c);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: PCB_T, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // extrude along +Y (shape y becomes world -z)
  g.computeVertexNormals();
  // UVs for the top face: map x,z → 0..1
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + hw) / w;
    uv[i * 2 + 1] = 1 - (pos.getZ(i) + hd) / d;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

export function Pcb({
  w,
  d,
  color,
  map,
  chamfer,
  notch,
  holes = [],
}: {
  w: number;
  d: number;
  color: string;
  map?: THREE.Texture;
  chamfer?: number;
  notch?: { x: number; z: number };
  holes?: [number, number][];
}) {
  const geo = useMemo(() => boardGeometry(w, d, chamfer, notch), [w, d, chamfer, notch]);
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color={map ? "#ffffff" : color} map={map} roughness={0.62} metalness={0.05} />
      </mesh>
      {holes.map(([x, z], i) => (
        <mesh key={i} position={[x, PCB_T + 0.002, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.16, 0.3, 24]} />
          <primitive object={M.gold()} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

/** Row(s) of female header sockets or male pins. Instanced pins. */
export function Header({
  count,
  rows = 1,
  female = true,
  pinLen = 0.6,
  position = [0, 0, 0],
  rotationY = 0,
  height = 0.85,
}: {
  count: number;
  rows?: number;
  female?: boolean;
  pinLen?: number;
  position?: [number, number, number];
  rotationY?: number;
  height?: number;
}) {
  const len = count * PITCH;
  const width = rows * PITCH;
  const pins = count * rows;
  const setRef = (m: THREE.InstancedMesh | null) => {
    if (!m || m.userData.ready) return;
    m.userData.ready = true;
    const o = new THREE.Object3D();
    let i = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < count; c++) {
        o.position.set(-len / 2 + PITCH / 2 + c * PITCH, female ? height - 0.05 : PCB_T + 0.1 + pinLen / 2, -width / 2 + PITCH / 2 + r * PITCH);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
  };
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {female ? (
        <>
          <mesh position={[0, PCB_T + height / 2, 0]} castShadow>
            <boxGeometry args={[len, height, width + 0.02]} />
            <primitive object={M.blackPlastic()} attach="material" />
          </mesh>
          <instancedMesh ref={setRef} args={[undefined, undefined, pins]}>
            <boxGeometry args={[0.1, PCB_T + 0.02, 0.1]} />
            <meshStandardMaterial color="#050505" roughness={1} />
          </instancedMesh>
        </>
      ) : (
        <>
          <mesh position={[0, PCB_T + 0.12, 0]} castShadow>
            <boxGeometry args={[len, 0.25, width]} />
            <primitive object={M.blackPlastic()} attach="material" />
          </mesh>
          <instancedMesh ref={setRef} args={[undefined, undefined, pins]} castShadow>
            <boxGeometry args={[0.064, pinLen, 0.064]} />
            <primitive object={M.gold()} attach="material" />
          </instancedMesh>
        </>
      )}
    </group>
  );
}

/** Black IC package (SOIC/QFP look) with silver legs on two or four sides. */
export function Chip({
  w,
  d,
  h = 0.12,
  position,
  legs = 2,
  legCount = 8,
  label,
}: {
  w: number;
  d: number;
  h?: number;
  position: [number, number, number];
  legs?: 0 | 2 | 4;
  legCount?: number;
  label?: THREE.Texture;
}) {
  const legPositions = useMemo(() => {
    const out: [number, number, number, number][] = [];
    if (legs === 0) return out;
    const step = w / legCount;
    for (let i = 0; i < legCount; i++) {
      const x = -w / 2 + step / 2 + i * step;
      out.push([x, 0, d / 2 + 0.05, 0]);
      out.push([x, 0, -d / 2 - 0.05, 0]);
    }
    if (legs === 4) {
      const stepZ = d / legCount;
      for (let i = 0; i < legCount; i++) {
        const z = -d / 2 + stepZ / 2 + i * stepZ;
        out.push([w / 2 + 0.05, 0, z, 1]);
        out.push([-w / 2 - 0.05, 0, z, 1]);
      }
    }
    return out;
  }, [w, d, legs, legCount]);
  return (
    <group position={position}>
      <mesh position={[0, PCB_T + h / 2 + 0.02, 0]} castShadow>
        <boxGeometry args={[w, h, d]} />
        {label ? <meshStandardMaterial map={label} roughness={0.45} /> : <primitive object={M.chip()} attach="material" />}
      </mesh>
      {legPositions.map(([x, , z, rot], i) => (
        <mesh key={i} position={[x, PCB_T + 0.03, z]} rotation={[0, rot ? Math.PI / 2 : 0, 0]}>
          <boxGeometry args={[Math.min(0.06, (w / legCount) * 0.5), 0.04, 0.12]} />
          <primitive object={M.silver()} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

/** Small SMD parts scattered (resistors / caps). */
export function SmdField({ items }: { items: [number, number, number?][] }) {
  return (
    <group>
      {items.map(([x, z, r = 0], i) => (
        <group key={i} position={[x, PCB_T, z]} rotation={[0, r, 0]}>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[0.16, 0.06, 0.08]} />
            <primitive object={i % 3 === 0 ? M.smd() : M.chip()} attach="material" />
          </mesh>
          <mesh position={[0.075, 0.03, 0]}>
            <boxGeometry args={[0.03, 0.065, 0.085]} />
            <primitive object={M.silver()} attach="material" />
          </mesh>
          <mesh position={[-0.075, 0.03, 0]}>
            <boxGeometry args={[0.03, 0.065, 0.085]} />
            <primitive object={M.silver()} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** SMD LED whose emissive strength is driven every frame by `intensity()` (0..1). */
export function Led({
  color,
  position,
  intensity,
  size = [0.16, 0.07, 0.09],
}: {
  color: string;
  position: [number, number, number];
  intensity: () => number;
  size?: [number, number, number];
}) {
  const m = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const k = intensity();
    if (m.current) m.current.emissiveIntensity = 0.15 + k * 6;
    if (glow.current) {
      const s = 0.2 + k * 1.1;
      glow.current.scale.setScalar(s);
      (glow.current.material as THREE.MeshBasicMaterial).opacity = k * 0.55;
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, PCB_T + size[1] / 2, 0]}>
        <boxGeometry args={size} />
        <meshStandardMaterial ref={m} color={color} emissive={color} emissiveIntensity={0.2} toneMapped={false} />
      </mesh>
      <mesh ref={glow} position={[0, PCB_T + 0.12, 0]}>
        <sphereGeometry args={[0.35, 12, 12]} />
        <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Electrolytic capacitor. */
export function ElCap({ position, r = 0.32, h = 0.65 }: { position: [number, number, number]; r?: number; h?: number }) {
  return (
    <group position={position}>
      <mesh position={[0, PCB_T + h / 2, 0]} castShadow>
        <cylinderGeometry args={[r, r, h, 24]} />
        <primitive object={M.capBlue()} attach="material" />
      </mesh>
      <mesh position={[0, PCB_T + h + 0.005, 0]}>
        <cylinderGeometry args={[r * 0.96, r * 0.96, 0.01, 24]} />
        <primitive object={M.silver()} attach="material" />
      </mesh>
    </group>
  );
}

/** Trimmer potentiometer (blue box + brass screw). */
export function Trimmer({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, PCB_T + 0.3, 0]} castShadow>
        <boxGeometry args={[0.95, 0.6, 0.95]} />
        <primitive object={M.potBlue()} attach="material" />
      </mesh>
      <mesh position={[0, PCB_T + 0.62, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.06, 20]} />
        <primitive object={M.brass()} attach="material" />
      </mesh>
      <mesh position={[0, PCB_T + 0.655, 0]}>
        <boxGeometry args={[0.32, 0.02, 0.05]} />
        <meshStandardMaterial color="#4a3a12" />
      </mesh>
    </group>
  );
}

/** Tactile reset button. */
export function TactButton({ position, cap = "#1a1a1a" }: { position: [number, number, number]; cap?: string }) {
  return (
    <group position={position}>
      <mesh position={[0, PCB_T + 0.18, 0]} castShadow>
        <boxGeometry args={[0.6, 0.36, 0.6]} />
        <primitive object={M.steel()} attach="material" />
      </mesh>
      <mesh position={[0, PCB_T + 0.42, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.14, 16]} />
        <meshStandardMaterial color={cap} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Mounting hole rings helper */
export function mountHoles(points: [number, number][]) {
  return points;
}

export function Group({ children, ...props }: ThreeElements["group"] & { children?: ReactNode }) {
  return <group {...props}>{children}</group>;
}
