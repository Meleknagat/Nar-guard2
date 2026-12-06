"use client";

import { AnimatePresence, motion } from "motion/react";
import { FLOW_STEPS, FRAME_FIELDS, RISK_LEVELS, SAMPLE_FRAME } from "@/lib/content";
import { useUI } from "@/lib/uiStore";
import { JsonFrame, RealBadge, SectionHeading, StatusBadge } from "@/components/ui/primitives";

const SAMPLE = JSON.parse(SAMPLE_FRAME) as Record<string, unknown>;

export function Flow() {
  const step = useUI((s) => s.flowStep);
  const s = FLOW_STEPS[step - 1];

  // Frame as it exists at this step: node fields from step 2, radio fields from step 4
  const keys = FRAME_FIELDS.filter((f) => (step >= 4 ? true : f.by === "nœud")).map((f) => f.key);
  const partial: Record<string, unknown> = {};
  for (const k of keys) partial[k] = SAMPLE[k];
  const highlight = FRAME_FIELDS.filter((f) => f.step === step).map((f) => f.key);
  const dim = step === 1 ? FRAME_FIELDS.filter((f) => f.step === 2).map((f) => f.key) : [];

  return (
    <section id="fonctionnement" className="relative">
      <div className="px-5 pb-10 pt-32 sm:px-10">
        <div className="mx-auto max-w-7xl rounded-3xl bg-gradient-to-r from-[rgba(4,8,7,0.88)] via-[rgba(4,8,7,0.55)] to-transparent p-6 sm:p-10">
          <SectionHeading
            num="05"
            label="Fonctionnement"
            title={
              <>
                De la mesure
                <br />
                <span className="font-serif-accent normal-case text-[var(--signal)]">à l&apos;alerte, en 8 étapes.</span>
              </>
            }
            lead="Suivez une trame réelle — celle du 6 décembre 2026 — depuis les capteurs du nœud jusqu'au téléphone. Les cinq premières étapes fonctionnent déjà ; les trois dernières sont à développer."
          />
        </div>
      </div>

      <div className="relative">
        <div className="pointer-events-none sticky top-0 z-10 flex h-svh items-end px-3 pb-4 sm:px-10 md:items-center md:pb-0">
          <div className="mx-auto w-full max-w-7xl">
            <div className="glass-strong pointer-events-auto w-full max-w-[440px] rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <ol className="flex gap-1" aria-label="Progression">
                  {FLOW_STEPS.map((f) => (
                    <li key={f.n}>
                      <a
                        href={`#etape-${f.n}`}
                        aria-label={`Étape ${f.n} : ${f.title}`}
                        className="block h-1.5 rounded-full transition-all duration-500"
                        style={{
                          width: f.n === step ? 26 : 12,
                          background: f.n <= step ? (f.status === "done" ? "var(--signal)" : f.status === "partial" ? "var(--risk-vigilance)" : "var(--ink-2)") : "var(--line-2)",
                        }}
                      />
                    </li>
                  ))}
                </ol>
                <span className="mono text-[11px] text-[var(--muted)]">{String(step).padStart(2, "0")} / 08</span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                  <div className="mt-4 flex items-center gap-2">
                    <span className="eyebrow">{s.where}</span>
                  </div>
                  <h3 className="font-display mt-1.5 text-[2.5rem] font-bold uppercase leading-none">{s.title}</h3>
                  <div className="mt-2.5">
                    <StatusBadge status={s.status} label={s.statusNote ?? (s.status === "done" ? "Fait" : s.status === "partial" ? "En partie" : "À faire")} />
                  </div>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--ink-2)]">{s.text}</p>
                  <StepExtra step={step} />
                </motion.div>
              </AnimatePresence>

              {step <= 5 && (
                <div className="mt-4 rounded-lg bg-black/40 p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="mono text-[9px] uppercase tracking-[0.16em] text-[var(--muted)]">Trame en construction</span>
                    <RealBadge>Trame réelle</RealBadge>
                  </div>
                  <JsonFrame json={JSON.stringify(partial)} highlight={highlight} dim={dim} className="!text-[11px]" />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="-mt-[100svh]">
          {FLOW_STEPS.map((f) => (
            <div key={f.n} id={`etape-${f.n}`} data-step={f.n} data-shot={f.shot} className="h-[105vh]" aria-hidden />
          ))}
        </div>
      </div>
    </section>
  );
}

function StepExtra({ step }: { step: number }) {
  const box = "mt-4 grid gap-1.5 text-[12px]";
  const row = "mono flex items-center justify-between rounded-md border border-[var(--line)] px-2.5 py-1.5";
  switch (step) {
    case 1:
      return (
        <div className={`${box} grid-cols-2`}>
          <div className={row}>
            <span className="text-[var(--muted)]">D5 DHT11</span>
            <span>19,8 °C · 62 %</span>
          </div>
          <div className={row}>
            <span className="text-[var(--muted)]">A0 MQ-2</span>
            <span>132</span>
          </div>
          <div className={row}>
            <span className="text-[var(--muted)]">A2 lumière</span>
            <span>29</span>
          </div>
          <div className={`${row} !border-dashed`}>
            <span className="text-[var(--sim)]">A1 KY-026</span>
            <span className="text-[var(--sim)]">null</span>
          </div>
        </div>
      );
    case 3:
      return (
        <div className={box}>
          <div className={row}>
            <span className="text-[var(--muted)]">Bande</span>
            <span>868 MHz · point à point</span>
          </div>
          <div className={row}>
            <span className="text-[var(--muted)]">Intégrité</span>
            <span>CRC — LoRa.enableCrc()</span>
          </div>
          <p className="mt-1 text-[11.5px] leading-snug text-[var(--muted)]">En 868 MHz, ~1 % du temps d&apos;émission : 5 s pour les essais, 30 s ou plus en démonstration longue.</p>
        </div>
      );
    case 4:
      return (
        <div className={box}>
          <div className={row}>
            <span className="text-[var(--muted)]">CRC correct</span>
            <span className="text-[var(--signal)]">✓ gardée</span>
          </div>
          <div className={row}>
            <span className="text-[var(--muted)]">Commence par {"{"} · finit par {"}"}</span>
            <span className="text-[var(--signal)]">✓</span>
          </div>
          <div className={row}>
            <span className="text-[var(--muted)]">Ajouté</span>
            <span>rssi −29 dBm · snr 9,8 dB</span>
          </div>
        </div>
      );
    case 5:
      return (
        <div className={box}>
          <div className={row}>
            <span className="text-[var(--muted)]">Port</span>
            <span>/dev/ttyACM0 · 9600 bauds</span>
          </div>
          <p className="text-[11.5px] leading-snug text-[var(--muted)]">Port rendu paramétrable : les deux Arduino ont des puces USB différentes (/dev/ttyUSB0 et /dev/ttyACM0).</p>
        </div>
      );
    case 6:
      return (
        <div className={box}>
          <div className="mono flex flex-wrap items-center gap-1 text-[11px]">
            {[83, 84, 85, 86, 88, 89].map((n, i) => (
              <span key={n} className="flex items-center gap-1">
                {n === 88 && <span className="rounded border border-dashed border-[var(--risk-alerte)] px-1.5 py-0.5 text-[var(--risk-alerte)]">87 ?</span>}
                <span className="rounded border border-[var(--line-2)] px-1.5 py-0.5">{n}</span>
                {i < 5 && n !== 86 && <span className="text-[var(--muted)]">·</span>}
              </span>
            ))}
          </div>
          <p className="text-[11.5px] leading-snug text-[var(--muted)]">Essai réel, trames 80 à 89 : la 87 manque côté passerelle. Un trou = une perte ; un numéro plus ancien = un rejeu.</p>
        </div>
      );
    case 7:
      return (
        <ol className={box}>
          {RISK_LEVELS.map((l) => (
            <li key={l.id} className="flex items-start gap-2.5 rounded-md border border-[var(--line)] px-2.5 py-1.5">
              <span className="mono mt-0.5 w-[74px] shrink-0 text-[11px] font-semibold" style={{ color: l.color }}>
                {l.id}
              </span>
              <span className="text-[11.5px] leading-snug text-[var(--ink-2)]">{l.rule}</span>
            </li>
          ))}
        </ol>
      );
    case 8:
      return (
        <ul className={box}>
          <li className={`${row} !border-dashed`}>
            <span className="text-[var(--muted)]">Tableau de bord</span>
            <span>réseau local · mot de passe</span>
          </li>
          <li className={`${row} !border-dashed`}>
            <span className="text-[var(--muted)]">Telegram</span>
            <span>valeurs + lien position</span>
          </li>
          <li className={`${row} !border-dashed`}>
            <span className="text-[var(--muted)]">Internet coupé</span>
            <span>file d&apos;attente</span>
          </li>
        </ul>
      );
    default:
      return null;
  }
}
