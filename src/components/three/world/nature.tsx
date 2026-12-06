"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";

/* ----------------------------------------------------------- utilities */

export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** De-quantize (KHR_mesh_quantization) so transforms can be baked safely. */
function toFloat(geo: THREE.BufferGeometry) {
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name] as THREE.BufferAttribute;
    const arr = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) {
      arr[i * a.itemSize] = a.getX(i);
      if (a.itemSize > 1) arr[i * a.itemSize + 1] = a.getY(i);
      if (a.itemSize > 2) arr[i * a.itemSize + 2] = a.getZ(i);
      if (a.itemSize > 3) arr[i * a.itemSize + 3] = a.getW(i);
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  if (geo.index) out.setIndex(geo.index.clone());
  return out;
}

export interface KitPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Load a GLB and bake it into parts normalised to height 1, base at y = 0. */
export function useKit(url: string, tint?: (m: THREE.MeshStandardMaterial) => void): KitPart[] {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const parts: KitPart[] = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const g = toFloat(mesh.geometry);
      g.applyMatrix4(mesh.matrixWorld);
      const m = (mesh.material as THREE.MeshStandardMaterial).clone();
      m.roughness = 0.92;
      m.metalness = 0;
      tint?.(m);
      parts.push({ geometry: g, material: m });
    });
    const box = new THREE.Box3();
    parts.forEach((p) => {
      p.geometry.computeBoundingBox();
      box.union(p.geometry.boundingBox!);
    });
    const h = box.max.y - box.min.y || 1;
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    parts.forEach((p) => {
      p.geometry.translate(-cx, -box.min.y, -cz);
      p.geometry.scale(1 / h, 1 / h, 1 / h);
      p.geometry.computeVertexNormals();
      p.geometry.computeBoundingSphere();
    });
    return parts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
}

export interface Placement {
  x: number;
  y: number;
  z: number;
  s: number; // height in world units
  r: number;
  w?: number; // width multiplier
}

export function Instances({ parts, items, castShadow = true }: { parts: KitPart[]; items: Placement[]; castShadow?: boolean }) {
  return (
    <>
      {parts.map((p, i) => (
        <InstancedPart key={i} part={p} items={items} castShadow={castShadow} />
      ))}
    </>
  );
}

function InstancedPart({ part, items, castShadow }: { part: KitPart; items: Placement[]; castShadow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(it.x, it.y, it.z);
      o.rotation.set(0, it.r, 0);
      const w = it.w ?? 1;
      o.scale.set(it.s * w, it.s, it.s * w);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[part.geometry, part.material, items.length]} castShadow={castShadow} receiveShadow />;
}

/* --------------------------------------------------------------- island */

/** Floating diorama island: grassy top with gentle relief, rocky tapered underside. */
export function Island({
  radius,
  depth = 7,
  seed = 1,
  top = "#17241a",
  rock = "#1a1714",
  flatCenter = 0,
}: {
  radius: number;
  depth?: number;
  seed?: number;
  top?: string;
  rock?: string;
  flatCenter?: number;
}) {
  const { topGeo, botGeo } = useMemo(() => {
    const rnd = mulberry32(seed);
    const seg = 72;
    const phases = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
    const edge = (a: number) => 1 + 0.06 * Math.sin(a * 3 + phases[0]) + 0.04 * Math.sin(a * 7 + phases[1]) + 0.025 * Math.sin(a * 13 + phases[2]);

    // Top: polar grid
    const rings = 18;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const cTop = new THREE.Color(top);
    for (let r = 0; r <= rings; r++) {
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        const rr = (r / rings) * radius * edge(a);
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const dist = rr / radius;
        let y = 0.35 * Math.sin(x * 0.35 + phases[0]) * Math.cos(z * 0.3 + phases[1]) + 0.15 * Math.sin(x * 1.1 + z * 0.9);
        if (dist * radius < flatCenter) y *= 0.1;
        y -= Math.pow(dist, 6) * 0.6;
        pos.push(x, y, z);
        const v = 0.82 + rnd() * 0.3;
        col.push(cTop.r * v, cTop.g * v, cTop.b * v);
      }
    }
    for (let r = 0; r < rings; r++)
      for (let s = 0; s < seg; s++) {
        const a = r * seg + s;
        const b = r * seg + ((s + 1) % seg);
        const c = (r + 1) * seg + s;
        const d = (r + 1) * seg + ((s + 1) % seg);
        idx.push(a, c, b, b, c, d);
      }
    const topGeo = new THREE.BufferGeometry();
    topGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    topGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    topGeo.setIndex(idx);
    topGeo.computeVertexNormals();

    // Underside: jagged cone, layered soil/rock colours
    const layers = 10;
    const bp: number[] = [];
    const bc: number[] = [];
    const bi: number[] = [];
    const soil = new THREE.Color("#2b1f17");
    const rk = new THREE.Color(rock);
    for (let l = 0; l <= layers; l++) {
      const t = l / layers;
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        const jag = 1 + (rnd() - 0.5) * 0.18 * t;
        const rr = radius * edge(a) * (1 - Math.pow(t, 0.75) * 0.97) * jag;
        const y = -0.6 - t * depth * (0.85 + 0.3 * rnd() * t);
        bp.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
        const c = soil.clone().lerp(rk, Math.min(1, t * 1.6));
        const v = 0.7 + rnd() * 0.45;
        bc.push(c.r * v, c.g * v, c.b * v);
      }
    }
    // lip ring connecting to top edge
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      bp.push(Math.cos(a) * radius * edge(a), -0.55, Math.sin(a) * radius * edge(a));
      bc.push(cTop.r * 0.7, cTop.g * 0.7, cTop.b * 0.7);
    }
    const lip = (layers + 1) * seg;
    for (let s = 0; s < seg; s++) {
      const a = lip + s;
      const b = lip + ((s + 1) % seg);
      const c = s;
      const d = (s + 1) % seg;
      bi.push(a, b, c, b, d, c);
    }
    for (let l = 0; l < layers; l++)
      for (let s = 0; s < seg; s++) {
        const a = l * seg + s;
        const b = l * seg + ((s + 1) % seg);
        const c = (l + 1) * seg + s;
        const d = (l + 1) * seg + ((s + 1) % seg);
        bi.push(a, b, c, b, d, c);
      }
    const botGeo = new THREE.BufferGeometry();
    botGeo.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3));
    botGeo.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
    botGeo.setIndex(bi);
    botGeo.computeVertexNormals();
    return { topGeo, botGeo };
  }, [radius, depth, seed, top, rock, flatCenter]);

  return (
    <group>
      <mesh geometry={topGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} flatShading />
      </mesh>
      <mesh geometry={botGeo} castShadow>
        <meshStandardMaterial vertexColors roughness={1} flatShading side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* --------------------------------------------------------------- forest */

const TREE_URLS = {
  pine: "/models/forest/scots-pine.glb",
  spruce: "/models/forest/spruce.glb",
  young: "/models/forest/pine-young.glb",
  fern: "/models/forest/fern.glb",
  boulder: "/models/forest/boulder.glb",
};
Object.values(TREE_URLS).forEach((u) => useGLTF.preload(u));

const nightTint = (m: THREE.MeshStandardMaterial) => {
  m.color.multiplyScalar(0.8);
};

export function Forest({
  radius,
  clearing,
  seed = 7,
  count = 70,
  avoid = [],
  heightScale = 1,
}: {
  radius: number;
  clearing: number;
  seed?: number;
  count?: number;
  avoid?: { x: number; z: number; r: number }[];
  heightScale?: number;
}) {
  const pine = useKit(TREE_URLS.pine, nightTint);
  const spruce = useKit(TREE_URLS.spruce, nightTint);
  const young = useKit(TREE_URLS.young, nightTint);
  const fern = useKit(TREE_URLS.fern, nightTint);
  const boulder = useKit(TREE_URLS.boulder, nightTint);

  const sets = useMemo(() => {
    const rnd = mulberry32(seed);
    const out = { pine: [] as Placement[], spruce: [] as Placement[], young: [] as Placement[], fern: [] as Placement[], boulder: [] as Placement[] };
    const taken: { x: number; z: number; r: number }[] = [...avoid];
    const free = (x: number, z: number, r: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r);
    let tries = 0;
    while (out.pine.length + out.spruce.length + out.young.length < count && tries++ < count * 40) {
      const a = rnd() * Math.PI * 2;
      const d = clearing + Math.sqrt(rnd()) * (radius * 0.92 - clearing);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const kind = rnd();
      const r = kind < 0.45 ? 1.0 : kind < 0.8 ? 0.8 : 0.5;
      if (!free(x, z, r)) continue;
      taken.push({ x, z, r });
      const edgeBoost = 0.75 + (d / radius) * 0.5;
      if (kind < 0.45) out.spruce.push({ x, y: -0.05, z, s: (4.2 + rnd() * 3.2) * edgeBoost * heightScale, r: rnd() * 6.28, w: 0.9 + rnd() * 0.25 });
      else if (kind < 0.8) out.pine.push({ x, y: -0.05, z, s: (4.6 + rnd() * 3.0) * edgeBoost * heightScale, r: rnd() * 6.28, w: 0.95 });
      else out.young.push({ x, y: -0.05, z, s: (1.6 + rnd() * 1.6) * heightScale, r: rnd() * 6.28 });
    }
    for (let i = 0; i < count * 0.7; i++) {
      const a = rnd() * Math.PI * 2;
      const d = clearing * 0.75 + rnd() * (radius * 0.95 - clearing * 0.75);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!avoid.every((t) => Math.hypot(t.x - x, t.z - z) > t.r)) continue;
      out.fern.push({ x, y: -0.05, z, s: 0.5 + rnd() * 0.5, r: rnd() * 6.28 });
    }
    for (let i = 0; i < count * 0.12; i++) {
      const a = rnd() * Math.PI * 2;
      const d = clearing + rnd() * (radius * 0.9 - clearing);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!free(x, z, 0.6)) continue;
      out.boulder.push({ x, y: -0.2, z, s: 0.6 + rnd() * 0.9, r: rnd() * 6.28, w: 1.4 });
    }
    return out;
  }, [radius, clearing, seed, count, avoid, heightScale]);

  return (
    <group>
      <Instances parts={spruce} items={sets.spruce} />
      <Instances parts={pine} items={sets.pine} />
      <Instances parts={young} items={sets.young} />
      <Instances parts={fern} items={sets.fern} castShadow={false} />
      <Instances parts={boulder} items={sets.boulder} />
    </group>
  );
}

/* ------------------------------------------------------------- particles */

const particleVert = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  uniform float uPixelRatio;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z);
  }
`;
const particleFrag = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  uniform float uSoft;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(uSoft, 0.5, d)) * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;

interface ParticleCfg {
  count: number;
  seed?: number;
  spawn: (rnd: () => number, out: THREE.Vector3) => void;
  life: [number, number];
  velocity: (rnd: () => number, out: THREE.Vector3) => void;
  size: [number, number]; // start, end
  color: (t: number, rnd: number, out: THREE.Color) => void;
  alpha: (t: number) => number;
  additive?: boolean;
  soft?: number;
  turbulence?: number;
  active?: () => number; // 0..1 emission strength
}

export function Particles(cfg: ParticleCfg) {
  const { geo, state } = useMemo(() => {
    const rnd = mulberry32(cfg.seed ?? 3);
    const n = cfg.count;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const state = {
      rnd,
      age: new Float32Array(n),
      life: new Float32Array(n),
      vel: new Float32Array(n * 3),
      seedv: new Float32Array(n),
    };
    const v = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      state.life[i] = cfg.life[0] + rnd() * (cfg.life[1] - cfg.life[0]);
      state.age[i] = rnd() * state.life[i]; // pre-warm so the effect starts mid-flow
      state.seedv[i] = rnd();
      cfg.spawn(rnd, p);
      cfg.velocity(rnd, v);
      state.vel.set([v.x, v.y, v.z], i * 3);
      pos.set([p.x + v.x * state.age[i], p.y + v.y * state.age[i], p.z + v.z * state.age[i]], i * 3);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return { geo, state };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particleVert,
        fragmentShader: particleFrag,
        transparent: true,
        depthWrite: false,
        blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { uPixelRatio: { value: 1 }, uSoft: { value: cfg.soft ?? 0.0 } },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const tmpV = useMemo(() => new THREE.Vector3(), []);
  const tmpC = useMemo(() => new THREE.Color(), []);

  useFrame(({ gl, clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
    const n = cfg.count;
    const P = geo.attributes.position as THREE.BufferAttribute;
    const S = geo.attributes.aSize as THREE.BufferAttribute;
    const A = geo.attributes.aAlpha as THREE.BufferAttribute;
    const C = geo.attributes.aColor as THREE.BufferAttribute;
    const strength = cfg.active ? cfg.active() : 1;
    const tt = clock.elapsedTime;
    const turb = cfg.turbulence ?? 0;
    for (let i = 0; i < n; i++) {
      state.age[i] += dt;
      if (state.age[i] > state.life[i]) {
        // respawn only a fraction of particles proportional to the emission strength
        if (state.seedv[i] <= strength) {
          state.age[i] = 0;
          cfg.spawn(state.rnd, tmpV);
          P.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
          cfg.velocity(state.rnd, tmpV);
          state.vel[i * 3] = tmpV.x;
          state.vel[i * 3 + 1] = tmpV.y;
          state.vel[i * 3 + 2] = tmpV.z;
        } else {
          A.setX(i, 0);
          continue;
        }
      } else {
        const sv = state.seedv[i] * 10;
        P.setXYZ(
          i,
          P.getX(i) + (state.vel[i * 3] + Math.sin(tt * 1.3 + sv) * turb) * dt,
          P.getY(i) + state.vel[i * 3 + 1] * dt,
          P.getZ(i) + (state.vel[i * 3 + 2] + Math.cos(tt * 1.1 + sv) * turb) * dt,
        );
      }
      const t = Math.min(1, state.age[i] / state.life[i]);
      S.setX(i, cfg.size[0] + (cfg.size[1] - cfg.size[0]) * t);
      A.setX(i, cfg.alpha(t));
      cfg.color(t, state.seedv[i], tmpC);
      C.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
    }
    P.needsUpdate = true;
    S.needsUpdate = true;
    A.needsUpdate = true;
    C.needsUpdate = true;
  });

  return <points geometry={geo} material={material} frustumCulled={false} />;
}

/* ------------------------------------------------------------------ stars */

export function Stars({ count = 1600, radius = 260 }: { count?: number; radius?: number }) {
  const geo = useMemo(() => {
    const rnd = mulberry32(11);
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const alpha = new Float32Array(count);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = rnd();
      const v = rnd() * 0.85 + 0.12;
      const th = u * Math.PI * 2;
      const ph = Math.acos(1 - v);
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * radius;
      pos[i * 3 + 1] = Math.cos(ph) * radius * 0.6 + 10;
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * radius;
      size[i] = 0.6 + rnd() * 1.8;
      alpha[i] = 0.25 + rnd() * 0.75;
      const warm = rnd();
      col[i * 3] = 0.8 + warm * 0.2;
      col[i * 3 + 1] = 0.85 + warm * 0.1;
      col[i * 3 + 2] = 1;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    return g;
  }, [count, radius]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particleVert.replace("(300.0 / -mv.z)", "(1.0)"),
        fragmentShader: particleFrag,
        transparent: true,
        depthWrite: false,
        uniforms: { uPixelRatio: { value: 1 }, uSoft: { value: 0.0 } },
      }),
    [],
  );
  useFrame(({ gl }) => {
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio() * 2;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
