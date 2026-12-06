"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { KEY_FIGURES, SAMPLE_FRAME } from "@/lib/content";
import { JsonFrame, RealBadge, SectionHeading, StatusBadge } from "@/components/ui/primitives";

/* ================================================================ 01 */

export function Hero() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
        tl.from("[data-hero-letter]", { yPercent: 110, duration: 1.4, stagger: 0.05, delay: 0.25 })
          .from("[data-hero-fade]", { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, "-=0.9")
          .from("[data-hero-card]", { x: 40, opacity: 0, duration: 1.2 }, "-=0.9");
        // Title drifts and fades as the camera starts pulling back
        gsap.to("[data-hero-title]", {
          yPercent: -30,
          opacity: 0.0,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom 30%", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section id="intro" ref={root} data-shot="hero" className="relative min-h-[112svh] px-5 pb-16 pt-28 sm:px-10">
      <div className="mx-auto flex min-h-[calc(100svh-8rem)] max-w-7xl flex-col justify-end">
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div data-hero-title>
            <p data-hero-fade className="eyebrow mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[var(--ember)]">01</span>
              <span>Projet académique IoT · prototype V1 · équipe de 3</span>
            </p>
            <h1 className="font-display text-[clamp(4.2rem,15vw,12.5rem)] font-black uppercase leading-[0.8] tracking-[-0.02em]">
              <span className="sr-only">Nar-Guard</span>
              <span aria-hidden className="flex overflow-hidden pb-[0.04em]">
                {"NAR-GUARD".split("").map((ch, i) => (
                  <span key={i} data-hero-letter className="inline-block" style={{ color: ch === "-" ? "var(--ember)" : undefined }}>
                    {ch}
                  </span>
                ))}
              </span>
            </h1>
            <p data-hero-fade className="mt-6 max-w-xl text-[clamp(1.15rem,2.1vw,1.55rem)] leading-snug text-[var(--ink)] text-balance">
              Détecter tôt les départs de feu en forêt, <span className="font-serif-accent text-[var(--ember-2)]">là où il n&apos;y a ni GSM ni Wi-Fi.</span>
            </p>
            <p data-hero-fade className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--ink-2)]">
              Un boîtier mesure température, humidité, fumée et lumière, puis transmet par radio LoRa 868 MHz vers un centre de surveillance. Là, un Raspberry Pi vérifie chaque trame et
              estime un <em className="not-italic text-[var(--ink)]">niveau de risque</em>.
            </p>
            <div data-hero-fade className="mt-8 flex flex-wrap gap-3">
              <a href="#materiel" className="focus-ring rounded-full bg-[var(--ink)] px-5 py-2.5 text-[14px] font-medium text-black transition hover:bg-white">
                Explorer le matériel en 3D
              </a>
              <a href="#simulation" className="focus-ring rounded-full border border-[var(--line-2)] px-5 py-2.5 text-[14px] text-[var(--ink)] transition hover:border-[var(--ink-2)]">
                Lancer la simulation
              </a>
            </div>
          </div>

          <div data-hero-card className="glass-strong rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <RealBadge>Trame réelle</RealBadge>
              <span className="mono text-[10px] text-[var(--muted)]">reçue par le Raspberry Pi · 6 déc. 2026</span>
            </div>
            <TypedFrame />
            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-[var(--line)] p-2.5">
                <div className="eyebrow !text-[9px]">Chaîne mesurée</div>
                <div className="mt-1 text-[var(--ink)]">capteurs → nœud → LoRa → passerelle → Raspberry Pi</div>
                <StatusBadge status="done" label="Fonctionne" className="mt-2" />
              </div>
              <div className="rounded-lg border border-dashed border-[var(--line-2)] p-2.5">
                <div className="eyebrow !text-[9px]">Prochaine étape</div>
                <div className="mt-1 text-[var(--ink)]">base, détection, tableau de bord, alertes Telegram</div>
                <StatusBadge status="todo" className="mt-2" />
              </div>
            </div>
          </div>
        </div>

        <dl data-hero-fade className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--line)] md:grid-cols-4">
          {KEY_FIGURES.map((k) => (
            <div key={k.label} className="bg-[rgba(5,9,7,0.72)] p-4 backdrop-blur-md">
              <dt className="eyebrow !text-[10px]">{k.label}</dt>
              <dd className="font-display mt-1 text-[clamp(1.6rem,3vw,2.3rem)] font-bold leading-none">{k.value}</dd>
              <dd className="mt-1 text-[12px] text-[var(--muted)]">{k.note}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex items-center gap-3 text-[var(--muted)]" aria-hidden>
          <span className="block h-8 w-px animate-pulse bg-gradient-to-b from-[var(--ink-2)] to-transparent" />
          <span className="mono text-[10px] uppercase tracking-[0.2em]">Défiler pour entrer dans la forêt</span>
        </div>
      </div>
    </section>
  );
}

function TypedFrame() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(SAMPLE_FRAME.length);
      return;
    }
    let i = 0;
    const id = window.setInterval(() => {
      i += 3;
      setN(Math.min(SAMPLE_FRAME.length, i));
      if (i >= SAMPLE_FRAME.length) window.clearInterval(id);
    }, 28);
    return () => window.clearInterval(id);
  }, []);
  const done = n >= SAMPLE_FRAME.length;
  return (
    <div className="mt-4 min-h-[118px] rounded-lg bg-black/40 p-3" aria-label={`Trame JSON : ${SAMPLE_FRAME}`}>
      {done ? (
        <JsonFrame json={SAMPLE_FRAME} highlight={["seq", "rssi", "snr"]} />
      ) : (
        <code className="mono block break-all text-[12px] leading-[1.7] text-[var(--ink-2)]">
          {SAMPLE_FRAME.slice(0, n)}
          <span className="pulse-dot text-[var(--signal)]">▍</span>
        </code>
      )}
    </div>
  );
}

/* ================================================================ 02 */

export function Problem() {
  return (
    <section id="probleme" data-shot="problem" className="relative min-h-[150vh] px-5 py-32 sm:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-3xl rounded-3xl bg-gradient-to-r from-[rgba(4,8,7,0.85)] via-[rgba(4,8,7,0.55)] to-transparent p-6 sm:p-10">
          <SectionHeading
            num="02"
            label="Le problème"
            title={
              <>
                Un départ de feu
                <br />
                se voit <span className="font-serif-accent normal-case text-[var(--ember)]">trop tard.</span>
              </>
            }
            lead="Les départs de feu en forêt sont souvent repérés quand la fumée est déjà visible de loin. Et dans beaucoup de massifs, la couverture GSM et Wi-Fi est absente : un capteur isolé ne peut pas prévenir directement par Internet."
          />
        </div>
        <div className="mt-[38vh] grid gap-4 md:ml-auto md:max-w-3xl md:grid-cols-2" data-reveal-stagger>
          <article className="glass-strong rounded-2xl p-6">
            <div className="eyebrow !text-[var(--ember)]">Le besoin</div>
            <p className="mt-3 text-[16px] leading-relaxed">
              Détecter tôt les signes d&apos;un départ de feu — <strong className="font-medium">chaleur, air sec, fumée, flamme</strong> — et prévenir sans attendre qu&apos;un humain le voie.
            </p>
          </article>
          <article className="glass-strong rounded-2xl p-6">
            <div className="eyebrow !text-[var(--signal)]">La contrainte</div>
            <p className="mt-3 text-[16px] leading-relaxed">
              Fonctionner <strong className="font-medium">sans réseau opérateur</strong> dans la forêt, avec un matériel simple et peu coûteux.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ================================================================ 03 */

const CHAIN = [
  { k: "Capteurs", d: "DHT11 · MQ-2 · lumière", s: "done" as const },
  { k: "Nœud", d: "Arduino Uno + trame JSON", s: "done" as const },
  { k: "LoRa 868 MHz", d: "point à point · CRC", s: "done" as const },
  { k: "Passerelle", d: "Arduino Uno · rssi/snr", s: "done" as const },
  { k: "Raspberry Pi", d: "lecture · contrôle seq", s: "done" as const },
  { k: "Alerte", d: "règles · tableau de bord · Telegram", s: "todo" as const },
];

export function Solution() {
  return (
    <section id="solution" data-shot="solution" className="relative min-h-[170vh] px-5 py-32 sm:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-3xl rounded-3xl bg-gradient-to-r from-[rgba(4,8,7,0.85)] via-[rgba(4,8,7,0.5)] to-transparent p-6 sm:p-10">
          <SectionHeading
            num="03"
            label="La solution"
            title={
              <>
                Deux sites.
                <br />
                <span className="font-serif-accent normal-case text-[var(--signal)]">Une seule liaison : la radio.</span>
              </>
            }
            lead="Des boîtiers de mesure reliés par radio LoRa à un centre de surveillance qui, lui, dispose d'Internet pour envoyer les alertes. Le nœud et la passerelle ne communiquent que par radio."
          />
        </div>

        <ol className="mt-[30vh] grid gap-px overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--line)] sm:grid-cols-3 lg:grid-cols-6" data-reveal-stagger aria-label="Chaîne Nar-Guard">
          {CHAIN.map((c, i) => (
            <li key={c.k} className="relative bg-[rgba(5,9,7,0.82)] p-4 backdrop-blur-md">
              <div className="mono text-[10px] text-[var(--muted)]">{String(i + 1).padStart(2, "0")}</div>
              <div className="font-display mt-2 text-2xl font-bold uppercase leading-none">{c.k}</div>
              <div className="mt-1.5 text-[12px] text-[var(--ink-2)]">{c.d}</div>
              <StatusBadge status={c.s} className="mt-3" />
            </li>
          ))}
        </ol>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <aside className="glass-strong rounded-2xl border-l-2 !border-l-[var(--ember)] p-6" data-reveal>
            <div className="eyebrow !text-[var(--ember)]">Principe d&apos;honnêteté technique</div>
            <p className="mt-3 text-[17px] leading-relaxed">
              Aucun des capteurs utilisés ne détecte un incendie avec certitude. Nar-Guard combine plusieurs indicateurs pour estimer un{" "}
              <strong className="font-medium">niveau de risque</strong> et signaler une <strong className="font-medium">situation suspecte</strong> — jamais une détection certaine.
            </p>
          </aside>
          <aside className="glass-strong rounded-2xl p-6" data-reveal>
            <div className="eyebrow !text-[var(--signal)]">Pourquoi LoRa ?</div>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--ink-2)]">
              Pas de réseau en forêt ; LoRa porte loin, consomme peu et n&apos;a besoin d&apos;aucun opérateur. Le débit est faible, mais une trame fait environ 140 octets.
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--muted)]">
              Portée mesurée à 1–2 m pour l&apos;instant (RSSI −28 à −50 dBm). Aucune distance n&apos;est annoncée sans test de portée.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

/* ================================================================ 10 */

export function Finale() {
  return (
    <section id="final" data-shot="final" className="relative flex min-h-[120vh] items-end px-5 pb-10 pt-40 sm:px-10">
      <div className="mx-auto w-full max-w-7xl">
        <div className="max-w-4xl" data-reveal>
          <div className="flex items-center gap-3">
            <span className="mono text-[11px] text-[var(--ember)]">10</span>
            <span className="h-px w-8 bg-[var(--line-2)]" aria-hidden />
            <span className="eyebrow">Final</span>
          </div>
          <h2 className="font-display mt-5 text-[clamp(3rem,9vw,8rem)] font-black uppercase leading-[0.84]">
            Mesurer.
            <br />
            <span className="text-[var(--signal)]">Transmettre.</span>
            <br />
            <span className="text-[var(--ember)]">Alerter.</span>
          </h2>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-[var(--ink-2)]">
            Les deux premiers verbes sont prouvés sur table, mesures à l&apos;appui. Le troisième est la prochaine étape : base SQLite, règles de détection, tableau de bord et alerte
            Telegram, puis le test de portée.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#simulation" className="focus-ring rounded-full bg-[var(--ember)] px-5 py-2.5 text-[14px] font-medium text-black transition hover:brightness-110">
              Rejouer la simulation
            </a>
            <a href="#materiel" className="focus-ring rounded-full border border-[var(--line-2)] px-5 py-2.5 text-[14px] transition hover:border-[var(--ink-2)]">
              Revoir le matériel
            </a>
            <a href="#intro" className="focus-ring rounded-full border border-[var(--line-2)] px-5 py-2.5 text-[14px] transition hover:border-[var(--ink-2)]">
              Retour en haut
            </a>
          </div>
        </div>

        <footer className="mt-24 grid gap-6 border-t border-[var(--line)] pt-6 text-[12px] text-[var(--muted)] md:grid-cols-3">
          <p>
            <span className="text-[var(--ink-2)]">Nar-Guard V1</span> — projet académique IoT réalisé en équipe de 3 avec le matériel fourni par l&apos;enseignante (Arduino, shields
            LoRa/GPS, Raspberry Pi, capteurs). Contenu tiré du dossier de présentation du 6 décembre 2026.
          </p>
          <p>
            Matériel modélisé en 3D de façon procédurale, aux dimensions réelles des cartes. Arbres, fougères et rochers : modèles CC0 1.0 de 3dassets.dev.
          </p>
          <p>
            Les zones marquées <span className="mono rounded bg-[var(--sim)] px-1 text-[10px] font-bold text-black">SIMULATION</span> affichent des valeurs générées ; les zones{" "}
            <span className="mono rounded bg-[var(--signal)] px-1 text-[10px] font-bold text-black">MESURE RÉELLE</span> reprennent des relevés du dossier ; les éléments en pointillés sont à développer.
          </p>
        </footer>
      </div>
    </section>
  );
}
