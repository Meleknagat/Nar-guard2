"use client";

/** Mutable scroll → camera state shared by the DOM scroll driver and the fixed story canvas. */
export const storyState = {
  from: "hero",
  to: "hero",
  t: 0,
  flow: 0, // 0..8 progress through "Fonctionnement"
  visible: true,
  pointerX: 0,
  pointerY: 0,
  reduced: false,
};

export type Shot = { pos: [number, number, number]; target: [number, number, number]; fov?: number };

export const SHOTS: Record<string, Shot> = {
  hero: { pos: [6.6, 3.5, 8.6], target: [-0.6, 1.9, -0.4], fov: 34 },
  problem: { pos: [-6, 27, 40], target: [-4, 0, 0], fov: 38 },
  solution: { pos: [-34, 34, 46], target: [18, -2, -14], fov: 40 },
  "flow-1": { pos: [1.6, 2.5, 5.0], target: [0.1, 1.3, 0.9], fov: 34 },
  "flow-2": { pos: [3.4, 3.5, 2.0], target: [0.2, 0.8, -1.7], fov: 34 },
  "flow-3": { pos: [-7.8, 6.2, 6.8], target: [-1.6, 3.2, -1.6], fov: 36 },
  "flow-4": { pos: [36.5, 4.6, -19.5], target: [43.0, 0.0, -30], fov: 36 },
  "flow-5": { pos: [45.8, 2.0, -23.6], target: [44.6, -2.4, -29.3], fov: 34 },
  "flow-6": { pos: [50.6, 1.4, -25.2], target: [47.0, -2.4, -29.6], fov: 34 },
  "flow-7": { pos: [53.5, 3.8, -20.5], target: [48.6, 1.6, -30], fov: 36 },
  "flow-8": { pos: [57, 8.4, -17.5], target: [50.6, 6.4, -30], fov: 36 },
  final: { pos: [6, 34, 92], target: [18, -2, -12], fov: 40 },
};
