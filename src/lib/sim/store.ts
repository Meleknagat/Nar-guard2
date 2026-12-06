"use client";

import { create } from "zustand";
import {
  type AlertMsg,
  type Counters,
  type Detection,
  type DetectorState,
  type Effects,
  type HistoryPoint,
  type InFlight,
  type PacketFate,
  type PiEntry,
  type RiskLevel,
  type SerialLine,
  type SimControls,
  DEFAULT_CONTROLS,
  EMPTY_DETECTOR,
  NO_EFFECTS,
  RISK_ORDER,
  ZERO_COUNTERS,
  angstrom,
  buildFrame,
  corrupt,
  detect,
  frameToString,
  lightPercent,
  physicalAt,
  radioQuality,
  readSensors,
} from "./engine";

type Fault = "loss" | "corrupt" | "replay" | "forge";
export type SimEvent = "breath" | "match" | "cover" | "torch" | "flame";

interface Pending {
  due: number; // performance.now()
  kind: "gw" | "pi";
  payload: string;
  fate: PacketFate;
  degraded: boolean;
}

const EMPTY_DETECTION: Detection = {
  level: "NORMAL",
  rules: [],
  baseline: null,
  smokeOver: false,
  consecutive: 0,
  angstrom: null,
  lightPct: null,
  t: null,
  h: null,
  smoke: null,
  flame: null,
  light: null,
  rssi: null,
  snr: null,
  seq: null,
};

export interface SimState {
  controls: SimControls;
  effects: Effects;
  running: boolean;
  simTime: number;
  nextSendAt: number;
  booted: boolean;
  nodeSeq: number;
  pendingFault: Fault | null;
  pending: Pending[];
  airLog: string[]; // payloads "heard" on the air (for replay)
  inFlight: InFlight[];
  serial: SerialLine[];
  pi: PiEntry[];
  piLastSeq: number | null;
  detector: DetectorState;
  detection: Detection;
  history: HistoryPoint[];
  alerts: AlertMsg[];
  counters: Counters;
  lastLevelChange: { from: RiskLevel; to: RiskLevel; rule: string; time: string } | null;
  // performance.now() markers for 3D animation
  txAt: number;
  gwRxAt: number;
  gwRejectAt: number;
  piAt: number;
  alertAt: number;
  idSeq: number;

  setControl: <K extends keyof SimControls>(k: K, v: SimControls[K]) => void;
  trigger: (e: SimEvent) => void;
  inject: (f: Fault) => void;
  setRunning: (r: boolean) => void;
  emitNow: () => void;
  reset: () => void;
  tick: (dtMs: number) => void;
}

const nowStr = () => new Date().toLocaleTimeString("fr-FR", { hour12: false });
const perf = () => (typeof performance !== "undefined" ? performance.now() : 0);
const FLIGHT_MS = 900;

function initial() {
  return {
    controls: { ...DEFAULT_CONTROLS },
    effects: { ...NO_EFFECTS },
    running: false,
    simTime: 0,
    nextSendAt: 0.6,
    booted: false,
    nodeSeq: 0,
    pendingFault: null as Fault | null,
    pending: [] as Pending[],
    airLog: [] as string[],
    inFlight: [] as InFlight[],
    serial: [] as SerialLine[],
    pi: [] as PiEntry[],
    piLastSeq: null as number | null,
    detector: EMPTY_DETECTOR,
    detection: EMPTY_DETECTION,
    history: [] as HistoryPoint[],
    alerts: [] as AlertMsg[],
    counters: { ...ZERO_COUNTERS },
    lastLevelChange: null,
    txAt: -1e9,
    gwRxAt: -1e9,
    gwRejectAt: -1e9,
    piAt: -1e9,
    alertAt: -1e9,
    idSeq: 1,
  };
}

export const useSim = create<SimState>()((set, get) => {
  const nextId = () => {
    const id = get().idSeq;
    set({ idSeq: id + 1 });
    return id;
  };

  const pushSerial = (line: Omit<SerialLine, "id">) =>
    set((s) => ({ serial: [...s.serial, { ...line, id: nextIdRaw(s) }].slice(-60) }));

  // id helper usable inside set callbacks
  let rawId = 100000;
  const nextIdRaw = (_s?: SimState) => ++rawId;

  const pushPi = (e: Omit<PiEntry, "id" | "time">) =>
    set((s) => ({ pi: [...s.pi, { ...e, id: nextIdRaw(s), time: nowStr() }].slice(-60) }));

  const launch = (payload: string, fate: PacketFate, origin: "node" | "attacker", degraded: boolean) => {
    const t = perf();
    const flight: InFlight = { id: nextId(), start: t, duration: FLIGHT_MS, fate, origin };
    set((s) => ({
      inFlight: [...s.inFlight.filter((f) => t - f.start < f.duration + 1500), flight],
      txAt: origin === "node" ? t : s.txAt,
      airLog: [...s.airLog, payload].slice(-12),
    }));
    if (fate !== "lost") {
      set((s) => ({ pending: [...s.pending, { due: t + FLIGHT_MS, kind: "gw", payload, fate, degraded }] }));
    }
  };

  const sendFromNode = () => {
    const s = get();
    const boot = !s.booted;
    const seq = boot ? 0 : s.nodeSeq + 1;
    const phys = physicalAt(s.controls, s.effects, s.simTime);
    const reading = readSensors(phys);
    const frame = buildFrame(seq, reading, boot);
    let payload = frameToString(frame);

    let fault: Fault | null = s.pendingFault === "loss" || s.pendingFault === "corrupt" ? s.pendingFault : null;
    if (!fault && s.controls.naturalFaults && !boot) {
      const r = Math.random();
      if (r < 0.03) fault = "loss";
      else if (r < 0.06) fault = "corrupt";
    }

    let fate: PacketFate = "ok";
    let degraded = false;
    if (fault === "loss") fate = "lost";
    if (fault === "corrupt") {
      degraded = true;
      if (s.controls.crc) fate = "crc-reject";
      else {
        payload = corrupt(payload);
        fate = "corrupt-pass";
      }
    }

    set((st) => ({
      booted: true,
      nodeSeq: seq,
      pendingFault: fault && st.pendingFault === fault ? null : st.pendingFault,
      counters: { ...st.counters, sent: st.counters.sent + 1 },
    }));
    launch(payload, fate, "node", degraded);
  };

  const gatewayReceive = (p: Pending) => {
    const t = perf();
    if (p.fate === "crc-reject") {
      set((s) => ({ gwRejectAt: t, counters: { ...s.counters, crcRejected: s.counters.crcRejected + 1 } }));
      pushSerial({ text: "# CRC faux : trame jetee", kind: "debug" });
      set((s) => ({ pending: [...s.pending, { due: t + 220, kind: "pi", payload: "# CRC faux : trame jetee", fate: p.fate, degraded: true }] }));
      return;
    }
    if (!p.payload.startsWith("{") || !p.payload.endsWith("}")) {
      pushSerial({ text: "# format invalide : ignoree", kind: "debug" });
      return;
    }
    const q = radioQuality(p.degraded);
    const line = `${p.payload.slice(0, -1)},"rssi":${q.rssi},"snr":${q.snr}}`;
    set({ gwRxAt: t });
    pushSerial({ text: line, kind: "data", corrupted: p.fate === "corrupt-pass" });
    set((s) => ({ pending: [...s.pending, { due: t + 260, kind: "pi", payload: line, fate: p.fate, degraded: p.degraded }] }));
  };

  const piProcess = (p: Pending) => {
    const t = perf();
    set({ piAt: t });
    const line = p.payload;
    if (!line.startsWith("{")) {
      pushPi({ seq: null, status: "ignored", note: "Ligne de débogage (ne commence pas par {) : ignorée" });
      return;
    }
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(line);
    } catch {
      set((s) => ({ counters: { ...s.counters, invalid: s.counters.invalid + 1 } }));
      pushPi({ seq: null, status: "invalid", note: "JSON illisible : trame abîmée en vol, rejetée au décodage" });
      return;
    }
    const s = get();
    const seq = typeof obj.seq === "number" ? obj.seq : null;
    if (obj.type === "BOOT") {
      set({ piLastSeq: seq });
      pushPi({ seq, status: "boot", note: "Trame BOOT : démarrage du nœud NG-01" });
      return;
    }
    if (seq === null) {
      set((st) => ({ counters: { ...st.counters, invalid: st.counters.invalid + 1 } }));
      pushPi({ seq: null, status: "invalid", note: "Champ seq absent ou illisible : trame rejetée" });
      return;
    }
    const last = s.piLastSeq;
    if (last !== null && seq <= last) {
      set((st) => ({ counters: { ...st.counters, replays: st.counters.replays + 1 } }));
      pushPi({ seq, status: "replay", note: `seq ${seq} ≤ dernière reçue (${last}) : doublon ou rejeu, rejetée` });
      return;
    }
    if (last !== null && seq > last + 1) {
      const missing = seq - last - 1;
      set((st) => ({ counters: { ...st.counters, lost: st.counters.lost + missing } }));
      pushPi({
        seq,
        status: "loss",
        note: missing === 1 ? `Perte détectée : seq ${last + 1} manquante` : `Perte détectée : seq ${last + 1} à ${seq - 1} manquantes`,
      });
    }

    const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const tt = num(obj.t);
    const hh = num(obj.h);
    const smoke = num(obj.smoke) ?? 0;
    const light = num(obj.light) ?? 0;
    const flame = num(obj.flame);
    const rssi = num(obj.rssi);
    const snr = num(obj.snr);

    const d = detect(s.detector, { t: tt, h: hh, smoke, flame }, s.controls.smokeDelta);
    const prevLevel = s.detection.level;
    const detection: Detection = {
      level: d.level,
      rules: d.rules,
      baseline: d.baseline,
      smokeOver: d.smokeOver,
      consecutive: d.next.consecutive,
      angstrom: angstrom(tt, hh),
      lightPct: lightPercent(light),
      t: tt,
      h: hh,
      smoke,
      flame,
      light,
      rssi,
      snr,
      seq,
    };
    set((st) => ({
      piLastSeq: seq,
      detector: d.next,
      detection,
      history: [...st.history, { seq, t: tt, h: hh, smoke, light, baseline: d.baseline, level: d.level }].slice(-48),
      counters: { ...st.counters, received: st.counters.received + 1, stored: st.counters.stored + 1 },
    }));

    let note = `Trame acceptée · horodatée · enregistrée (SQLite simulée)`;
    let status: PiStatus = "ok";
    if (p.fate === "corrupt-pass") {
      status = "suspect";
      note = "Acceptée — mais abîmée en vol : sans CRC, une valeur fausse passe (cas « Binjour »)";
    } else if (p.fate === "forged") {
      status = "suspect";
      note = "Acceptée — trame falsifiée : sans HMAC (prévu), le Raspberry Pi ne peut pas la distinguer";
    }
    if (tt === null || hh === null) note += " · lecture DHT11 ratée (null)";
    pushPi({ seq, status, note });

    if (d.level !== prevLevel) {
      const rule = d.rules[0] ?? "Retour sous les seuils";
      const time = nowStr();
      set({ lastLevelChange: { from: prevLevel, to: d.level, rule, time } });
      const up = RISK_ORDER.indexOf(d.level) > RISK_ORDER.indexOf(prevLevel);
      if (up && (d.level === "ALERTE" || d.level === "CRITIQUE")) {
        const online = get().controls.internet;
        const text = [
          `Nar-Guard · ${d.level}`,
          `Nœud NG-01 · seq ${seq}`,
          `T ${tt ?? "—"} °C · H ${hh ?? "—"} % · fumée ${smoke} (base ${d.baseline?.toFixed(0) ?? "—"})`,
          `Règle : ${rule}`,
          "Position : GPS non câblé (lat/lon null)",
        ].join("\n");
        set((st) => ({
          alertAt: perf(),
          alerts: [...st.alerts, { id: nextIdRaw(), level: d.level, rule, text, status: (online ? "sent" : "queued") as AlertMsg["status"], time }].slice(-12),
        }));
      }
    }
  };

  return {
    ...initial(),

    setControl: (k, v) => {
      set((s) => ({ controls: { ...s.controls, [k]: v } }));
      if (k === "internet" && v === true) {
        // Flush notifications queued while the Internet link was down
        set((s) => ({ alerts: s.alerts.map((a) => (a.status === "queued" ? { ...a, status: "sent" } : a)) }));
      }
      if (k === "ky026Preview" && v === false) {
        set((s) => ({ effects: { ...s.effects, flameUntil: null } }));
      }
    },

    trigger: (e) => {
      const now = get().simTime;
      set((s) => {
        const ef = { ...s.effects };
        if (e === "breath") ef.breathAt = now;
        if (e === "match") ef.matchAt = now;
        if (e === "cover") {
          ef.coverUntil = s.effects.coverUntil && now < s.effects.coverUntil ? null : now + 20;
          ef.torchUntil = null;
        }
        if (e === "torch") {
          ef.torchUntil = s.effects.torchUntil && now < s.effects.torchUntil ? null : now + 20;
          ef.coverUntil = null;
        }
        if (e === "flame" && s.controls.ky026Preview) ef.flameUntil = now + 14;
        return { effects: ef };
      });
    },

    inject: (f) => {
      if (f === "loss" || f === "corrupt") {
        set({ pendingFault: f });
        return;
      }
      const s = get();
      if (f === "replay") {
        const old = s.airLog.length >= 3 ? s.airLog[s.airLog.length - 3] : s.airLog[0];
        if (!old) return;
        launch(old, "replay", "attacker", false);
      }
      if (f === "forge") {
        const fake = buildFrame(
          s.nodeSeq + 1,
          { t: 21.4, h: 58, smoke: Math.max(400, s.controls.smokeBase * 4), light: s.controls.light, flame: s.controls.ky026Preview ? 0 : null },
          false,
        );
        launch(frameToString(fake), "forged", "attacker", false);
      }
    },

    setRunning: (r) => set({ running: r }),

    emitNow: () => {
      const s = get();
      set({ nextSendAt: s.simTime + s.controls.period });
      sendFromNode();
    },

    reset: () => {
      const keepControls = get().controls;
      set({ ...initial(), controls: keepControls, running: get().running });
    },

    tick: (dtMs) => {
      const s = get();
      const t = perf();
      // deliver pending radio/serial events (real time)
      if (s.pending.length) {
        const due = s.pending.filter((p) => p.due <= t);
        if (due.length) {
          set({ pending: s.pending.filter((p) => p.due > t) });
          for (const p of due) {
            if (p.kind === "gw") gatewayReceive(p);
            else piProcess(p);
          }
        }
      }
      if (!s.running) return;
      const dt = Math.min(dtMs, 250) / 1000;
      const simTime = s.simTime + dt * s.controls.speed;
      set({ simTime });
      if (simTime >= s.nextSendAt) {
        set({ nextSendAt: Math.max(s.nextSendAt + s.controls.period, simTime + 0.05) });
        sendFromNode();
      }
    },
  };
});

type PiStatus = PiEntry["status"];

export function levelColor(l: RiskLevel): string {
  return l === "NORMAL"
    ? "var(--risk-normal)"
    : l === "VIGILANCE"
      ? "var(--risk-vigilance)"
      : l === "ALERTE"
        ? "var(--risk-alerte)"
        : "var(--risk-critique)";
}

export const LEVEL_HEX: Record<RiskLevel, string> = {
  NORMAL: "#3ddc84",
  VIGILANCE: "#f2c14e",
  ALERTE: "#ff7a29",
  CRITIQUE: "#ff3b4a",
};
