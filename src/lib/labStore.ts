"use client";

import { create } from "zustand";
import type { ComponentId } from "./content";
import type * as THREE from "three";

interface LabState {
  hovered: ComponentId | null;
  selected: ComponentId | null;
  exploded: boolean;
  showWires: boolean;
  showLabels: boolean;
  site: "node" | "gateway";
  setHovered: (id: ComponentId | null) => void;
  select: (id: ComponentId | null) => void;
  setExploded: (v: boolean) => void;
  setShowWires: (v: boolean) => void;
  setShowLabels: (v: boolean) => void;
  setSite: (s: "node" | "gateway") => void;
}

export const useLab = create<LabState>()((set) => ({
  hovered: null,
  selected: null,
  exploded: false,
  showWires: true,
  showLabels: true,
  site: "node",
  setHovered: (hovered) => set({ hovered }),
  select: (selected) => set({ selected }),
  setExploded: (exploded) => set({ exploded }),
  setShowWires: (showWires) => set({ showWires }),
  setShowLabels: (showLabels) => set({ showLabels }),
  setSite: (site) => set({ site, selected: null }),
}));

/** Registry of the 3D objects of each component, so cameras can frame them. */
export const partRegistry = new Map<string, THREE.Object3D>();

/** Camera controls of each lab canvas (explore / twin), for DOM zoom buttons. */
export const labControls: Record<string, { dolly: (d: number, t?: boolean) => unknown } | null> = {};
