import type { Status } from "./content";

export type ArchId = "sensors" | "ky026" | "gps" | "node" | "gw" | "pi" | "sqlite" | "detect" | "dashboard" | "telegram";

export interface ArchNode {
  id: ArchId;
  label: string;
  sub: string;
  site: "Site surveillé (forêt)" | "Centre de surveillance";
  pos: [number, number, number];
  /** position in the vertical (mobile) layout */
  vpos: [number, number, number];
  size: [number, number, number];
  status: Status;
  statusNote: string;
  details: string[];
}

export interface ArchEdge {
  from: ArchId;
  to: ArchId;
  label: string;
  status: Status;
  arc?: number;
}

/** Real architecture from the project dossier. Solid = in place, dashed = to develop. */
export const ARCH_NODES: ArchNode[] = [
  {
    id: "sensors",
    label: "Capteurs",
    sub: "DHT11 · MQ-2 · lumière",
    site: "Site surveillé (forêt)",
    pos: [-10, 0, 0],
    vpos: [-3, 13, 0],
    size: [2.2, 1.1, 1.1],
    status: "done",
    statusNote: "Câblés et lus",
    details: ["DHT11 sur D5 : température et humidité.", "MQ-2 sur A0 : fumée et gaz (valeur brute).", "Module photorésistance sur A2 : lumière (échelle inversée, bas = lumineux)."],
  },
  {
    id: "ky026",
    label: "KY-026",
    sub: "flamme · A1 réservée",
    site: "Site surveillé (forêt)",
    pos: [-10, -2.6, 0],
    vpos: [3.5, 13, 0],
    size: [1.8, 0.9, 0.9],
    status: "blocked",
    statusNote: "Module à obtenir",
    details: ["Broche A1 réservée au détecteur de flamme.", "Le module reçu était un KY-024 (capteur magnétique) : écarté.", "En attendant, le champ flame de la trame vaut null."],
  },
  {
    id: "gps",
    label: "GPS LC86L",
    sub: "sur le shield · non câblé",
    site: "Site surveillé (forêt)",
    pos: [-8.4, 3, 0],
    vpos: [3.5, 9, 0],
    size: [1.8, 0.9, 0.9],
    status: "todo",
    statusNote: "2 fils à poser (D3, D4)",
    details: ["Quectel LC86L intégré au shield Dragino.", "Pas encore relié : lat et lon valent null, fix vaut 0.", "Servira au lien de position dans l'alerte."],
  },
  {
    id: "node",
    label: "Nœud NG-01",
    sub: "Arduino Uno R3 + shield LoRa",
    site: "Site surveillé (forêt)",
    pos: [-5.6, 0, 0],
    vpos: [-3, 9, 0],
    size: [2.6, 1.3, 1.3],
    status: "done",
    statusNote: "Fonctionne",
    details: [
      "Arduino Uno R3 + Dragino LoRa/GPS Shield v1.3 (HopeRF HRF96, équivalent SX1276) + antenne 868 MHz.",
      "Lit les capteurs et construit une trame JSON numérotée (seq), précédée d'une trame BOOT au démarrage.",
      "Émet toutes les 5 s pour les essais ; 30 s ou plus en démonstration longue (≈ 1 % du temps d'émission en 868 MHz).",
    ],
  },
  {
    id: "gw",
    label: "Passerelle",
    sub: "Arduino Uno R3 + shield LoRa",
    site: "Centre de surveillance",
    pos: [0.6, 0, 0],
    vpos: [-3, 3.5, 0],
    size: [2.6, 1.3, 1.3],
    status: "done",
    statusNote: "Fonctionne",
    details: [
      "Même matériel que le nœud, en réception.",
      "Garde la trame si le CRC est correct et si elle commence par { et finit par }.",
      "Ajoute rssi et snr, puis écrit une ligne sur le port USB.",
    ],
  },
  {
    id: "pi",
    label: "Raspberry Pi 3 B+",
    sub: "lire_trames.py",
    site: "Centre de surveillance",
    pos: [4.9, 0, 0],
    vpos: [-3, -0.5, 0],
    size: [2.6, 1.3, 1.3],
    status: "partial",
    statusNote: "Lecture faite, serveur à développer",
    details: [
      "Lit /dev/ttyACM0 à 9600 bauds avec pyserial.",
      "Ignore les lignes de débogage, décode le JSON, contrôle seq : un trou = une perte, un numéro plus ancien = un rejeu.",
      "Horodatage et stockage : à développer avec le serveur.",
    ],
  },
  {
    id: "sqlite",
    label: "SQLite",
    sub: "base des mesures",
    site: "Centre de surveillance",
    pos: [9, 2.2, 0],
    vpos: [3.5, -0.5, 0],
    size: [2, 1, 1],
    status: "todo",
    statusNote: "À développer",
    details: ["Enregistre chaque trame acceptée avec son horodatage.", "Sert aux courbes, au calibrage des seuils et plus tard à l'apprentissage."],
  },
  {
    id: "detect",
    label: "Détection",
    sub: "seuils · Angström",
    site: "Centre de surveillance",
    pos: [9, -0.4, 0],
    vpos: [-3, -4.5, 0],
    size: [2, 1, 1],
    status: "todo",
    statusNote: "À développer",
    details: [
      "Ligne de base glissante de la fumée ; seuil de départ proposé : base + 20 sur 2 lectures de suite, à calibrer.",
      "Niveaux NORMAL, VIGILANCE, ALERTE, CRITIQUE selon les indicateurs.",
      "Indice d'Angström comme tendance ; Isolation Forest seulement après au moins 200 mesures réelles.",
    ],
  },
  {
    id: "dashboard",
    label: "Tableau de bord",
    sub: "Flask/FastAPI · Chart.js · Leaflet",
    site: "Centre de surveillance",
    pos: [13, 1.2, 0],
    vpos: [-3, -8.5, 0],
    size: [2.2, 1, 1],
    status: "todo",
    statusNote: "À développer",
    details: ["Site sur le réseau local, protégé par mot de passe.", "Courbes des mesures et carte de la position du nœud."],
  },
  {
    id: "telegram",
    label: "Telegram",
    sub: "alerte téléphone",
    site: "Centre de surveillance",
    pos: [13, -1.8, 0],
    vpos: [3.5, -8.5, 0],
    size: [2.2, 1, 1],
    status: "todo",
    statusNote: "À développer",
    details: ["Message avec les valeurs mesurées et un lien vers la position.", "Si Internet est coupé, les alertes attendent dans une file et partent au retour du réseau."],
  },
];

export const ARCH_EDGES: ArchEdge[] = [
  { from: "sensors", to: "node", label: "D5 · A0 · A2", status: "done" },
  { from: "ky026", to: "node", label: "", status: "blocked" },
  { from: "gps", to: "node", label: "", status: "todo" },
  { from: "node", to: "gw", label: "LoRa 868 MHz · CRC · seq", status: "done", arc: 2.4 },
  { from: "gw", to: "pi", label: "USB · 9600 bauds", status: "done" },
  { from: "pi", to: "sqlite", label: "", status: "todo" },
  { from: "pi", to: "detect", label: "", status: "todo" },
  { from: "detect", to: "dashboard", label: "", status: "todo" },
  { from: "detect", to: "telegram", label: "", status: "todo" },
];

export const STATUS_HEX: Record<Status, string> = {
  done: "#5cf0c8",
  partial: "#f2c14e",
  todo: "#8d9893",
  planned: "#8d9893",
  blocked: "#c9a8ff",
};
