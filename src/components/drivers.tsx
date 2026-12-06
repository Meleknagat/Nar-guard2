"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { storyState } from "@/lib/story";
import { useUI } from "@/lib/uiStore";
import { useSim } from "@/lib/sim/store";
import { SECTIONS } from "@/lib/content";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Reads the DOM on every scroll update (via ScrollTrigger) and publishes:
 *  - which camera shots to blend (elements with [data-shot])
 *  - whether the fixed story canvas is hidden behind an opaque section ([data-opaque])
 *  - progress through the 8 steps of "Fonctionnement" ([data-step])
 *  - the active section for the navigation
 */
export function ScrollDriver() {
  useGSAP(() => {
    const compute = () => {
      const vh = window.innerHeight;
      const mid = vh / 2;
      const shots = Array.from(document.querySelectorAll<HTMLElement>("[data-shot]"));
      const centers = shots.map((el) => {
        const r = el.getBoundingClientRect();
        return { name: el.dataset.shot!, c: r.top + r.height / 2 };
      });
      if (centers.length) {
        if (mid <= centers[0].c) {
          storyState.from = storyState.to = centers[0].name;
          storyState.t = 0;
        } else if (mid >= centers[centers.length - 1].c) {
          storyState.from = storyState.to = centers[centers.length - 1].name;
          storyState.t = 0;
        } else {
          for (let i = 0; i < centers.length - 1; i++) {
            const a = centers[i];
            const b = centers[i + 1];
            if (mid >= a.c && mid <= b.c) {
              storyState.from = a.name;
              storyState.to = b.name;
              storyState.t = (mid - a.c) / Math.max(1, b.c - a.c);
              break;
            }
          }
        }
      }

      // Story canvas hidden when an opaque section covers the whole viewport
      const opaque = Array.from(document.querySelectorAll<HTMLElement>("[data-opaque]"));
      storyState.visible = !opaque.some((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= 0 && r.bottom >= vh;
      });

      // Flow progress
      const steps = Array.from(document.querySelectorAll<HTMLElement>("[data-step]"));
      let flow = 0;
      for (const el of steps) {
        const r = el.getBoundingClientRect();
        const n = Number(el.dataset.step);
        if (mid >= r.top && mid < r.bottom) {
          flow = n - 1 + (mid - r.top) / r.height;
          break;
        }
        if (mid >= r.bottom) flow = n;
      }
      const flowSection = document.getElementById("fonctionnement");
      if (flowSection) {
        const r = flowSection.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) flow = r.bottom < 0 ? 8 : 0;
      }
      storyState.flow = flow;
      const step = Math.min(8, Math.max(1, Math.floor(flow) + 1));
      if (useUI.getState().flowStep !== step) useUI.getState().setFlowStep(step);

      // Active section
      let active: string = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= mid) active = s.id;
      }
      if (useUI.getState().active !== active) useUI.getState().setActive(active);
    };

    ScrollTrigger.create({ start: 0, end: "max", onUpdate: compute, onRefresh: compute });
    compute();

    const onMove = (e: PointerEvent) => {
      storyState.pointerX = e.clientX / window.innerWidth - 0.5;
      storyState.pointerY = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", compute);

    // Reveal animations (skipped when the user prefers reduced motion)
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.from(el, {
          y: 40,
          opacity: 0,
          duration: 1.1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });
      gsap.utils.toArray<HTMLElement>("[data-reveal-stagger]").forEach((el) => {
        gsap.from(el.children, {
          y: 28,
          opacity: 0,
          duration: 0.9,
          stagger: 0.07,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
        });
      });
    });

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", compute);
      mm.revert();
    };
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      storyState.reduced = mq.matches;
      useUI.getState().setReduced(mq.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    // refresh triggers once fonts and lazy content have laid out
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 1200);
    return () => {
      mq.removeEventListener("change", apply);
      window.clearTimeout(t);
    };
  }, []);

  return null;
}

/** Drives the simulation clock. Runs while the simulation section is on screen (unless paused by the user). */
export function SimDriver() {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = t - last;
      last = t;
      useSim.getState().tick(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return null;
}

/** Detect WebGL once; the experience degrades to DOM-only panels without it. */
export function WebGLProbe() {
  useEffect(() => {
    let ok = false;
    try {
      const c = document.createElement("canvas");
      ok = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      ok = false;
    }
    useUI.getState().setWebgl(ok);
  }, []);
  return null;
}
