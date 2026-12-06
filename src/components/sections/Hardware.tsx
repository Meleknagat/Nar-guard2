"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { HARDWARE, PINOUT, type ComponentId } from "@/lib/content";
import { labControls, useLab } from "@/lib/labStore";
import { useUI } from "@/lib/uiStore";
import { SectionHeading, StatusBadge, Toggle } from "@/components/ui/primitives";
import { useCoarsePointer, useLazyMount } from "@/components/ui/hooks";

const LabCanvas = dynamic(() => import("@/components/three/LabCanvas"), {
  ssr: false,
  loading: () => <CanvasLoading label="Chargement du modèle 3D…" />,
});

export function CanvasLoading({ label }: { label: string }) {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="flex items-center gap-3 text-[var(--muted)]">
        <span className="h-2 w-2 animate-ping rounded-full bg-[var(--signal)]" />
        <span className="mono text-[11px] uppercase tracking-[0.18em]">{label}</span>
      </div>
    </div>
  );
}

const PIN_TO_PART: Record<string, ComponentId> = {
  D5: "dht11",
  A0: "mq2",
  A2: "ldr",
  A1: "ky026",
  "D0 / D1": "uno-node",
  D2: "shield-node",
  "D3 / D4": "shield-node",
  "D6 / D7": "shield-node",
  D9: "shield-node",
  D10: "shield-node",
  "D11–D13": "shield-node",
};

const KIND_COLOR: Record<string, string> = {
  radio: "var(--signal)",
  sensor: "var(--ember)",
  gps: "var(--ink-2)",
  usb: "var(--ink-2)",
  free: "var(--muted)",
  reserved: "var(--sim)",
};

export function Hardware() {
  const frame = useRef<HTMLDivElement>(null);
  const { mounted: near, active } = useLazyMount(frame, "300px");
  const webgl = useUI((s) => s.webgl);
  const coarse = useCoarsePointer();
  const [touchActive, setTouchActive] = useState(false);
  const [wheel, setWheel] = useState(false);
  const site = useLab((s) => s.site);
  const selected = useLab((s) => s.selected);
  const exploded = useLab((s) => s.exploded);
  const showWires = useLab((s) => s.showWires);
  const showLabels = useLab((s) => s.showLabels);
  const lab = useLab.getState();
  const interactive = !coarse || touchActive;

  const parts = HARDWARE.filter((h) => (site === "node" ? h.site === "Nœud de terrain" : h.site === "Centre de surveillance"));
  const sel = HARDWARE.find((h) => h.id === selected) ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") useLab.getState().select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const zoom = (k: number) => {
    const c = labControls.explore;
    if (c) c.dolly(k, true);
  };

  return (
    <section id="materiel" data-opaque className="relative z-10 bg-[var(--bg)] px-4 py-28 sm:px-8">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <SectionHeading
            num="04"
            label="Le matériel"
            title={
              <>
                Le vrai prototype,
                <br />
                <span className="font-serif-accent normal-case text-[var(--ember)]">pièce par pièce.</span>
              </>
            }
            lead="Deux Arduino Uno R3, deux shields Dragino LoRa/GPS v1.3, un Raspberry Pi 3 B+, trois capteurs validés et un détecteur de flamme encore attendu. Tournez, ouvrez la vue éclatée, cliquez sur une pièce."
          />
          <div className="flex rounded-full border border-[var(--line-2)] p-1" role="tablist" aria-label="Site">
            {(
              [
                ["node", "Nœud de terrain"],
                ["gateway", "Centre de surveillance"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={site === k}
                onClick={() => lab.setSite(k)}
                className={`focus-ring rounded-full px-4 py-2 text-[13px] transition-colors ${site === k ? "bg-[var(--ink)] text-black" : "text-[var(--ink-2)] hover:text-[var(--ink)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* component list */}
          <nav aria-label="Composants" className="order-2 lg:order-1">
            <ol className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
              {parts.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => lab.select(selected === p.id ? null : p.id)}
                    onMouseEnter={() => lab.setHovered(p.id)}
                    onMouseLeave={() => lab.setHovered(null)}
                    aria-pressed={selected === p.id}
                    className={`focus-ring group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      selected === p.id ? "border-[var(--ember)] bg-[rgba(255,106,43,0.08)]" : "border-[var(--line)] hover:border-[var(--line-2)] hover:bg-white/[0.02]"
                    }`}
                  >
                    <span
                      className={`mono grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] ${
                        p.status === "blocked" ? "bg-[var(--sim)] text-black" : selected === p.id ? "bg-[var(--ember)] text-black" : "bg-white/10 text-[var(--ink)]"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] text-[var(--ink)]">{p.name}</span>
                      <span className="block truncate text-[11px] text-[var(--muted)]">
                        {p.short}
                        {p.pin ? ` · ${p.pin}` : ""}
                      </span>
                    </span>
                    <StatusBadge status={p.status} label={p.status === "done" ? "✓" : p.status === "blocked" ? "attente" : "partiel"} className="!px-1.5" />
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-4 rounded-xl border border-[var(--line)] p-3">
              <Toggle checked={exploded} onChange={lab.setExploded} label="Vue éclatée" hint="Sépare cartes, shield et capteurs" tone="ember" />
              <Toggle checked={showWires} onChange={lab.setShowWires} label="Liaisons" hint={site === "node" ? "Fils vers D5, A0, A2, 5V, GND" : "Câble USB vers le Raspberry Pi"} />
              <Toggle checked={showLabels} onChange={lab.setShowLabels} label="Repères numérotés" />
            </div>
          </nav>

          {/* 3D frame */}
          <div className="order-1 lg:order-2">
            <div
              ref={frame}
              className="relative h-[clamp(460px,76vh,860px)] overflow-hidden rounded-3xl border border-[var(--line)] bg-[#060c0a]"
              onPointerDown={() => setWheel(true)}
              onPointerLeave={() => setWheel(false)}
            >
              {webgl === false ? (
                <NoWebGL />
              ) : near ? (
                <LabCanvas mode="explore" interactive={interactive} wheelZoom={wheel} active={active} />
              ) : (
                <CanvasLoading label="Modèle 3D en attente" />
              )}

              {/* overlay chrome */}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
                <div className="glass pointer-events-auto rounded-full px-3 py-1.5">
                  <span className="mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-2)]">
                    {site === "node" ? "Site 1 · nœud de terrain" : "Site 2 · passerelle + Raspberry Pi"}
                  </span>
                </div>
                <div className="pointer-events-auto flex gap-1.5">
                  <IconBtn label="Zoom avant" onClick={() => zoom(4)}>
                    +
                  </IconBtn>
                  <IconBtn label="Zoom arrière" onClick={() => zoom(-4)}>
                    −
                  </IconBtn>
                  <IconBtn label="Vue d'ensemble" onClick={() => lab.select(null)}>
                    ⟲
                  </IconBtn>
                </div>
              </div>

              {coarse && !touchActive && webgl !== false && (
                <div className="absolute inset-x-0 bottom-0 flex justify-center p-4">
                  <button
                    type="button"
                    onClick={() => setTouchActive(true)}
                    className="focus-ring glass-strong rounded-full px-4 py-2 text-[13px] text-[var(--ink)]"
                  >
                    Toucher pour manipuler la 3D
                  </button>
                </div>
              )}
              {coarse && touchActive && (
                <div className="absolute bottom-4 right-4">
                  <button type="button" onClick={() => setTouchActive(false)} className="focus-ring rounded-full bg-[var(--ink)] px-4 py-2 text-[13px] text-black">
                    Terminer
                  </button>
                </div>
              )}
              {!coarse && (
                <p className="mono pointer-events-none absolute bottom-4 left-4 text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
                  Glisser : tourner · clic droit : déplacer · clic puis molette : zoom
                </p>
              )}

              {/* details panel */}
              <AnimatePresence>
                {sel && (
                  <motion.aside
                    key={sel.id}
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 30 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="glass-strong thin-scroll absolute bottom-4 right-4 top-16 hidden w-[min(380px,42%)] overflow-y-auto rounded-2xl p-5 md:block"
                    aria-live="polite"
                  >
                    <PartDetails id={sel.id} />
                  </motion.aside>
                )}
              </AnimatePresence>
            </div>
            {/* mobile details */}
            {sel && (
              <div className="glass-strong mt-3 rounded-2xl p-5 md:hidden" aria-live="polite">
                <PartDetails id={sel.id} />
              </div>
            )}
          </div>
        </div>

        {/* Pinout */}
        <div className="mt-16 grid gap-8 lg:grid-cols-[1fr_1.5fr]" data-reveal>
          <div>
            <div className="eyebrow">Brochage du nœud</div>
            <h3 className="font-display mt-3 text-4xl font-bold uppercase leading-none">Aucun cavalier modifié</h3>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[var(--ink-2)]">
              Le guide d&apos;origine plaçait le DHT11 sur D7, déjà utilisée par la radio (DIO2) : il a été déplacé sur D5. Cliquez une broche pour voir la pièce concernée.
            </p>
            <div className="mt-5 flex flex-wrap gap-3 text-[11px] text-[var(--muted)]">
              {(
                [
                  ["radio", "Radio LoRa"],
                  ["sensor", "Capteur"],
                  ["reserved", "Réservée"],
                  ["gps", "GPS / USB"],
                ] as const
              ).map(([k, l]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: KIND_COLOR[k] }} />
                  {l}
                </span>
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--line)] sm:grid-cols-3">
            {PINOUT.map((p) => {
              const part = PIN_TO_PART[p.pin];
              return (
                <li key={p.pin} className="bg-[var(--bg)]">
                  <button
                    type="button"
                    disabled={!part}
                    onClick={() => {
                      if (!part) return;
                      lab.setSite("node");
                      lab.setExploded(false);
                      window.setTimeout(() => useLab.getState().select(part), 60);
                      frame.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="focus-ring flex h-full w-full flex-col items-start gap-1 p-4 text-left transition-colors enabled:hover:bg-white/[0.03] disabled:cursor-default"
                  >
                    <span className="mono flex items-center gap-2 text-[15px] text-[var(--ink)]">
                      <span className="h-2 w-2 rounded-full" style={{ background: KIND_COLOR[p.kind] }} />
                      {p.pin}
                    </span>
                    <span className="text-[12.5px] text-[var(--ink-2)]">{p.use}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="focus-ring glass grid h-9 w-9 place-items-center rounded-full text-[16px] text-[var(--ink)] hover:bg-white/10">
      {children}
    </button>
  );
}

export function PartDetails({ id }: { id: ComponentId }) {
  const p = HARDWARE.find((h) => h.id === id)!;
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="eyebrow">{p.site}</div>
        <button type="button" onClick={() => useLab.getState().select(null)} className="focus-ring -mr-1 -mt-1 rounded-full px-2 text-[18px] text-[var(--muted)] hover:text-[var(--ink)]" aria-label="Fermer">
          ×
        </button>
      </div>
      <h3 className="font-display mt-2 text-3xl font-bold uppercase leading-none">{p.name}</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusBadge status={p.status} label={p.statusNote} />
        {p.pin && <span className="mono rounded-full border border-[var(--line-2)] px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-[var(--ink-2)]">Broche {p.pin}</span>}
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-[var(--ink)]">{p.role}</p>
      <ul className="mt-4 space-y-2.5">
        {p.details.map((d) => (
          <li key={d} className="flex gap-2.5 text-[13px] leading-relaxed text-[var(--ink-2)]">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--ember)]" />
            <span>{renderCode(d)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function renderCode(s: string) {
  const parts = s.split("`");
  return parts.map((t, i) =>
    i % 2 ? (
      <code key={i} className="mono rounded bg-white/10 px-1 text-[0.92em] text-[var(--ink)]">
        {t}
      </code>
    ) : (
      <span key={i}>{t}</span>
    ),
  );
}

function NoWebGL() {
  return (
    <div className="grid h-full place-items-center p-8 text-center">
      <div className="max-w-md">
        <div className="eyebrow">WebGL indisponible</div>
        <p className="mt-3 text-[15px] text-[var(--ink-2)]">
          Ce navigateur ne peut pas afficher la 3D. La liste des composants, leurs rôles, le brochage et la simulation restent entièrement utilisables.
        </p>
      </div>
    </div>
  );
}
