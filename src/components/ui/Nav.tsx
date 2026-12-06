"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SECTIONS } from "@/lib/content";
import { useUI } from "@/lib/uiStore";

export function Nav() {
  const active = useUI((s) => s.active);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const activeIdx = SECTIONS.findIndex((s) => s.id === active);

  return (
    <>
      <a href="#materiel" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded focus:bg-[var(--ink)] focus:px-3 focus:py-2 focus:text-black">
        Aller au contenu interactif
      </a>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-4">
        <nav
          aria-label="Sections"
          className={`pointer-events-auto flex w-full max-w-6xl items-center justify-between gap-4 rounded-full px-3 py-2 transition-all duration-500 ${
            scrolled ? "glass-strong shadow-[0_10px_40px_-10px_rgba(0,0,0,0.6)]" : "glass"
          }`}
        >
          <a href="#intro" className="focus-ring flex items-center gap-2.5 rounded-full pl-1 pr-2">
            <Logo />
            <span className="font-display text-[19px] font-bold uppercase tracking-wide">Nar-Guard</span>
            <span className="mono hidden rounded-full border border-[var(--line-2)] px-1.5 text-[10px] text-[var(--muted)] sm:inline">V1</span>
          </a>
          <ol className="hidden items-center gap-0.5 lg:flex">
            {SECTIONS.slice(1, 9).map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className={`focus-ring rounded-full px-2.5 py-1.5 text-[12.5px] transition-colors ${
                    active === s.id ? "bg-white/10 text-[var(--ink)]" : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                  aria-current={active === s.id ? "true" : undefined}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-2">
            <a href="#simulation" className="focus-ring hidden rounded-full bg-[var(--ember)] px-3.5 py-1.5 text-[13px] font-medium text-black transition hover:brightness-110 sm:inline-block">
              Simuler
            </a>
            <button
              type="button"
              className="focus-ring grid h-9 w-9 place-items-center rounded-full border border-[var(--line-2)] lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              onClick={() => setOpen((v) => !v)}
            >
              <span className="relative block h-3 w-4">
                <span className={`absolute left-0 top-0 h-px w-4 bg-[var(--ink)] transition ${open ? "translate-y-1.5 rotate-45" : ""}`} />
                <span className={`absolute left-0 top-1.5 h-px w-4 bg-[var(--ink)] transition ${open ? "opacity-0" : ""}`} />
                <span className={`absolute left-0 top-3 h-px w-4 bg-[var(--ink)] transition ${open ? "-translate-y-1.5 -rotate-45" : ""}`} />
              </span>
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[55] bg-[rgba(4,8,7,0.94)] px-6 pt-24 backdrop-blur-xl lg:hidden"
          >
            <ol className="space-y-1">
              {SECTIONS.map((s, i) => (
                <motion.li key={s.id} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.03 * i }}>
                  <a href={`#${s.id}`} onClick={() => setOpen(false)} className="focus-ring flex items-baseline gap-4 border-b border-[var(--line)] py-3">
                    <span className="mono text-[11px] text-[var(--ember)]">{s.num}</span>
                    <span className="font-display text-3xl font-bold uppercase">{s.label}</span>
                  </a>
                </motion.li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>

      {/* vertical progress rail */}
      <div className="pointer-events-none fixed right-3 top-1/2 z-[50] hidden -translate-y-1/2 2xl:block" aria-hidden>
        <ol className="space-y-2.5">
          {SECTIONS.map((s, i) => (
            <li key={s.id} className="flex items-center justify-end gap-2">
              <span
                className="block h-px transition-all duration-300"
                style={{ width: i === activeIdx ? 22 : 10, background: i <= activeIdx ? "var(--ember)" : "var(--line-2)" }}
              />
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="15" fill="none" stroke="var(--line-2)" />
      <path d="M16 6 C 11 12, 10 15, 12 19 C 13 22, 19 22, 20 19 C 21.5 15.5, 19 13, 17 11 C 17.5 14, 16 15.5, 15 15.5 C 15 12, 16 9, 16 6 Z" fill="var(--ember)" />
      <path d="M7 24 Q 16 18 25 24" fill="none" stroke="var(--signal)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M10 27 Q 16 23 22 27" fill="none" stroke="var(--signal)" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
