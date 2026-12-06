"use client";

import { create } from "zustand";

interface UIState {
  active: string; // active section id
  flowStep: number; // 1..8
  webgl: boolean | null;
  reduced: boolean;
  setActive: (id: string) => void;
  setFlowStep: (n: number) => void;
  setWebgl: (v: boolean) => void;
  setReduced: (v: boolean) => void;
}

export const useUI = create<UIState>()((set) => ({
  active: "intro",
  flowStep: 1,
  webgl: null,
  reduced: false,
  setActive: (active) => set({ active }),
  setFlowStep: (flowStep) => set({ flowStep }),
  setWebgl: (webgl) => set({ webgl }),
  setReduced: (reduced) => set({ reduced }),
}));
