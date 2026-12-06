/*
 * Nar-Guard V1 — simulation engine (clearly a SIMULATION, never real measurements).
 *
 * Models the documented chain:
 *   sensors (DHT11 / MQ-2 / photoresistor [/ KY-026 preview]) → node JSON frame (seq) →
 *   LoRa 868 MHz with optional CRC → gateway ({…} check, adds rssi/snr, USB line) →
 *   Raspberry Pi (lire_trames.py: ignore non-JSON lines, decode, seq check) →
 *   planned server logic (rolling smoke baseline, threshold rules, Angström index, Telegram queue).
 *
 * Every number used as a default or range comes from the project dossier (6 Dec 2026).
 */

export type RiskLevel = "NORMAL" | "VIGILANCE" | "ALERTE" | "CRITIQUE";
export const RISK_ORDER: RiskLevel[] = ["NORMAL", "VIGILANCE", "ALERTE", "CRITIQUE"];

export interface SimControls {
  ambientT: number; // °C — DHT11 range 0–50
  ambientH: number; // % — DHT11 range 20–90 (saturates at 95 in tests)
  smokeBase: number; // MQ-2 resting value in this place (dossier: 34, 19–47, 120–138)
  smokeAdd: number; // extra smoke on top of resting value (slider)
  light: number; // raw 0–1023, low = bright (torch 2–4, evening ~820–850)
  crc: boolean; // LoRa.enableCrc() on both sides
  ky026Preview: boolean; // OFF in V1: flame = null. ON = explicit projection, not V1
  internet: boolean; // monitoring centre Internet link (Telegram queue when down)
  period: 5 | 30; // s — 5 s for tests, 30 s+ for long demos (1 % duty cycle)
  speed: 1 | 2 | 5; // simulation time multiplier
  smokeDelta: number; // proposed start threshold: baseline + 20 (to calibrate)
  naturalFaults: boolean; // occasional loss / corruption on the radio link
}

export const DEFAULT_CONTROLS: SimControls = {
  ambientT: 19.8,
  ambientH: 62,
  smokeBase: 34,
  smokeAdd: 0,
  light: 29,
  crc: true,
  ky026Preview: false,
  internet: true,
  period: 5,
  speed: 2,
  smokeDelta: 20,
  naturalFaults: true,
};

export interface Effects {
  breathAt: number | null; // sim seconds
  matchAt: number | null;
  coverUntil: number | null;
  torchUntil: number | null;
  flameUntil: number | null;
}

export const NO_EFFECTS: Effects = {
  breathAt: null,
  matchAt: null,
  coverUntil: null,
  torchUntil: null,
  flameUntil: null,
};

export interface Physical {
  t: number;
  h: number;
  smoke: number;
  light: number;
  flame: number | null;
  breath: number; // 0..1 visual intensity
  match: number; // 0..1
  covered: boolean;
  torch: boolean;
}

export interface NodeFrame {
  type: "BOOT" | "DATA";
  node: string;
  seq: number;
  t?: number | null;
  h?: number | null;
  smoke?: number;
  flame?: number | null;
  light?: number;
  lat?: null;
  lon?: null;
  fix?: number;
  alarm?: number;
}

export type PacketFate = "ok" | "lost" | "crc-reject" | "corrupt-pass" | "forged" | "replay";

export interface InFlight {
  id: number;
  start: number; // performance.now()
  duration: number; // ms
  fate: PacketFate;
  origin: "node" | "attacker";
}

export interface SerialLine {
  id: number;
  text: string;
  kind: "data" | "debug";
  corrupted?: boolean;
}

export type PiStatus = "ok" | "loss" | "replay" | "invalid" | "ignored" | "boot" | "suspect";

export interface PiEntry {
  id: number;
  seq: number | null;
  status: PiStatus;
  note: string;
  time: string;
}

export interface Detection {
  level: RiskLevel;
  rules: string[];
  baseline: number | null;
  smokeOver: boolean;
  consecutive: number;
  angstrom: number | null;
  lightPct: number | null;
  t: number | null;
  h: number | null;
  smoke: number | null;
  flame: number | null;
  light: number | null;
  rssi: number | null;
  snr: number | null;
  seq: number | null;
}

export interface AlertMsg {
  id: number;
  level: RiskLevel;
  rule: string;
  text: string;
  status: "sent" | "queued";
  time: string;
}

export interface HistoryPoint {
  seq: number;
  t: number | null;
  h: number | null;
  smoke: number;
  light: number;
  baseline: number | null;
  level: RiskLevel;
}

export interface Counters {
  sent: number;
  received: number;
  crcRejected: number;
  lost: number;
  replays: number;
  invalid: number;
  stored: number;
}

export const ZERO_COUNTERS: Counters = {
  sent: 0,
  received: 0,
  crcRejected: 0,
  lost: 0,
  replays: 0,
  invalid: 0,
  stored: 0,
};

/* ---------------------------------------------------------------- helpers */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round1 = (v: number) => Math.round(v * 10) / 10;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const randInt = (a: number, b: number) => Math.floor(rand(a, b + 1));

/** Rise quickly then decay exponentially. tRise and tau in seconds. */
function pulse(since: number | null, now: number, tRise: number, tau: number): number {
  if (since === null) return 0;
  const dt = now - since;
  if (dt < 0) return 0;
  if (dt < tRise) return dt / tRise;
  return Math.exp(-(dt - tRise) / tau);
}

/* --------------------------------------------------------- physical model */

/** The physical world the sensors are exposed to (continuous, before sampling). */
export function physicalAt(c: SimControls, e: Effects, now: number): Physical {
  // Breath on the DHT11 (3 s): dossier 16.6 → 25.8 °C then back; H saturated at 95 %, slow return.
  const bT = pulse(e.breathAt, now, 3, 14);
  const bH = pulse(e.breathAt, now, 3, 45);
  const t = c.ambientT + bT * 9.2;
  const h = c.ambientH + bH * (95 - c.ambientH);

  // Extinguished match at 5 cm: 32–37 at rest → peak 72 (×2).
  const m = pulse(e.matchAt, now, 3, 16);
  const rest = c.smokeBase + c.smokeAdd;
  const smoke = rest + m * c.smokeBase * 1.05;

  const covered = e.coverUntil !== null && now < e.coverUntil;
  const torch = !covered && e.torchUntil !== null && now < e.torchUntil;
  const light = covered ? 835 : torch ? 3 : c.light;

  let flame: number | null = null;
  if (c.ky026Preview) flame = e.flameUntil !== null && now < e.flameUntil ? 1 : 0;

  return {
    t,
    h,
    smoke,
    light,
    flame,
    breath: Math.max(bT, 0),
    match: m,
    covered,
    torch,
  };
}

/** Sample the sensors the way the node does (resolution, noise, ranges, rare DHT11 failures). */
export function readSensors(p: Physical): {
  t: number | null;
  h: number | null;
  smoke: number;
  light: number;
  flame: number | null;
} {
  const dhtFail = Math.random() < 0.02; // "null si lecture ratée"
  const t = dhtFail ? null : round1(clamp(p.t + rand(-0.15, 0.15), 0, 50));
  const h = dhtFail ? null : Math.round(clamp(p.h + rand(-0.6, 0.6), 20, 95));
  const smoke = Math.round(clamp(p.smoke + randInt(-3, 3), 0, 1023)); // noise ±3
  const light = Math.round(clamp(p.light + randInt(-2, 2) * (p.light > 100 ? 4 : 1), 0, 1023));
  return { t, h, smoke, light, flame: p.flame };
}

export function buildFrame(seq: number, r: ReturnType<typeof readSensors>, boot = false): NodeFrame {
  if (boot) return { type: "BOOT", node: "NG-01", seq };
  return {
    type: "DATA",
    node: "NG-01",
    seq,
    t: r.t,
    h: r.h,
    smoke: r.smoke,
    flame: r.flame,
    light: r.light,
    lat: null,
    lon: null,
    fix: 0,
    alarm: 0,
  };
}

export function frameToString(f: NodeFrame): string {
  return JSON.stringify(f);
}

/** Radio measurements within the range actually measured at 1–2 m. */
export function radioQuality(degraded: boolean): { rssi: number; snr: number } {
  const rssi = randInt(-50, -28);
  const snr = degraded ? round1(rand(5.5, 6.5)) : round1(rand(7.5, 10.5));
  return { rssi, snr };
}

/** Flip one or two characters inside the payload (never the outer braces), like "Binjour)Nar-Guarl". */
export function corrupt(payload: string): string {
  const chars = payload.split("");
  const flips = Math.random() < 0.5 ? 1 : 2;
  for (let i = 0; i < flips; i++) {
    // Prefer digits (silent wrong value) 60 % of the time, else any inner char.
    const digitIdx: number[] = [];
    chars.forEach((ch, idx) => {
      if (idx > 0 && idx < chars.length - 1 && /[0-9]/.test(ch)) digitIdx.push(idx);
    });
    let idx: number;
    if (digitIdx.length && Math.random() < 0.6) idx = digitIdx[randInt(0, digitIdx.length - 1)];
    else idx = randInt(1, chars.length - 2);
    const code = chars[idx].charCodeAt(0);
    chars[idx] = String.fromCharCode(code ^ (1 << randInt(0, 3)));
  }
  return chars.join("");
}

/* -------------------------------------------------------------- detection */

export interface DetectorState {
  window: number[]; // recent non-elevated smoke readings
  consecutive: number;
}

export const EMPTY_DETECTOR: DetectorState = { window: [], consecutive: 0 };

export function detect(
  ds: DetectorState,
  f: { t: number | null; h: number | null; smoke: number; flame: number | null },
  smokeDelta: number,
): { next: DetectorState; level: RiskLevel; rules: string[]; baseline: number | null; smokeOver: boolean } {
  const baseline = ds.window.length ? ds.window.reduce((a, b) => a + b, 0) / ds.window.length : null;
  const smokeOver = baseline !== null && f.smoke > baseline + smokeDelta;
  const consecutive = smokeOver ? ds.consecutive + 1 : 0;
  const smokeIndicator = consecutive >= 2;
  const flameIndicator = f.flame === 1;
  const hotDry = f.t !== null && f.h !== null && f.t > 35 && f.h < 25;

  const rules: string[] = [];
  if (smokeIndicator)
    rules.push(`Fumée ${f.smoke} > base ${baseline!.toFixed(0)} + ${smokeDelta} sur ${consecutive} lectures de suite`);
  if (flameIndicator) rules.push("Flamme détectée (KY-026 — projection hors V1)");
  if (hotDry) rules.push(`Chaud et sec : T ${f.t} °C > 35 et H ${f.h} % < 25`);

  const direct = (smokeIndicator ? 1 : 0) + (flameIndicator ? 1 : 0);
  const level: RiskLevel = direct >= 2 ? "CRITIQUE" : direct === 1 ? "ALERTE" : hotDry ? "VIGILANCE" : "NORMAL";

  // Rolling baseline only learns from non-elevated readings (keeps last 12).
  const window = smokeOver ? ds.window : [...ds.window, f.smoke].slice(-12);
  return { next: { window, consecutive }, level, rules, baseline, smokeOver };
}

export function angstrom(t: number | null, h: number | null): number | null {
  if (t === null || h === null) return null;
  return Math.round((h / 20 + (27 - t) / 10) * 100) / 100;
}

export function lightPercent(light: number | null): number | null {
  if (light === null) return null;
  return Math.round(((1023 - light) / 1023) * 100);
}
