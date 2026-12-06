"use client";

import { useEffect, useState, type RefObject } from "react";

/** true while the element is within `margin` of the viewport (used to mount/unmount WebGL canvases). */
export function useNear(ref: RefObject<HTMLElement | null>, margin = "400px") {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return near;
}

/**
 * Lazy mount for WebGL canvases: `mounted` turns true the first time the element comes near and stays true
 * (unmounting drei Html roots mid-render is unsafe), `active` follows visibility to pause the frame loop.
 */
export function useLazyMount(ref: RefObject<HTMLElement | null>, margin = "400px") {
  const active = useNear(ref, margin);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (active) setMounted(true);
  }, [active]);
  return { mounted: mounted || active, active };
}

/** true for touch-first devices (coarse pointer, no hover). */
export function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse) and (hover: none)");
    const apply = () => setCoarse(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return coarse;
}
