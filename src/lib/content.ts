// Every string and value here comes from "Nar-Guard V1 — Dossier de présentation du projet" (6 déc. 2026).
// Nothing is invented: statuses (validé / prévu / à faire) are reproduced as written in the dossier.

export type Status = "done" | "partial" | "todo" | "blocked" | "planned";

export const STATUS_LABEL: Record<Status, string> = {
  done: "Validé",
  partial: "En partie",
  todo: "À développer",
  blocked: "Bloqué",
  planned: "Prévu",
};

export const SECTIONS = [
  { id: "intro", num: "01", label: "Introduction" },
  { id: "probleme", num: "02", label: "Le problème" },
  { id: "solution", num: "03", label: "La solution" },
  { id: "materiel", num: "04", label: "Le matériel" },
  { id: "fonctionnement", num: "05", label: "Fonctionnement" },
  { id: "simulation", num: "06", label: "Simulation" },
  { id: "architecture", num: "07", label: "Architecture" },
  { id: "technologies", num: "08", label: "Technologies" },
  { id: "applications", num: "09", label: "Applications" },
  { id: "final", num: "10", label: "Final" },
] as const;

export const KEY_FIGURES = [
  { value: "3 / 4", label: "capteurs validés en test", note: "DHT11, MQ-2, lumière" },
  { value: "868 MHz", label: "LoRa point à point", note: "CRC actif" },
  { value: "≈ 140 o", label: "trame JSON", note: "toutes les 5 s (essai)" },
  { value: "−28 à −50 dBm", label: "RSSI mesuré", note: "à 1–2 m seulement" },
];

export type ComponentId =
  | "uno-node"
  | "shield-node"
  | "antenna-node"
  | "breadboard"
  | "dht11"
  | "mq2"
  | "ldr"
  | "ky026"
  | "uno-gw"
  | "shield-gw"
  | "antenna-gw"
  | "rpi";

export interface HardwareInfo {
  id: ComponentId;
  name: string;
  short: string;
  site: "Nœud de terrain" | "Centre de surveillance";
  role: string;
  details: string[];
  pin?: string;
  status: Status;
  statusNote: string;
}

export const HARDWARE: HardwareInfo[] = [
  {
    id: "uno-node",
    name: "Arduino Uno R3 n°1",
    short: "Nœud",
    site: "Nœud de terrain",
    role: "Lit les capteurs, fabrique la trame JSON et l'envoie en LoRa avec CRC.",
    details: [
      "Lit le DHT11 (numérique) et les entrées analogiques A0 (fumée) et A2 (lumière), converties de 0 à 1023.",
      "Ajoute un identifiant de nœud et un numéro de séquence `seq` qui augmente à chaque envoi.",
      "Programme `L6_Noeud` — Arduino C/C++, bibliothèques LoRa (Sandeep Mistry 0.8.0) et DHT sensor library (Adafruit).",
      "SRAM de 2 Ko : la ressource à surveiller (DHT11 seul : 16 % Flash, 10 % SRAM).",
    ],
    status: "done",
    statusNote: "Validé",
  },
  {
    id: "shield-node",
    name: "Dragino LoRa/GPS Shield v1.3",
    short: "Radio du nœud",
    site: "Nœud de terrain",
    role: "Radio LoRa 868 MHz et GPS, empilés sur l'Arduino du nœud.",
    details: [
      "Puce radio HopeRF HRF96, équivalente au Semtech SX1276.",
      "GPS Quectel LC86L présent sur la carte, pas encore câblé (2 fils : D3 et D4).",
      "Broches radio : D2 DIO0, D6/D7 DIO1/DIO2, D9 RESET, D10 NSS, D11–D13 SPI.",
      "Brochage choisi pour ne modifier aucun cavalier du shield.",
    ],
    status: "done",
    statusNote: "Validé, radio testée",
  },
  {
    id: "antenna-node",
    name: "Antenne fouet 868 MHz",
    short: "Antenne",
    site: "Nœud de terrain",
    role: "Montée sur le connecteur SMA voisin du module radio.",
    details: [
      "Une antenne par shield.",
      "Portée mesurée à 1–2 m seulement pour l'instant : aucune distance n'est annoncée sans test de portée.",
    ],
    status: "done",
    statusNote: "En place",
  },
  {
    id: "breadboard",
    name: "Breadboard 400 points",
    short: "Câblage",
    site: "Nœud de terrain",
    role: "Câblage sans soudure des capteurs vers l'Arduino.",
    details: [
      "Matériel ajouté par l'équipe : 1 breadboard, 12 fils mâle-femelle, 2 fils mâle-mâle.",
      "Le DHT11 doit être éloigné du MQ-2 (10 cm ou plus) : l'élément chauffant fausse la température (+0,3 °C en 20 s).",
    ],
    status: "done",
    statusNote: "Acheté",
  },
  {
    id: "dht11",
    name: "DHT11",
    short: "Température & humidité",
    site: "Nœud de terrain",
    role: "Température (0–50 °C, ±2 °C) et humidité (20–90 %, ±5 %).",
    pin: "D5",
    details: [
      "Déplacé de D7 vers D5 : D7 est reliée au signal DIO2 de la radio.",
      "Test du souffle (3 s) : T de 16,6 à 25,8 °C puis retour ; H saturée à 95 %, retour lent.",
      "Fiable pour la température ; humidité peu fiable au-delà de 90 %.",
    ],
    status: "done",
    statusNote: "Validé (TP1)",
  },
  {
    id: "mq2",
    name: "MQ-2",
    short: "Fumée & gaz",
    site: "Nœud de terrain",
    role: "Fumée et gaz combustibles — valeur relative de 0 à 1023.",
    pin: "A0",
    details: [
      "Allumette éteinte à 5 cm : 32–37 au repos, pic à 72 (× 2). Bruit ±3.",
      "Au repos : 34 un soir, 19–47 le lendemain, 120–138 ailleurs → ligne de base glissante plutôt qu'un seuil fixe.",
      "Contient un élément chauffant : forte consommation, il réchauffe les capteurs voisins.",
    ],
    status: "done",
    statusNote: "Validé (TP4)",
  },
  {
    id: "ldr",
    name: "Module photorésistance",
    short: "Lumière",
    site: "Nœud de terrain",
    role: "Luminosité : contexte jour / nuit. Broches AO, DO, GND, VCC.",
    pin: "A2",
    details: [
      "Échelle inversée : une valeur basse veut dire lumineux.",
      "Lampe torche à 5 cm : 2–4 ; pièce le soir : ~820–850.",
    ],
    status: "done",
    statusNote: "Validé (TP2)",
  },
  {
    id: "ky026",
    name: "KY-026 — flamme IR",
    short: "Flamme (en attente)",
    site: "Nœud de terrain",
    role: "Détection de flamme par infrarouge — pas encore installé.",
    pin: "A1 (réservée)",
    details: [
      "Le module livré comme KY-026 était un capteur magnétique à effet Hall (KY-024).",
      "Identifié par 3 tests : aucune réaction à l'IR ni au briquet à 30 cm ; 542 → 700 avec l'aimant d'une montre.",
      "Tant qu'il n'est pas installé, le champ `flame` vaut null.",
    ],
    status: "blocked",
    statusNote: "À obtenir",
  },
  {
    id: "uno-gw",
    name: "Arduino Uno R3 n°2",
    short: "Passerelle",
    site: "Centre de surveillance",
    role: "Reçoit la radio et la transmet en USB au Raspberry Pi.",
    details: [
      "Rejette les trames dont le CRC est faux, vérifie qu'elles commencent par { et finissent par }.",
      "Ajoute la qualité radio mesurée : `rssi` (dBm) et `snr` (dB).",
      "Écrit une ligne JSON par trame sur l'USB — programme `L6_Passerelle`.",
    ],
    status: "done",
    statusNote: "Validé",
  },
  {
    id: "shield-gw",
    name: "Dragino LoRa/GPS Shield v1.3",
    short: "Radio de la passerelle",
    site: "Centre de surveillance",
    role: "Deuxième shield : réception LoRa 868 MHz avec CRC actif.",
    details: [
      "Même carte que celle du nœud (puce HRF96 ≈ SX1276).",
      "`LoRa.enableCrc()` activé des deux côtés : le CRC est désactivé par défaut dans la bibliothèque.",
    ],
    status: "done",
    statusNote: "Validé",
  },
  {
    id: "antenna-gw",
    name: "Antenne fouet 868 MHz",
    short: "Antenne",
    site: "Centre de surveillance",
    role: "Antenne de réception de la passerelle.",
    details: ["Liaison mesurée à 1–2 m : RSSI −28 à −50 dBm, SNR +5,5 à +10,5 dB."],
    status: "done",
    statusNote: "En place",
  },
  {
    id: "rpi",
    name: "Raspberry Pi 3 B+",
    short: "Centre de traitement",
    site: "Centre de surveillance",
    role: "Réception, stockage, détection, tableau de bord et alertes.",
    details: [
      "Lit le port série (/dev/ttyACM0, 9600 bauds) en Python — `lire_trames.py`.",
      "Décode le JSON, contrôle `seq` (pertes, doublons, rejeu), convertit la lumière en %.",
      "Pas d'entrée analogique, mais peut stocker, calculer et accéder à Internet.",
      "Alimentation 5 V 2,5 A recommandée (alerte « Low voltage » quand il alimentait le MQ-2).",
    ],
    status: "partial",
    statusNote: "Opérationnel · serveur à développer",
  },
];

export const PINOUT: { pin: string; use: string; kind: "radio" | "sensor" | "gps" | "usb" | "free" | "reserved" }[] = [
  { pin: "D0 / D1", use: "Liaison USB (débogage)", kind: "usb" },
  { pin: "D2", use: "LoRa DIO0 (interruption)", kind: "radio" },
  { pin: "D3 / D4", use: "GPS (à câbler, 2 fils)", kind: "gps" },
  { pin: "D5", use: "DHT11", kind: "sensor" },
  { pin: "D6 / D7", use: "LoRa DIO1 / DIO2", kind: "radio" },
  { pin: "D8", use: "Libre", kind: "free" },
  { pin: "D9", use: "LoRa RESET", kind: "radio" },
  { pin: "D10", use: "LoRa NSS (SPI)", kind: "radio" },
  { pin: "D11–D13", use: "Bus SPI de la radio", kind: "radio" },
  { pin: "A0", use: "MQ-2", kind: "sensor" },
  { pin: "A1", use: "KY-026 (réservée)", kind: "reserved" },
  { pin: "A2", use: "Photorésistance", kind: "sensor" },
];

export interface FlowStep {
  n: number;
  title: string;
  where: string;
  text: string;
  status: Status;
  statusNote?: string;
  shot: string;
}

export const FLOW_STEPS: FlowStep[] = [
  {
    n: 1,
    title: "Mesure",
    where: "Nœud · toutes les 5 s en essai",
    text: "L'Arduino lit le DHT11 (numérique) et les entrées analogiques A0 (fumée) et A2 (lumière), converties en un nombre de 0 à 1023.",
    status: "done",
    shot: "flow-1",
  },
  {
    n: 2,
    title: "Mise en forme",
    where: "Nœud",
    text: "Il fabrique une trame JSON avec un identifiant de nœud et un numéro de séquence seq qui augmente à chaque envoi.",
    status: "done",
    shot: "flow-2",
  },
  {
    n: 3,
    title: "Émission radio",
    where: "Nœud → air",
    text: "La trame part en LoRa 868 MHz avec un code de contrôle CRC.",
    status: "done",
    shot: "flow-3",
  },
  {
    n: 4,
    title: "Réception",
    where: "Passerelle",
    text: "La passerelle rejette les trames au CRC faux, vérifie { … } et ajoute la qualité radio mesurée (rssi, snr).",
    status: "done",
    shot: "flow-4",
  },
  {
    n: 5,
    title: "Transfert USB",
    where: "Passerelle → Raspberry Pi",
    text: "Une ligne JSON par trame vers /dev/ttyACM0 à 9600 bauds. Les lignes qui ne commencent pas par { sont du débogage, ignorées.",
    status: "done",
    shot: "flow-5",
  },
  {
    n: 6,
    title: "Validation & stockage",
    where: "Raspberry Pi",
    text: "Lecture en Python, décodage JSON, contrôle de seq (pertes, doublons, rejeu), horodatage, enregistrement SQLite.",
    status: "partial",
    statusNote: "Lecture et seq faits · SQLite à faire",
    shot: "flow-6",
  },
  {
    n: 7,
    title: "Détection",
    where: "Raspberry Pi",
    text: "Niveau de risque NORMAL, VIGILANCE, ALERTE ou CRITIQUE par des règles, puis un score d'anomalie.",
    status: "todo",
    shot: "flow-7",
  },
  {
    n: 8,
    title: "Restitution",
    where: "Réseau local · téléphone",
    text: "Tableau de bord web et alerte Telegram avec les valeurs et un lien vers la position.",
    status: "todo",
    shot: "flow-8",
  },
];

export const SAMPLE_FRAME =
  '{"type":"DATA","node":"NG-01","seq":19,"t":19.8,"h":62,"smoke":132,"flame":null,"light":29,"lat":null,"lon":null,"fix":0,"alarm":0,"rssi":-29,"snr":9.8}';

export const FRAME_FIELDS: { key: string; meaning: string; by: "nœud" | "passerelle"; step: number }[] = [
  { key: "type", meaning: "BOOT au démarrage, DATA ensuite (ALERT prévu)", by: "nœud", step: 2 },
  { key: "node", meaning: "identifiant du nœud", by: "nœud", step: 2 },
  { key: "seq", meaning: "numéro de trame croissant", by: "nœud", step: 2 },
  { key: "t", meaning: "température °C (null si lecture ratée)", by: "nœud", step: 1 },
  { key: "h", meaning: "humidité % (null si lecture ratée)", by: "nœud", step: 1 },
  { key: "smoke", meaning: "valeur brute 0–1023", by: "nœud", step: 1 },
  { key: "flame", meaning: "null tant que le KY-026 n'est pas installé", by: "nœud", step: 1 },
  { key: "light", meaning: "brute 0–1023 ; bas = lumineux", by: "nœud", step: 1 },
  { key: "lat", meaning: "null tant que le GPS n'est pas câblé", by: "nœud", step: 2 },
  { key: "lon", meaning: "null tant que le GPS n'est pas câblé", by: "nœud", step: 2 },
  { key: "fix", meaning: "validité GPS (0)", by: "nœud", step: 2 },
  { key: "alarm", meaning: "seuil local (prévu, toujours 0)", by: "nœud", step: 2 },
  { key: "rssi", meaning: "force du signal reçu (dBm)", by: "passerelle", step: 4 },
  { key: "snr", meaning: "netteté par rapport au bruit (dB)", by: "passerelle", step: 4 },
];

export const SECURITY = [
  {
    name: "CRC",
    against: "Trames abîmées pendant le trajet radio",
    how: "Calculé par l'émetteur, vérifié par le récepteur ; une trame fausse est jetée.",
    status: "done" as Status,
    note: "En place — LoRa.enableCrc() des deux côtés",
  },
  {
    name: "seq",
    against: "Trames perdues, doublons, rejeu",
    how: "Un trou = une perte, un numéro plus ancien = un rejeu.",
    status: "done" as Status,
    note: "En place — une perte (seq 87) déjà repérée",
  },
  {
    name: "HMAC",
    against: "Trames falsifiées par un émetteur 868 MHz",
    how: "Signature calculée avec une clé secrète partagée, vérifiée par le Raspberry Pi.",
    status: "planned" as Status,
    note: "Prévue — la clé d'exemple est à remplacer",
  },
  {
    name: "ACK",
    against: "Trame perdue sans que le nœud le sache",
    how: "La passerelle répond « bien reçu » ; sans réponse, le nœud renvoie (2 ou 3 essais).",
    status: "planned" as Status,
    note: "Prévu",
  },
];

export const TESTS = [
  { test: "Liaison nœud → passerelle → Raspberry Pi", result: "seq 186, 187 : 19,4 °C, 48 %, RSSI −44 dBm, SNR 9,8 dB", lesson: "La chaîne complète fonctionne" },
  { test: "Radio avec CRC, message « Bonjour »", result: "9 envoyés, 9 reçus, RSSI −40 à −44 dBm, SNR +9,75 à +10,25 dB", lesson: "Lien stable, 0 trame abîmée" },
  { test: "Radio sans CRC", result: "1 trame reçue abîmée (SNR 5,5 dB)", lesson: "Le CRC est indispensable" },
  { test: "Trame JSON par radio", result: "Trames 80 à 89 : la 87 manque", lesson: "Les pertes existent et seq les révèle" },
  { test: "MQ-2, allumette éteinte à 5 cm", result: "32–37 au repos, pic à 72", lesson: "Réaction nette, > 10 × le bruit (±3)" },
  { test: "MQ-2, lieux et moments différents", result: "34, puis 19–47, puis 120–138", lesson: "Ligne de base glissante nécessaire" },
  { test: "MQ-2 près du DHT11", result: "+0,3 °C en 20 s", lesson: "Éloigner le DHT11 du MQ-2" },
  { test: "Photorésistance", result: "2–4 en pleine lumière, ~820–850 le soir", lesson: "Échelle inversée" },
  { test: "DHT11, souffle 3 s", result: "16,6 → 25,8 °C ; H saturée à 95 %", lesson: "Humidité peu fiable > 90 %" },
  { test: "Module livré comme KY-026", result: "Aucune réaction IR/flamme ; 542 → 700 avec un aimant", lesson: "Capteur magnétique (KY-024) : écarté" },
];

export const TECH_STRATA: { layer: string; where: string; items: { name: string; note: string; status: Status }[] }[] = [
  {
    layer: "Embarqué",
    where: "Arduino Uno × 2",
    items: [
      { name: "Arduino C/C++", note: "L6_Noeud, L6_Passerelle", status: "done" },
      { name: "LoRa — Sandeep Mistry 0.8.0", note: "enableCrc() activé", status: "done" },
      { name: "DHT sensor library — Adafruit", note: "lecture DHT11 sur D5", status: "done" },
    ],
  },
  {
    layer: "Radio",
    where: "Dragino LoRa/GPS Shield v1.3",
    items: [
      { name: "LoRa 868 MHz point à point", note: "sans LoRaWAN, sans opérateur", status: "done" },
      { name: "CRC + seq", note: "intégrité et pertes", status: "done" },
      { name: "HMAC + ACK", note: "falsification et renvoi", status: "planned" },
    ],
  },
  {
    layer: "Lecture",
    where: "Raspberry Pi 3 B+ · /home/pi/nar-guard/",
    items: [
      { name: "Python 3 — env. narguard", note: "scripts sans accents", status: "done" },
      { name: "pyserial", note: "lire_trames.py, portee.py", status: "done" },
    ],
  },
  {
    layer: "Serveur",
    where: "Raspberry Pi · cahier des charges v1.0",
    items: [
      { name: "SQLite", note: "base des mesures", status: "todo" },
      { name: "Flask ou FastAPI", note: "site sur le réseau local", status: "todo" },
      { name: "Chart.js · Leaflet", note: "courbes et carte", status: "todo" },
      { name: "scikit-learn — Isolation Forest", note: "score d'anomalie (souhaitable)", status: "todo" },
      { name: "API Telegram Bot", note: "alertes, file d'attente hors ligne", status: "todo" },
    ],
  },
];

export const LIMITS = [
  "Pas de détection de flamme tant que le vrai KY-026 n'est pas installé.",
  "Portée radio non mesurée au-delà de 2 m : aucune distance annoncée avant le test de portée.",
  "Pas encore de position GPS : module présent mais pas câblé (D3 et D4).",
  "Pas encore de HMAC ni d'ACK : une trame falsifiée serait acceptée, une trame perdue n'est pas renvoyée.",
  "Seuils non calibrés : fixés après plusieurs heures de mesures normales.",
  "Pas d'IA évaluée : Isolation Forest demande d'abord au moins 200 mesures réelles.",
  "Capteurs d'entrée de gamme : DHT11 ±2 °C / ±5 %, MQ-2 sensible à d'autres gaz et à la dérive.",
  "Énergie : alimentation USB ; le MQ-2 n'est pas compatible en l'état avec une longue autonomie.",
  "Réglementation 868 MHz : ~1 % du temps d'émission. 5 s pour les essais, 30 s ou plus en démonstration longue.",
];

export const HORIZONS = [
  {
    name: "Fin de la V1",
    when: "avant la soutenance",
    items: [
      "Test de portée (programme portee.py prêt)",
      "GPS : 2 fils, D3 et D4",
      "Vrai KY-026 sur A1",
      "HMAC et accusé de réception",
      "SQLite, règles, tableau de bord, Telegram",
    ],
  },
  {
    name: "Versions suivantes",
    when: "hors V1",
    items: [
      "Plusieurs nœuds, maillage, LoRaWAN",
      "Panneau solaire, autonomie de plusieurs semaines",
      "Hébergement cloud",
      "Modèle supervisé entraîné sur de vrais feux",
      "Application mobile, SMS, appel automatique",
      "Boîtier étanche et déploiement réel en forêt",
    ],
  },
];

export const APPLICATIONS = [
  {
    title: "Massifs sans couverture",
    text: "Là où ni GSM ni Wi-Fi n'arrivent : le nœud n'a besoin d'aucun réseau opérateur, seul le centre de surveillance a Internet.",
  },
  {
    title: "Veille de risque, pas verdict",
    text: "Chaleur, air sec, fumée et (bientôt) flamme combinés en un niveau de risque. Le système signale une situation suspecte à vérifier.",
  },
  {
    title: "Alerte des responsables",
    text: "Le centre prévient sur téléphone, avec les valeurs mesurées et un lien vers la position du boîtier (GPS à câbler).",
  },
  {
    title: "Base pour un réseau",
    text: "La V1 prouve la chaîne avec un nœud ; plusieurs nœuds, le maillage et LoRaWAN sont prévus pour les versions suivantes.",
  },
];

export const RISK_LEVELS = [
  { id: "NORMAL", rule: "Aucune règle franchie", color: "var(--risk-normal)" },
  { id: "VIGILANCE", rule: "Chaud et sec : T > 35 °C et H < 25 %", color: "var(--risk-vigilance)" },
  { id: "ALERTE", rule: "Un indicateur direct franchit son seuil (fumée > base + 20 sur 2 lectures, flamme)", color: "var(--risk-alerte)" },
  { id: "CRITIQUE", rule: "Au moins deux indicateurs directs ensemble", color: "var(--risk-critique)" },
] as const;
