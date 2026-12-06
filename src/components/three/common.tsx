"use client";

import { useMemo, useState } from "react";
import * as THREE from "three";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette, Noise } from "@react-three/postprocessing";
import { useThree } from "@react-three/fiber";

/** Studio/night reflections without any network fetch (no HDR file). */
export function NightEnvironment({ warm = 0.6 }: { warm?: number }) {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={0.55}>
      <Lightformer form="rect" intensity={1.6} color="#dfe9ff" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
      <Lightformer form="rect" intensity={1.1} color="#7fd8ff" position={[-9, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
      <Lightformer form="rect" intensity={2.2 * warm} color="#ff8a4a" position={[9, 1.5, -4]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="ring" intensity={0.8} color="#5cf0c8" position={[0, 3, 9]} scale={3} />
    </Environment>
  );
}

/** Bloom + vignette + grain. Disabled automatically on weak GPUs. */
export function Effects({ bloom = 0.85, threshold = 0.82 }: { bloom?: number; threshold?: number }) {
  const [enabled, setEnabled] = useState(true);
  const setDpr = useThree((s) => s.setDpr);
  return (
    <>
      <PerformanceMonitor
        onDecline={() => {
          setDpr(1);
        }}
        onFallback={() => setEnabled(false)}
        flipflops={3}
      />
      {enabled && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={bloom} luminanceThreshold={threshold} luminanceSmoothing={0.2} />
          <Noise opacity={0.035} premultiply />
          <Vignette eskil={false} offset={0.18} darkness={0.72} />
        </EffectComposer>
      )}
    </>
  );
}

/** Dark self-healing cutting mat with a 1 cm grid (1 unit = 10 mm). */
export function Workbench({ size = 160 }: { size?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#0c1512";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "rgba(120,190,170,0.10)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 10; i++) {
      const p = (i / 10) * 512;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(120,190,170,0.22)";
    ctx.lineWidth = 3;
    ctx.strokeRect(1, 1, 510, 510);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(size / 10, size / 10);
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [size]);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial map={tex} roughness={0.92} metalness={0} />
    </mesh>
  );
}

export function LabLights({ shadowSize = 30 }: { shadowSize?: number }) {
  return (
    <>
      <hemisphereLight args={["#9bb8c8", "#0b0f0d", 0.55]} />
      <directionalLight
        position={[12, 26, 16]}
        intensity={1.6}
        color="#e3eeff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-shadowSize}
        shadow-camera-right={shadowSize}
        shadow-camera-top={shadowSize}
        shadow-camera-bottom={-shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
      <directionalLight position={[-18, 10, -14]} intensity={1.1} color="#ff8040" />
      <directionalLight position={[-10, 6, 20]} intensity={0.35} color="#7ad7ff" />
    </>
  );
}
