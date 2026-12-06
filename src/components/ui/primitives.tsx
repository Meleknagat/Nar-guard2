"use client";

import type { ReactNode } from "react";
import { STATUS_LABEL, type Status } from "@/lib/content";

const STATUS_STYLE: Record<Status, { dot: string; text: string; border: string; dashed?: boolean }> = {
  done: { dot: "var(--risk-normal)", text: "var(--ink)", border: "rgba(61,220,132,0.35)" },
  partial: { dot: "var(--risk-vigilance)", text: "var(--ink)", border: "rgba(242,193,78,0.35)" },
  todo: { dot: "transparent", text: "var(--ink-2)", border: "var(--line-2)", dashed: true },
  planned: { dot: "transparent", text: "var(--ink-2)", border: "var(--line-2)", dashed: true },
  blocked: { dot: "var(--sim)", text: "var(--sim)", border: "rgba(201,168,255,0.45)" },
};

export function StatusBadge({ status, label, className = "" }: { status: Status; label?: string; className?: string }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={`mono inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${className}`}
      style={{ borderColor: s.border, color: s.text, borderStyle: s.dashed ? "dashed" : "solid" }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: s.dot, border: s.dashed ? "1px solid var(--ink-2)" : undefined }}
        aria-hidden
      />
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}

export function SectionHeading({
  num,
  label,
  title,
  lead,
  align = "left",
  className = "",
}: {
  num: string;
  label: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <header className={`${align === "center" ? "mx-auto text-center" : ""} max-w-4xl ${className}`} data-reveal>
      <div className={`flex items-center gap-3 ${align === "center" ? "justify-center" : ""}`}>
        <span className="mono text-[11px] text-[var(--ember)]">{num}</span>
        <span className="h-px w-8 bg-[var(--line-2)]" aria-hidden />
        <span className="eyebrow">{label}</span>
      </div>
      <h2 className="font-display mt-5 text-[clamp(2.6rem,6.4vw,5.6rem)] font-bold uppercase leading-[0.88] text-balance">{title}</h2>
      {lead && <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-[var(--ink-2)] text-pretty">{lead}</p>}
    </header>
  );
}

export function SimBanner({ children, compact = false }: { children?: ReactNode; compact?: boolean }) {
  return (
    <div
      className={`sim-hatch flex items-start gap-3 rounded-xl border border-[rgba(201,168,255,0.45)] ${compact ? "px-3 py-2" : "px-4 py-3"}`}
      role="note"
    >
      <span className="mono mt-0.5 shrink-0 rounded bg-[var(--sim)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-black">SIMULATION</span>
      <p className={`${compact ? "text-[12px]" : "text-[13px]"} leading-snug text-[var(--ink)]`}>
        {children ?? "Valeurs générées par un modèle, pas des mesures réelles."}
      </p>
    </div>
  );
}

export function RealBadge({ children = "Mesure réelle" }: { children?: ReactNode }) {
  return (
    <span className="mono inline-flex items-center gap-1.5 rounded bg-[var(--signal)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-black">
      {children}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  tone = "signal",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  tone?: "signal" | "sim" | "ember";
}) {
  const color = tone === "sim" ? "var(--sim)" : tone === "ember" ? "var(--ember)" : "var(--signal)";
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 py-1.5">
      <span>
        <span className="block text-[13px] text-[var(--ink)]">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-snug text-[var(--muted)]">{hint}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span
          className="h-5 w-9 rounded-full border border-[var(--line-2)] transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--signal)]"
          style={{ background: checked ? color : "transparent" }}
        />
        <span
          className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full transition-transform"
          style={{ transform: checked ? "translateX(16px)" : "none", background: checked ? "#06100c" : "var(--ink-2)" }}
        />
      </span>
    </label>
  );
}

export function Btn({
  children,
  onClick,
  variant = "ghost",
  disabled,
  className = "",
  title,
  ariaPressed,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "ghost" | "solid" | "ember" | "danger" | "sim";
  disabled?: boolean;
  className?: string;
  title?: string;
  ariaPressed?: boolean;
}) {
  const styles: Record<string, string> = {
    ghost: "border-[var(--line-2)] text-[var(--ink)] hover:border-[var(--ink-2)] hover:bg-white/[0.04]",
    solid: "border-[var(--ink)] bg-[var(--ink)] text-black hover:bg-white",
    ember: "border-[var(--ember)] bg-[var(--ember)] text-black hover:brightness-110",
    danger: "border-[rgba(255,59,74,0.5)] text-[#ffb3b8] hover:bg-[rgba(255,59,74,0.12)]",
    sim: "border-[rgba(201,168,255,0.5)] text-[var(--sim)] hover:bg-[rgba(201,168,255,0.1)]",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={ariaPressed}
      className={`focus-ring inline-flex items-center justify-center gap-2 rounded-full border px-3.5 py-2 text-[13px] transition-all disabled:cursor-not-allowed disabled:opacity-35 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/** Syntax-highlighted JSON frame. `highlight` keys are emphasised, `dim` keys faded. */
export function JsonFrame({ json, highlight = [], dim = [], className = "" }: { json: string; highlight?: string[]; dim?: string[]; className?: string }) {
  let obj: Record<string, unknown> | null = null;
  try {
    obj = JSON.parse(json);
  } catch {
    obj = null;
  }
  if (!obj) return <code className={`mono break-all text-[12px] text-[var(--risk-vigilance)] ${className}`}>{json}</code>;
  const entries = Object.entries(obj);
  return (
    <code className={`mono block text-[12px] leading-[1.7] [overflow-wrap:anywhere] ${className}`}>
      <span className="text-[var(--muted)]">{"{"}</span>
      {entries.map(([k, v], i) => {
        const hi = highlight.includes(k);
        const dm = dim.includes(k);
        const val = v === null ? "null" : typeof v === "string" ? `"${v}"` : String(v);
        const vColor = v === null ? "var(--sim)" : typeof v === "string" ? "var(--ember-2)" : "var(--signal)";
        return (
          <span key={k} className="transition-opacity duration-500" style={{ opacity: dm ? 0.22 : 1 }}>
            <span className={hi ? "rounded bg-white/10 px-0.5" : ""}>
              <span className="text-[var(--ink-2)]">&quot;{k}&quot;</span>
              <span className="text-[var(--muted)]">:</span>
              <span style={{ color: vColor }}>{val}</span>
            </span>
            {i < entries.length - 1 && (
              <>
                <span className="text-[var(--muted)]">,</span>
                <wbr />
              </>
            )}
          </span>
        );
      })}
      <span className="text-[var(--muted)]">{"}"}</span>
    </code>
  );
}
