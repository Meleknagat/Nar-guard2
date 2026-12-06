"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useSim, levelColor } from "@/lib/sim/store";
import { RISK_ORDER, type HistoryPoint } from "@/lib/sim/engine";
import { useUI } from "@/lib/uiStore";
import { Btn, JsonFrame, SectionHeading, SimBanner, Toggle } from "@/components/ui/primitives";
import { useCoarsePointer, useLazyMount } from "@/components/ui/hooks";
import { CanvasLoading } from "./Hardware";

const LabCanvas = dynamic(() => import("@/components/three/LabCanvas"), {
  ssr: false,
  loading: () => <CanvasLoading label="Chargement du jumeau numérique…" />,
});

export function Simulation() {
  const section = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const { mounted, active } = useLazyMount(frame, "200px");
  const webgl = useUI((s) => s.webgl);
  const coarse = useCoarsePointer();
  const [touchActive, setTouchActive] = useState(false);
  const [wheel, setWheel] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const userPausedRef = useRef(false);
  const running = useSim((s) => s.running);

  useEffect(() => {
    userPausedRef.current = userPaused;
  }, [userPaused]);

  // Run only while the section is on screen (and not paused by the visitor)
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        useSim.getState().setRunning(e.isIntersecting && !userPausedRef.current);
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="simulation" ref={section} data-opaque className="relative z-10 bg-[var(--bg)] px-4 py-28 sm:px-8">
      <div className="mx-auto max-w-[1500px]">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <SectionHeading
            num="06"
            label="Simulation interactive"
            title={
              <>
                Pilotez le
                <br />
                <span className="font-serif-accent normal-case text-[var(--sim)]">jumeau numérique.</span>
              </>
            }
            lead="Provoquez les mêmes variations que la démonstration devant le jury — souffle, fumée d'allumette, main sur la photorésistance — puis abîmez, perdez ou falsifiez des trames radio et observez la réaction de chaque étage."
          />
          <div className="w-full max-w-md">
            <SimBanner>
              Valeurs générées par un modèle calé sur les relevés du dossier, <strong>pas des mesures réelles</strong>. La détection suit les règles du cahier des charges ; le serveur réel
              est encore à développer.
            </SimBanner>
          </div>
        </div>

        <div className="mt-10 grid gap-4 xl:grid-cols-[minmax(0,1fr)_440px]">
          {/* Twin canvas (sticky on large screens) */}
          <div className="min-w-0 xl:sticky xl:top-20 xl:self-start">
            <div
              ref={frame}
              className="relative h-[clamp(380px,62vh,760px)] overflow-hidden rounded-3xl border border-[rgba(201,168,255,0.35)] bg-[#060c0a]"
              onPointerDown={() => setWheel(true)}
              onPointerLeave={() => setWheel(false)}
            >
              {webgl === false ? (
                <div className="grid h-full place-items-center p-6 text-center text-[var(--ink-2)]">WebGL indisponible — les panneaux de simulation restent actifs.</div>
              ) : mounted ? (
                <LabCanvas mode="twin" interactive={!coarse || touchActive} wheelZoom={wheel} active={active} />
              ) : (
                <CanvasLoading label="Jumeau numérique en attente" />
              )}
              <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2">
                <span className="mono rounded bg-[var(--sim)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-black">SIMULATION</span>
                <span className="mono glass rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
                  {running ? (
                    <>
                      <span className="pulse-dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--sim)]" />
                      en cours
                    </>
                  ) : (
                    "en pause"
                  )}
                </span>
              </div>
              <LevelHud />
              {coarse && webgl !== false && (
                <button
                  type="button"
                  onClick={() => setTouchActive((v) => !v)}
                  className="focus-ring glass-strong absolute bottom-4 right-4 rounded-full px-4 py-2 text-[13px]"
                >
                  {touchActive ? "Terminer" : "Manipuler la 3D"}
                </button>
              )}
            </div>
            <Transport
              userPaused={userPaused}
              onPause={(p) => {
                setUserPaused(p);
                useSim.getState().setRunning(!p);
              }}
            />
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <SerialMonitor />
              <PiLog />
            </div>
          </div>

          {/* Panels */}
          <div className="min-w-0 space-y-4">
            <RiskPanel />
            <SensorPanel />
            <RadioPanel />
            <CenterPanel />
            <Charts />
            <TelegramPreview />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- pieces */

function Panel({ title, kicker, children, className = "" }: { title: string; kicker?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-4 sm:p-5 ${className}`}>
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl font-bold uppercase tracking-wide">{title}</h3>
        {kicker && <span className="mono text-right text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">{kicker}</span>}
      </header>
      {children}
    </section>
  );
}

function LevelHud() {
  const level = useSim((s) => s.detection.level);
  const change = useSim((s) => s.lastLevelChange);
  return (
    <div className="pointer-events-none absolute right-4 top-4 text-right">
      <div className="mono text-[9px] uppercase tracking-[0.16em] text-[var(--muted)]">Niveau de risque (simulé)</div>
      <AnimatePresence mode="wait">
        <motion.div
          key={level}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          className="font-display text-3xl font-bold uppercase leading-none sm:text-4xl"
          style={{ color: levelColor(level) }}
        >
          {level}
        </motion.div>
      </AnimatePresence>
      {change && <div className="mono mt-1 hidden max-w-[260px] text-[10px] leading-snug text-[var(--ink-2)] sm:block">{change.rule}</div>}
    </div>
  );
}

function Transport({ userPaused, onPause }: { userPaused: boolean; onPause: (p: boolean) => void }) {
  const speed = useSim((s) => s.controls.speed);
  const period = useSim((s) => s.controls.period);
  const set = useSim((s) => s.setControl);
  const next = useSim((s) => s.nextSendAt);
  const simTime = useSim((s) => s.simTime);
  const remaining = Math.max(0, next - simTime);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-2.5">
      <Btn variant={userPaused ? "solid" : "ghost"} onClick={() => onPause(!userPaused)} ariaPressed={userPaused}>
        {userPaused ? "▶ Reprendre" : "❚❚ Pause"}
      </Btn>
      <Btn onClick={() => useSim.getState().emitNow()}>Émettre maintenant</Btn>
      <Btn onClick={() => useSim.getState().reset()} title="Repart d'une trame BOOT">
        Réinitialiser
      </Btn>
      <div className="mx-1 hidden h-6 w-px bg-[var(--line)] sm:block" />
      <Seg label="Période" value={period} options={[5, 30]} format={(v) => `${v} s`} onChange={(v) => set("period", v as 5 | 30)} />
      <Seg label="Vitesse" value={speed} options={[1, 2, 5]} format={(v) => `×${v}`} onChange={(v) => set("speed", v as 1 | 2 | 5)} />
      <span className="mono ml-auto basis-full text-right text-[11px] tabular-nums text-[var(--muted)] sm:basis-auto">prochaine trame dans {remaining.toFixed(1)} s simulées</span>
    </div>
  );
}

function Seg({ label, value, options, onChange, format }: { label: string; value: number; options: number[]; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      <span className="mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">{label}</span>
      <div className="flex rounded-full border border-[var(--line-2)] p-0.5">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={`focus-ring mono rounded-full px-2.5 py-1 text-[11px] ${value === o ? "bg-[var(--ink)] text-black" : "text-[var(--ink-2)]"}`}
          >
            {format(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  hint?: string;
}) {
  const id = `s-${label.replace(/\W+/g, "-")}`;
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] text-[var(--ink)]">
          {label}
        </label>
        <span className="mono text-[12px] text-[var(--ink-2)]">
          {step < 1 ? value.toFixed(1) : value}
          {unit}
        </span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      {hint && <p className="-mt-0.5 text-[11px] leading-snug text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

function SensorPanel() {
  const c = useSim((s) => s.controls);
  const set = useSim((s) => s.setControl);
  const trigger = useSim((s) => s.trigger);
  const fx = useSim((s) => s.effects);
  const t = useSim((s) => s.simTime);
  const covered = fx.coverUntil !== null && t < fx.coverUntil;
  const torch = fx.torchUntil !== null && t < fx.torchUntil;
  return (
    <Panel title="Capteurs du nœud" kicker="DHT11 · MQ-2 · lumière">
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => trigger("breath")} className="!justify-start !rounded-xl">
          💨 Souffler sur le DHT11
        </Btn>
        <Btn onClick={() => trigger("match")} className="!justify-start !rounded-xl">
          🔥 Fumée d&apos;allumette
        </Btn>
        <Btn onClick={() => trigger("cover")} ariaPressed={covered} variant={covered ? "solid" : "ghost"} className="!justify-start !rounded-xl">
          ✋ Cacher la lumière
        </Btn>
        <Btn onClick={() => trigger("torch")} ariaPressed={torch} variant={torch ? "solid" : "ghost"} className="!justify-start !rounded-xl">
          🔦 Lampe torche
        </Btn>
      </div>
      <div className="mt-3 border-t border-[var(--line)] pt-2">
        <Slider label="Température ambiante" value={c.ambientT} min={0} max={50} step={0.1} unit=" °C" onChange={(v) => set("ambientT", v)} hint="DHT11 : 0–50 °C, ±2 °C" />
        <Slider label="Humidité ambiante" value={c.ambientH} min={20} max={95} unit=" %" onChange={(v) => set("ambientH", v)} hint="DHT11 : 20–90 %, ±5 % ; saturée à 95 % au souffle" />
        <Slider label="Fumée au repos (MQ-2)" value={c.smokeBase} min={15} max={140} onChange={(v) => set("smokeBase", v)} hint="Relevés au repos : 34, puis 19–47, puis 120–138 selon le lieu" />
        <Slider label="Fumée ajoutée" value={c.smokeAdd} min={0} max={300} onChange={(v) => set("smokeAdd", v)} />
        <Slider label="Lumière brute (A2)" value={c.light} min={0} max={1023} onChange={(v) => set("light", v)} hint="Bas = lumineux : torche 2–4, soir ~820–850" />
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn
            className="!py-1.5 !text-[12px]"
            onClick={() => {
              set("ambientT", 38);
              set("ambientH", 20);
            }}
          >
            Scénario chaud et sec
          </Btn>
          <Btn
            className="!py-1.5 !text-[12px]"
            onClick={() => {
              set("ambientT", 19.8);
              set("ambientH", 62);
              set("smokeAdd", 0);
              set("light", 29);
            }}
          >
            Valeurs de la trame réelle
          </Btn>
        </div>
      </div>
      <div className="mt-3 border-t border-[var(--line)] pt-2">
        <Toggle
          checked={c.ky026Preview}
          onChange={(v) => set("ky026Preview", v)}
          tone="sim"
          label="Préfigurer le KY-026 (hors V1)"
          hint="Le vrai détecteur de flamme n'est pas encore installé : en V1, flame = null. Activer pour voir la règle CRITIQUE."
        />
        <Btn variant="sim" disabled={!c.ky026Preview} onClick={() => trigger("flame")} className="mt-1 !py-1.5 !text-[12px]">
          Flamme devant le KY-026 (projection)
        </Btn>
      </div>
    </Panel>
  );
}

function RadioPanel() {
  const c = useSim((s) => s.controls);
  const set = useSim((s) => s.setControl);
  const inject = useSim((s) => s.inject);
  const pending = useSim((s) => s.pendingFault);
  return (
    <Panel title="Liaison radio" kicker="LoRa 868 MHz">
      <Toggle
        checked={c.crc}
        onChange={(v) => set("crc", v)}
        label={
          <>
            CRC actif <code className="mono text-[11px] text-[var(--muted)]">LoRa.enableCrc()</code>
          </>
        }
        hint={c.crc ? "Une trame abîmée est jetée par la passerelle." : "Désactivé : une trame abîmée peut passer — le cas « Binjour » du dossier."}
      />
      <Toggle checked={c.naturalFaults} onChange={(v) => set("naturalFaults", v)} label="Aléas radio occasionnels" hint="Petite probabilité de perte ou de trame abîmée à chaque envoi." />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Btn onClick={() => inject("loss")} variant={pending === "loss" ? "solid" : "ghost"} className="!rounded-xl !text-[12px]">
          Perdre la prochaine trame
        </Btn>
        <Btn onClick={() => inject("corrupt")} variant={pending === "corrupt" ? "solid" : "ghost"} className="!rounded-xl !text-[12px]">
          Abîmer la prochaine trame
        </Btn>
        <Btn onClick={() => inject("replay")} variant="danger" className="!rounded-xl !text-[12px]">
          Rejouer une ancienne trame
        </Btn>
        <Btn onClick={() => inject("forge")} variant="danger" className="!rounded-xl !text-[12px]">
          Injecter une trame falsifiée
        </Btn>
      </div>
      <p className="mt-3 text-[11.5px] leading-snug text-[var(--muted)]">
        <code className="mono">seq</code> révèle pertes et rejeux. La signature HMAC et l&apos;accusé de réception sont <strong className="text-[var(--ink-2)]">prévus</strong> : sans eux, une trame
        falsifiée est acceptée et une trame perdue n&apos;est pas renvoyée.
      </p>
    </Panel>
  );
}

function CenterPanel() {
  const c = useSim((s) => s.controls);
  const set = useSim((s) => s.setControl);
  const counters = useSim((s) => s.counters);
  const det = useSim((s) => s.detection);
  const items: [string, number, string?][] = [
    ["Envoyées", counters.sent],
    ["Reçues", counters.received],
    ["Rejetées (CRC)", counters.crcRejected, "var(--risk-critique)"],
    ["Pertes détectées", counters.lost, "var(--risk-alerte)"],
    ["Rejeux rejetés", counters.replays, "var(--risk-alerte)"],
    ["JSON illisibles", counters.invalid, "var(--risk-vigilance)"],
  ];
  return (
    <Panel title="Centre de surveillance" kicker="Raspberry Pi 3 B+">
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--line)]">
        {items.map(([k, v, col]) => (
          <div key={k} className="bg-[var(--bg-2)] p-2.5">
            <dt className="text-[10.5px] leading-tight text-[var(--muted)]">{k}</dt>
            <dd className="mono mt-1 text-[18px]" style={{ color: v > 0 && col ? col : "var(--ink)" }}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
        <div className="rounded-xl border border-[var(--line)] p-3">
          <div className="eyebrow !text-[9px]">Indice d&apos;Angström</div>
          <div className="mono mt-1 text-[20px]">{det.angstrom ?? "—"}</div>
          <div className="text-[10.5px] leading-snug text-[var(--muted)]">I = H/20 + (27 − T)/10 · plus bas = air plus favorable au feu · tendance, pas décision</div>
        </div>
        <div className="rounded-xl border border-dashed border-[var(--line-2)] p-3">
          <div className="eyebrow !text-[9px]">Isolation Forest</div>
          <div className="mono mt-1 text-[14px] text-[var(--ink-2)]">non évalué</div>
          <div className="text-[10.5px] leading-snug text-[var(--muted)]">Exige ≥ 200 mesures réelles normales ; ne déclenche jamais seul une ALERTE.</div>
        </div>
      </div>
      <div className="mt-3 border-t border-[var(--line)] pt-2">
        <Slider
          label="Seuil fumée : base +"
          value={c.smokeDelta}
          min={10}
          max={60}
          onChange={(v) => set("smokeDelta", v)}
          hint="Seuil de départ proposé : base + 20 sur 2 lectures de suite, à calibrer."
        />
        <Toggle
          checked={c.internet}
          onChange={(v) => set("internet", v)}
          tone="ember"
          label="Internet du centre"
          hint="Coupé : les notifications sont mises en file d'attente (exigence du cahier des charges)."
        />
      </div>
    </Panel>
  );
}

function RiskPanel() {
  const det = useSim((s) => s.detection);
  const level = det.level;
  const smoke = det.smoke;
  const base = det.baseline;
  const delta = useSim((s) => s.controls.smokeDelta);
  const reading = (label: string, v: React.ReactNode, sub?: React.ReactNode) => (
    <div className="rounded-xl border border-[var(--line)] p-2.5">
      <div className="text-[10.5px] text-[var(--muted)]">{label}</div>
      <div className="mono mt-0.5 text-[16px] text-[var(--ink)]">{v}</div>
      {sub && <div className="mono text-[10px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
  const smokeMax = Math.max(160, (base ?? 0) + delta * 3, smoke ?? 0);
  return (
    <Panel title="Niveau de risque" kicker="règles à seuils · simulé">
      <ol className="grid grid-cols-4 gap-1">
        {RISK_ORDER.map((l) => (
          <li
            key={l}
            className="mono rounded-lg border px-1 py-2 text-center text-[10px] font-semibold tracking-wider transition-all duration-300"
            style={{
              borderColor: l === level ? levelColor(l) : "var(--line)",
              background: l === level ? `color-mix(in srgb, ${levelColor(l)} 18%, transparent)` : "transparent",
              color: l === level ? levelColor(l) : "var(--muted)",
            }}
            aria-current={l === level ? "true" : undefined}
          >
            {l}
          </li>
        ))}
      </ol>
      <div className="mt-3 min-h-[40px] rounded-xl bg-black/30 p-2.5 text-[12px] leading-snug">
        {det.rules.length ? (
          det.rules.map((r) => (
            <div key={r} className="flex gap-2">
              <span style={{ color: levelColor(level) }}>▸</span>
              <span>{r}</span>
            </div>
          ))
        ) : (
          <span className="text-[var(--muted)]">{det.seq === null ? "En attente de la première trame…" : "Aucune règle franchie."}</span>
        )}
      </div>
      <div className="mt-3">
        <div className="flex items-baseline justify-between text-[11px]">
          <span className="text-[var(--muted)]">Fumée vs ligne de base glissante</span>
          <span className="mono text-[var(--ink-2)]">
            {smoke ?? "—"} / base {base !== null ? base.toFixed(0) : "—"} (+{delta})
          </span>
        </div>
        <div className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/5">
          <div
            className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
            style={{ width: `${((smoke ?? 0) / smokeMax) * 100}%`, background: det.smokeOver ? "var(--risk-alerte)" : "var(--signal)" }}
          />
          {base !== null && <div className="absolute inset-y-0 w-0.5 bg-[var(--ink)]" style={{ left: `${((base + delta) / smokeMax) * 100}%` }} title="seuil" />}
        </div>
        <div className="mono mt-1 text-[10px] text-[var(--muted)]">lectures au-dessus du seuil à la suite : {det.consecutive} / 2</div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {reading("Température", det.t !== null ? `${det.t} °C` : det.seq !== null ? "null" : "—")}
        {reading("Humidité", det.h !== null ? `${det.h} %` : det.seq !== null ? "null" : "—")}
        {reading("Lumière", det.light ?? "—", det.lightPct !== null ? `≈ ${det.lightPct} % · ${det.light !== null && det.light > 500 ? "sombre" : "clair"}` : undefined)}
        {reading("Flamme", det.flame === null ? "null" : det.flame, det.flame === null ? "KY-026 à obtenir" : "projection")}
        {reading("RSSI", det.rssi !== null ? `${det.rssi} dBm` : "—")}
        {reading("SNR", det.snr !== null ? `${det.snr} dB` : "—", det.seq !== null ? `seq ${det.seq}` : undefined)}
      </div>
    </Panel>
  );
}

function SerialMonitor() {
  const lines = useSim((s) => s.serial);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);
  return (
    <Panel title="Passerelle → USB" kicker="/dev/ttyACM0 · 9600 bauds">
      <div ref={ref} className="thin-scroll h-56 overflow-y-auto rounded-xl bg-black/50 p-3" role="log" aria-live="off" aria-label="Sortie série de la passerelle (simulée)">
        {lines.length === 0 && <div className="mono text-[11px] text-[var(--muted)]">En attente…</div>}
        {lines.map((l) => (
          <div
            key={l.id}
            className={`mono break-all text-[10.5px] leading-[1.6] ${l.kind === "debug" ? "text-[var(--muted)]" : l.corrupted ? "text-[var(--risk-vigilance)]" : "text-[var(--signal)]"}`}
          >
            {l.corrupted && <span className="mr-1 rounded bg-[var(--risk-vigilance)] px-1 text-[9px] font-bold text-black">ABÎMÉE</span>}
            {l.text}
          </div>
        ))}
      </div>
    </Panel>
  );
}

const PI_STYLE: Record<string, { c: string; t: string }> = {
  ok: { c: "var(--risk-normal)", t: "OK" },
  boot: { c: "var(--signal)", t: "BOOT" },
  loss: { c: "var(--risk-alerte)", t: "PERTE" },
  replay: { c: "var(--risk-critique)", t: "REJEU" },
  invalid: { c: "var(--risk-vigilance)", t: "JSON" },
  ignored: { c: "var(--muted)", t: "DEBUG" },
  suspect: { c: "var(--risk-critique)", t: "⚠" },
};

function PiLog() {
  const entries = useSim((s) => s.pi);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries]);
  return (
    <Panel title="Raspberry Pi" kicker="lecture · contrôle seq">
      <div ref={ref} className="thin-scroll h-56 space-y-1 overflow-y-auto rounded-xl bg-black/50 p-3" role="log" aria-live="polite" aria-label="Journal du Raspberry Pi (simulé)">
        {entries.length === 0 && <div className="mono text-[11px] text-[var(--muted)]">En attente…</div>}
        {entries.map((e) => (
          <div key={e.id} className="flex gap-2 text-[11px] leading-snug">
            <span className="mono shrink-0 text-[var(--muted)]">{e.time}</span>
            <span className="mono w-[46px] shrink-0 text-center text-[9.5px] font-bold" style={{ color: PI_STYLE[e.status].c }}>
              {PI_STYLE[e.status].t}
            </span>
            <span className="text-[var(--ink-2)]">
              {e.seq !== null && <span className="mono mr-1 text-[var(--ink)]">#{e.seq}</span>}
              {e.note}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Spark({
  data,
  pick,
  color,
  label,
  unit,
  extra,
}: {
  data: HistoryPoint[];
  pick: (h: HistoryPoint) => number | null;
  color: string;
  label: string;
  unit: string;
  extra?: (h: HistoryPoint) => number | null;
}) {
  const W = 200;
  const H = 46;
  const vals = data.map(pick);
  const ex = extra ? data.map(extra) : [];
  const all = [...vals, ...ex].filter((v): v is number => v !== null);
  const min = all.length ? Math.min(...all) : 0;
  const max = all.length ? Math.max(...all) : 1;
  const span = max - min || 1;
  const pts = (arr: (number | null)[]) =>
    arr
      .map((v, i) => (v === null ? null : `${(i / Math.max(1, data.length - 1)) * W},${H - 4 - ((v - min) / span) * (H - 8)}`))
      .filter(Boolean)
      .join(" ");
  const last = vals.filter((v) => v !== null).at(-1);
  return (
    <div className="rounded-xl border border-[var(--line)] p-2.5">
      <div className="flex items-baseline justify-between text-[10.5px]">
        <span className="text-[var(--muted)]">{label}</span>
        <span className="mono text-[var(--ink)]">
          {last ?? "—"}
          {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-[46px] w-full" preserveAspectRatio="none" aria-hidden>
        {extra && <polyline points={pts(ex)} fill="none" stroke="var(--ink-2)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        <polyline points={pts(vals)} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function Charts() {
  const h = useSim((s) => s.history);
  return (
    <Panel title="Courbes" kicker={`${h.length} trames reçues · simulées`}>
      <div className="grid grid-cols-2 gap-2">
        <Spark data={h} pick={(p) => p.t} color="var(--ember)" label="Température" unit=" °C" />
        <Spark data={h} pick={(p) => p.h} color="#7ad7ff" label="Humidité" unit=" %" />
        <Spark data={h} pick={(p) => p.smoke} extra={(p) => p.baseline} color="var(--risk-alerte)" label="Fumée (- - base)" unit="" />
        <Spark data={h} pick={(p) => p.light} color="var(--risk-vigilance)" label="Lumière brute" unit="" />
      </div>
    </Panel>
  );
}

function TelegramPreview() {
  const alerts = useSim((s) => s.alerts);
  const internet = useSim((s) => s.controls.internet);
  return (
    <Panel title="Alerte Telegram" kicker="aperçu · à développer">
      <div className="mx-auto max-w-[320px] rounded-[28px] border border-[var(--line-2)] bg-black/60 p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="mono text-[10px] text-[var(--muted)]">Bot Nar-Guard (aperçu simulé)</span>
          <span className={`h-2 w-2 rounded-full ${internet ? "bg-[var(--risk-normal)]" : "bg-[var(--risk-critique)]"}`} title={internet ? "Internet OK" : "Internet coupé"} />
        </div>
        <div className="thin-scroll max-h-64 space-y-2 overflow-y-auto">
          {alerts.length === 0 && (
            <p className="px-1 py-6 text-center text-[12px] text-[var(--muted)]">Aucune alerte. Provoquez de la fumée (2 lectures au-dessus du seuil) pour passer en ALERTE.</p>
          )}
          {alerts.map((a) => (
            <div key={a.id} className="rounded-2xl rounded-tl-sm border border-[var(--line)] bg-[var(--bg-3)] p-2.5">
              <pre className="mono whitespace-pre-wrap text-[10.5px] leading-[1.5]" style={{ color: a.level === "CRITIQUE" ? "#ffb3b8" : "var(--ink)" }}>
                {a.text}
              </pre>
              <div className="mono mt-1 flex justify-between text-[9.5px] text-[var(--muted)]">
                <span>{a.time}</span>
                <span style={{ color: a.status === "queued" ? "var(--risk-vigilance)" : "var(--risk-normal)" }}>{a.status === "queued" ? "en file d'attente" : "envoyée (simulé)"}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <details className="mt-3 text-[12px] text-[var(--ink-2)]">
        <summary className="cursor-pointer text-[var(--muted)]">Dernière trame reçue (JSON)</summary>
        <LastFrame />
      </details>
    </Panel>
  );
}

function LastFrame() {
  const lines = useSim((s) => s.serial);
  const last = [...lines].reverse().find((l) => l.kind === "data");
  if (!last) return <p className="mt-2 text-[var(--muted)]">—</p>;
  return (
    <div className="mt-2 rounded-lg bg-black/40 p-2.5">
      <JsonFrame json={last.text} className="!text-[10.5px]" />
    </div>
  );
}
