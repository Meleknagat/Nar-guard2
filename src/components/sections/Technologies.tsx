"use client";

import { TECH_STRATA, TESTS } from "@/lib/content";
import { RealBadge, SectionHeading, StatusBadge } from "@/components/ui/primitives";

const DIFFICULTIES = [
  { what: "Conflit de broche pour le DHT11", cause: "D7, prévue par le guide d'origine, est reliée au signal DIO2 de la radio", fix: "DHT11 déplacé sur D5 ; aucun cavalier du shield modifié" },
  { what: "Détecteur de flamme non conforme", cause: "Le module livré était un capteur magnétique à effet Hall", fix: "Identifié par 3 tests (IR, flamme, aimant), écarté ; A1 réservée au vrai KY-026" },
  { what: "Trames abîmées acceptées", cause: "Le CRC est désactivé par défaut dans la bibliothèque LoRa", fix: "LoRa.enableCrc() activé sur le nœud et la passerelle" },
  { what: "Fausse température", cause: "La chaleur du MQ-2 réchauffe le DHT11 voisin", fix: "DHT11 à éloigner (10 cm ou plus) et à placer sous le MQ-2 dans le boîtier" },
  { what: "Fumée au repos très variable", cause: "Le MQ-2 dépend du lieu, du moment et de son préchauffage", fix: "Ligne de base glissante prévue dans la détection" },
  { what: "« Low voltage » sur le Raspberry Pi", cause: "Il alimentait l'Arduino et le MQ-2 (élément chauffant) par USB", fix: "Alimentation 5 V 2,5 A et alimentation séparée pour le nœud" },
  { what: "Port série introuvable", cause: "Puces USB différentes (/dev/ttyUSB0 et /dev/ttyACM0)", fix: "Port rendu paramétrable dans le programme Python" },
  { what: "Accents abîmés dans le code Python", cause: "Copier-coller Windows → Raspberry Pi via RealVNC", fix: "Scripts sans accents ; environnement Python dédié narguard" },
];

export function Technologies() {
  return (
    <section id="technologies" data-opaque className="relative z-10 border-t border-[var(--line)] bg-[var(--bg)] px-5 py-28 sm:px-10">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          num="08"
          label="Technologies"
          title={
            <>
              Du fer à souder
              <br />
              <span className="font-serif-accent normal-case text-[var(--ember)]">au serveur Python.</span>
            </>
          }
          lead="Quatre couches, de l'embarqué au serveur. Les deux premières tournent déjà ; la couche serveur suit le cahier des charges v1.0."
        />

        {/* Strata */}
        <div className="mt-14 border-t border-[var(--line)]">
          {TECH_STRATA.map((s, i) => (
            <div key={s.layer} data-reveal className="grid gap-4 border-b border-[var(--line)] py-7 md:grid-cols-[80px_260px_1fr]">
              <span className="mono text-[12px] text-[var(--muted)]">L{i + 1}</span>
              <div>
                <div className="font-display text-3xl font-bold uppercase leading-none">{s.layer}</div>
                <div className="mono mt-1.5 text-[11px] text-[var(--muted)]">{s.where}</div>
              </div>
              <ul className="flex flex-wrap gap-2">
                {s.items.map((it) => {
                  const solid = it.status === "done" || it.status === "partial";
                  return (
                    <li
                      key={it.name}
                      className={`rounded-xl px-3.5 py-2.5 ${solid ? "border border-[var(--line-2)] bg-white/[0.03]" : "border border-dashed border-[var(--line-2)]"}`}
                    >
                      <div className={`text-[14px] ${solid ? "text-[var(--ink)]" : "text-[var(--ink-2)]"}`}>{it.name}</div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="mono text-[10.5px] text-[var(--muted)]">{it.note}</span>
                        {!solid && <StatusBadge status={it.status} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Bench tests */}
        <div className="mt-24 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Banc d&apos;essai</div>
            <h3 className="font-display mt-3 text-[clamp(2rem,4vw,3.4rem)] font-bold uppercase leading-[0.9]">Ce qui a été mesuré.</h3>
          </div>
          <RealBadge>Résultats réels · dossier du 6 déc. 2026</RealBadge>
        </div>
        <div className="thin-scroll mt-6 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--muted)]">
                <th className="border-b border-[var(--line-2)] py-3 pr-4 font-normal">Essai</th>
                <th className="border-b border-[var(--line-2)] py-3 pr-4 font-normal">Résultat</th>
                <th className="border-b border-[var(--line-2)] py-3 font-normal">Enseignement</th>
              </tr>
            </thead>
            <tbody>
              {TESTS.map((t) => (
                <tr key={t.test} className="align-top transition hover:bg-white/[0.02]">
                  <td className="border-b border-[var(--line)] py-3.5 pr-4 text-[var(--ink)]">{t.test}</td>
                  <td className="mono border-b border-[var(--line)] py-3.5 pr-4 text-[12px] text-[var(--signal)]">{t.result}</td>
                  <td className="border-b border-[var(--line)] py-3.5 text-[var(--ink-2)]">{t.lesson}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Difficulties */}
        <div className="mt-24">
          <div className="eyebrow">Difficultés rencontrées</div>
          <h3 className="font-display mt-3 max-w-3xl text-[clamp(2rem,4vw,3.4rem)] font-bold uppercase leading-[0.9]">Un seul élément nouveau à la fois.</h3>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--ink-2)]">Chaque panne a été isolée en ne testant qu&apos;une nouveauté à la fois : on savait toujours d&apos;où elle venait.</p>
          <ol className="mt-10 grid gap-x-10 md:grid-cols-2" data-reveal-stagger>
            {DIFFICULTIES.map((d, i) => (
              <li key={d.what} className="grid grid-cols-[36px_1fr] gap-3 border-t border-[var(--line)] py-5">
                <span className="mono text-[12px] text-[var(--ember)]">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <div className="text-[15.5px] text-[var(--ink)]">{d.what}</div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">{d.cause}</p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
                    <span className="text-[var(--signal)]">→ </span>
                    {d.fix}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
