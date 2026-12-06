"use client";

import { APPLICATIONS, HORIZONS, LIMITS } from "@/lib/content";
import { SectionHeading } from "@/components/ui/primitives";

const QA = [
  {
    q: "Pourquoi LoRa et pas le Wi-Fi ou le GSM ?",
    a: "Pas de réseau en forêt ; LoRa porte loin, consomme peu et n'a besoin d'aucun opérateur. Le débit est faible, mais une trame fait environ 140 octets.",
  },
  { q: "Quelle portée réelle ?", a: "Mesurée à 1–2 m pour l'instant (RSSI −28 à −50 dBm). Le test de portée est prêt ; aucune distance n'est annoncée sans mesure." },
  {
    q: "Le système peut-il donner de fausses alertes ?",
    a: "Oui. D'où la combinaison de plusieurs capteurs, la ligne de base glissante, l'exigence de 2 lectures de suite et le niveau CRITIQUE réservé à deux indicateurs simultanés.",
  },
  {
    q: "Pourquoi un Arduino et un Raspberry Pi ?",
    a: "L'Arduino lit les capteurs analogiques et consomme peu ; le Raspberry Pi n'a pas d'entrée analogique mais peut stocker, calculer et accéder à Internet.",
  },
  { q: "Où est l'IA ?", a: "Elle vient en appui des règles, après collecte de vraies mesures normales ; elle ne déclenche jamais seule une alerte." },
  { q: "Comment empêcher une fausse trame ?", a: "CRC contre les erreurs, seq contre le rejeu, signature HMAC (prévue) contre la falsification." },
  { q: "Quelle autonomie ?", a: "Non mesurée ; le MQ-2 consomme beaucoup. L'alimentation solaire est prévue en V2." },
];

export function Applications() {
  return (
    <section id="applications" data-opaque className="relative z-10 border-t border-[var(--line)] bg-[var(--bg)] px-5 py-28 sm:px-10">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          num="09"
          label="Applications"
          title={
            <>
              Où ça sert,
              <br />
              <span className="font-serif-accent normal-case text-[var(--ember)]">et ce qui reste à prouver.</span>
            </>
          }
          lead="Un système de veille : il signale une situation suspecte à vérifier, il ne remplace pas l'œil humain."
        />

        <ol className="mt-14 border-t border-[var(--line)]" data-reveal-stagger>
          {APPLICATIONS.map((a, i) => (
            <li key={a.title} className="group grid gap-3 border-b border-[var(--line)] py-8 md:grid-cols-[90px_1fr_1.3fr] md:gap-8">
              <span className="font-display text-5xl font-black leading-none text-[var(--line-2)] transition-colors group-hover:text-[var(--ember)]">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-bold uppercase leading-[0.95]">{a.title}</h3>
              <p className="text-[15.5px] leading-relaxed text-[var(--ink-2)]">{a.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-24 grid gap-14 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="eyebrow">Limites actuelles</div>
            <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-bold uppercase leading-[0.9]">Dit franchement.</h3>
            <ul className="mt-8 space-y-3">
              {LIMITS.map((l) => (
                <li key={l} className="flex gap-3 text-[14.5px] leading-relaxed text-[var(--ink-2)]">
                  <span className="mt-2.5 h-px w-4 shrink-0 bg-[var(--risk-vigilance)]" />
                  {l}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="eyebrow">Perspectives</div>
            <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-bold uppercase leading-[0.9]">La suite.</h3>
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              {HORIZONS.map((h, i) => (
                <div key={h.name} className={`rounded-2xl p-5 ${i === 0 ? "border border-[var(--line-2)]" : "border border-dashed border-[var(--line-2)]"}`}>
                  <div className="font-display text-2xl font-bold uppercase">{h.name}</div>
                  <div className="mono mt-1 text-[11px] text-[var(--muted)]">{h.when}</div>
                  <ul className="mt-4 space-y-2 text-[14px] text-[var(--ink-2)]">
                    {h.items.map((it) => (
                      <li key={it} className="flex gap-2.5">
                        <span className={i === 0 ? "text-[var(--signal)]" : "text-[var(--muted)]"}>›</span>
                        {it}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-24">
          <div className="eyebrow">Questions du jury</div>
          <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3.2rem)] font-bold uppercase leading-[0.9]">Réponses courtes.</h3>
          <div className="mt-8 border-t border-[var(--line)]">
            {QA.map((x) => (
              <details key={x.q} className="group border-b border-[var(--line)]">
                <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[16px] text-[var(--ink)] [&::-webkit-details-marker]:hidden">
                  {x.q}
                  <span className="mono text-[18px] text-[var(--muted)] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-3xl pb-6 text-[14.5px] leading-relaxed text-[var(--ink-2)]">{x.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
