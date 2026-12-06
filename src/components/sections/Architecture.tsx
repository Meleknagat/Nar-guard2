"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { ARCH_NODES, STATUS_HEX, type ArchId } from "@/lib/architecture";
import { SECURITY } from "@/lib/content";
import { useUI } from "@/lib/uiStore";
import { SectionHeading, StatusBadge } from "@/components/ui/primitives";
import { useLazyMount } from "@/components/ui/hooks";
import { CanvasLoading } from "./Hardware";

const ArchCanvas = dynamic(() => import("@/components/three/ArchCanvas"), {
  ssr: false,
  loading: () => <CanvasLoading label="Chargement de l'architecture…" />,
});

export function Architecture() {
  const frame = useRef<HTMLDivElement>(null);
  const { mounted: near, active } = useLazyMount(frame, "300px");
  const webgl = useUI((s) => s.webgl);
  const reduced = useUI((s) => s.reduced);
  const [selected, setSelected] = useState<ArchId | null>(null);
  const node = ARCH_NODES.find((n) => n.id === selected) ?? null;

  return (
    <section id="architecture" data-opaque className="relative z-10 bg-[var(--bg)] px-4 py-28 sm:px-8">
      <div className="mx-auto max-w-[1500px]">
        <SectionHeading
          num="07"
          label="Architecture"
          title={
            <>
              Deux sites,
              <br />
              <span className="font-serif-accent normal-case text-[var(--signal)]">trois cartes, une liaison radio.</span>
            </>
          }
          lead="Le site surveillé n'a besoin d'aucun réseau : seul le centre de surveillance a Internet. Traits pleins : en place et testé. Pointillés : à développer. Cliquez un bloc pour le détail."
        />

        <div className="mt-10 grid gap-4 xl:grid-cols-[1fr_400px]">
          <div ref={frame} className="relative h-[80svh] overflow-hidden rounded-3xl sm:h-[clamp(360px,58vh,640px)] border border-[var(--line)] bg-[radial-gradient(ellipse_at_50%_40%,#0d1814,#050907_70%)]">
            {webgl === false ? (
              <ArchList selected={selected} onSelect={setSelected} />
            ) : near ? (
              <ArchCanvas selected={selected} onSelect={setSelected} reduced={reduced} active={active} />
            ) : (
              <CanvasLoading label="Architecture en attente" />
            )}
            <Legend />
          </div>

          <aside className="rounded-3xl border border-[var(--line)] bg-[var(--bg-2)] p-5" aria-live="polite">
            <AnimatePresence mode="wait">
              {node ? (
                <motion.div key={node.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.25 }}>
                  <div className="eyebrow">{node.site}</div>
                  <h3 className="font-display mt-2 text-4xl font-bold uppercase leading-none">{node.label}</h3>
                  <div className="mono mt-1 text-[12px]" style={{ color: STATUS_HEX[node.status] }}>
                    {node.sub}
                  </div>
                  <div className="mt-3">
                    <StatusBadge status={node.status} label={node.statusNote} />
                  </div>
                  <ul className="mt-4 space-y-2.5 text-[14px] leading-relaxed text-[var(--ink-2)]">
                    {node.details.map((d) => (
                      <li key={d} className="flex gap-2.5">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full" style={{ background: STATUS_HEX[node.status] }} />
                        {d}
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => setSelected(null)} className="focus-ring mt-5 text-[13px] text-[var(--muted)] underline-offset-4 hover:underline">
                    ← Vue d&apos;ensemble
                  </button>
                </motion.div>
              ) : (
                <motion.div key="overview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="eyebrow">Vue d&apos;ensemble</div>
                  <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink-2)]">
                    Le nœud lit ses capteurs et émet une trame JSON en LoRa 868 MHz, en point à point, sans LoRaWAN ni opérateur. La passerelle la vérifie et la transmet au Raspberry Pi
                    par USB.
                  </p>
                  <ArchList selected={selected} onSelect={setSelected} compact />
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </div>

        {/* Security layers */}
        <div className="mt-20 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div data-reveal>
            <div className="eyebrow">Fiabilité et sécurité</div>
            <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3.4rem)] font-bold uppercase leading-[0.9]">Quatre protections, deux en place.</h3>
            <figure className="mt-6 rounded-2xl border border-[var(--line)] bg-black/40 p-5">
              <div className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">Moniteur série de la passerelle, CRC désactivé</div>
              <div className="mono mt-3 text-[clamp(1.1rem,2.2vw,1.6rem)]">
                <span className="text-[var(--risk-vigilance)]">Binjour)Nar-Guarl #71</span>
              </div>
              <div className="mono mt-1 text-[13px] text-[var(--muted)]">attendu : Bonjour Nar-Guard #71</div>
              <figcaption className="mt-4 text-[14px] leading-relaxed text-[var(--ink-2)]">
                Une trame abîmée en vol et acceptée comme correcte. Le CRC est désactivé par défaut dans la bibliothèque LoRa : <code className="mono text-[var(--signal)]">LoRa.enableCrc()</code>{" "}
                est maintenant activé des deux côtés.
              </figcaption>
            </figure>
          </div>
          <ol className="divide-y divide-[var(--line)] border-y border-[var(--line)]" data-reveal-stagger>
            {SECURITY.map((s, i) => (
              <li key={s.name} className="grid gap-2 py-5 sm:grid-cols-[56px_120px_1fr] sm:gap-5">
                <span className="mono text-[12px] text-[var(--muted)]">0{i + 1}</span>
                <span className={`font-display text-3xl font-bold uppercase leading-none ${s.status === "done" ? "text-[var(--signal)]" : "text-[var(--ink-2)]"}`}>{s.name}</span>
                <div>
                  <div className="text-[15px] text-[var(--ink)]">{s.against}</div>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--ink-2)]">{s.how}</p>
                  <div className="mt-2">
                    <StatusBadge status={s.status} label={s.note} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Legend() {
  return (
    <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-3 text-[11px] text-[var(--ink-2)]">
      <span className="glass flex items-center gap-2 rounded-full px-2.5 py-1">
        <span className="h-0.5 w-5 bg-[var(--signal)]" /> en place
      </span>
      <span className="glass flex items-center gap-2 rounded-full px-2.5 py-1">
        <span className="h-0 w-5 border-t border-dashed border-[#8d9893]" /> à développer
      </span>
      <span className="glass flex items-center gap-2 rounded-full px-2.5 py-1">
        <span className="h-0 w-5 border-t border-dashed border-[var(--sim)]" /> module à obtenir
      </span>
    </div>
  );
}

/** Accessible list of the blocks (also the no-WebGL fallback). */
function ArchList({ selected, onSelect, compact = false }: { selected: ArchId | null; onSelect: (id: ArchId | null) => void; compact?: boolean }) {
  return (
    <ul className={compact ? "mt-5 grid gap-1" : "grid h-full content-center gap-1 overflow-auto p-6 pt-16"}>
      {ARCH_NODES.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            onClick={() => onSelect(n.id)}
            aria-pressed={selected === n.id}
            className="focus-ring flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] transition hover:bg-white/5"
          >
            <span className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{
                  background: n.status === "done" || n.status === "partial" ? STATUS_HEX[n.status] : "transparent",
                  border: `1px dashed ${STATUS_HEX[n.status]}`,
                }}
              />
              {n.label}
            </span>
            <span className="mono text-[10.5px] text-[var(--muted)]">{n.statusNote}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
