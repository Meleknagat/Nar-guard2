"use client";

import dynamic from "next/dynamic";
import { useUI } from "@/lib/uiStore";
import { Nav } from "@/components/ui/Nav";
import { ScrollDriver, SimDriver, WebGLProbe } from "@/components/drivers";
import { Hero, Problem, Solution, Finale } from "@/components/sections/StorySections";
import { Hardware } from "@/components/sections/Hardware";
import { Flow } from "@/components/sections/Flow";
import { Simulation } from "@/components/sections/Simulation";
import { Architecture } from "@/components/sections/Architecture";
import { Technologies } from "@/components/sections/Technologies";
import { Applications } from "@/components/sections/Applications";

const StoryCanvas = dynamic(() => import("@/components/three/StoryCanvas"), { ssr: false });

export default function Experience() {
  const webgl = useUI((s) => s.webgl);
  return (
    <>
      <WebGLProbe />
      <ScrollDriver />
      <SimDriver />
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
        {webgl === false ? (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_30%_70%,rgba(255,106,43,0.18),transparent_60%),var(--bg)]" />
        ) : (
          <StoryCanvas />
        )}
      </div>
      <Nav />
      <main className="relative z-10 overflow-x-clip">
        <Hero />
        <Problem />
        <Solution />
        <Hardware />
        <Flow />
        <Simulation />
        <Architecture />
        <Technologies />
        <Applications />
        <Finale />
      </main>
    </>
  );
}
