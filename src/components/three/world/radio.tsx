"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useSim } from "@/lib/sim/store";
import type { InFlight } from "@/lib/sim/engine";

const v3 = (p: [number, number, number]) => new THREE.Vector3(...p);

export function arcCurve(a: [number, number, number], b: [number, number, number], height: number) {
  const A = v3(a);
  const B = v3(b);
  const mid = A.clone().lerp(B, 0.5);
  mid.y = Math.max(A.y, B.y) + height;
  return new THREE.QuadraticBezierCurve3(A, mid, B);
}

/** Dashed radio arc (the LoRa link) drawn as a faint line. */
export function LinkArc({ curve, color = "#5cf0c8", opacity = 0.35, dashed = true }: { curve: THREE.Curve<THREE.Vector3>; color?: string; opacity?: number; dashed?: boolean }) {
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(curve.getPoints(120));
    const m = dashed
      ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.6, gapSize: 0.45, toneMapped: false })
      : new THREE.LineBasicMaterial({ color, transparent: true, opacity, toneMapped: false });
    const l = new THREE.Line(g, m);
    if (dashed) l.computeLineDistances();
    return l;
  }, [curve, color, opacity, dashed]);
  useFrame((_, dt) => {
    const m = line.material as THREE.LineDashedMaterial;
    if ("dashOffset" in m) (m as unknown as { dashOffset: number }).dashOffset -= dt * 1.2;
  });
  return <primitive object={line} />;
}

/** Expanding emission rings around an antenna tip, triggered by a timestamp getter. */
export function EmitRings({
  position,
  at,
  color = "#5cf0c8",
  scale = 1,
  idle = true,
}: {
  position: [number, number, number];
  at: () => number;
  color?: string;
  scale?: number;
  idle?: boolean;
}) {
  const rings = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = rings.current;
    if (!g) return;
    const d = performance.now() - at();
    g.children.forEach((c, i) => {
      const m = c as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      const local = d - i * 140;
      if (local >= 0 && local < 1100) {
        const k = local / 1100;
        m.scale.setScalar((0.4 + k * 5) * scale);
        mat.opacity = (1 - k) * 0.8;
      } else if (idle) {
        // gentle idle breathing so the antenna reads as "listening"
        const k = (clock.elapsedTime * 0.35 + i / 3) % 1;
        m.scale.setScalar((0.3 + k * 2.2) * scale);
        mat.opacity = (1 - k) * 0.12;
      } else mat.opacity = 0;
    });
  });
  return (
    <group ref={rings} position={position}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1, 0.035, 8, 64]} />
          <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}

const FATE_COLOR: Record<InFlight["fate"], string> = {
  ok: "#5cf0c8",
  lost: "#5cf0c8",
  "crc-reject": "#ff3b4a",
  "corrupt-pass": "#f2c14e",
  forged: "#ff3b4a",
  replay: "#ff7a29",
};

/** Packets in flight from the simulation store, travelling along the radio arc. */
export function SimPackets({
  curve,
  attackerCurve,
  size = 0.45,
}: {
  curve: THREE.Curve<THREE.Vector3>;
  attackerCurve?: THREE.Curve<THREE.Vector3>;
  size?: number;
}) {
  const pool = useRef<THREE.Group>(null);
  const trail = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const g = pool.current;
    if (!g) return;
    const list = useSim.getState().inFlight;
    const now = performance.now();
    g.children.forEach((child, i) => {
      const f = list[list.length - 1 - i];
      const grp = child as THREE.Group;
      if (!f) {
        grp.visible = false;
        return;
      }
      const k = (now - f.start) / f.duration;
      const c = f.origin === "attacker" && attackerCurve ? attackerCurve : curve;
      const core = grp.children[0] as THREE.Mesh;
      const halo = grp.children[1] as THREE.Mesh;
      const burst = grp.children[2] as THREE.Mesh;
      const coreM = core.material as THREE.MeshBasicMaterial;
      const haloM = halo.material as THREE.MeshBasicMaterial;
      const burstM = burst.material as THREE.MeshBasicMaterial;
      const col = FATE_COLOR[f.fate];
      coreM.color.set(f.fate === "crc-reject" && k < 0.85 ? "#5cf0c8" : col);
      haloM.color.copy(coreM.color);
      if (k < 0 || k > 1.7) {
        grp.visible = false;
        return;
      }
      grp.visible = true;
      if (f.fate === "lost" && k > 0.55) {
        // fades out mid-air: the packet never reaches the gateway
        const fade = Math.max(0, 1 - (k - 0.55) / 0.25);
        c.getPointAt(Math.min(0.62, k), core.position);
        halo.position.copy(core.position);
        coreM.opacity = fade;
        haloM.opacity = fade * 0.35;
        burstM.opacity = 0;
        return;
      }
      if (k <= 1) {
        c.getPointAt(k, core.position);
        c.getPointAt(Math.max(0, k - 0.04), trail);
        halo.position.copy(trail);
        coreM.opacity = 1;
        haloM.opacity = 0.35;
        burstM.opacity = 0;
      } else {
        coreM.opacity = 0;
        haloM.opacity = 0;
        const kb = (k - 1) / 0.7;
        c.getPointAt(1, burst.position);
        burst.scale.setScalar(size * (1 + kb * 5));
        burstM.color.set(f.fate === "crc-reject" || f.fate === "forged" || f.fate === "replay" ? "#ff3b4a" : col);
        burstM.opacity = (1 - kb) * 0.6;
      }
    });
  });
  return (
    <group ref={pool}>
      {Array.from({ length: 6 }).map((_, i) => (
        <group key={i} visible={false}>
          <mesh scale={size}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#5cf0c8" transparent toneMapped={false} />
          </mesh>
          <mesh scale={size * 2.2}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#5cf0c8" transparent opacity={0.35} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh>
            <sphereGeometry args={[1, 20, 14]} />
            <meshBasicMaterial color="#ff3b4a" transparent opacity={0} depthWrite={false} wireframe toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
