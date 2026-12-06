# Nar-Guard V1 — correspondance matériel ↔ 3D ↔ simulation

Source unique : `../Nar-Guard V1 — Dossier de présentation du projet.md` (6 déc. 2026).
Aucun composant, aucune fonction et aucune valeur n'est ajouté en dehors de ce dossier.
Les modèles 3D du matériel sont construits de façon procédurale (Three.js / React Three Fiber),
aux dimensions réelles des cartes, pour que chaque pièce reste interactive (survol, éclaté, état).

| Matériel réel | Rôle technique (dossier) | Modèle 3D | Comportement simulé |
| --- | --- | --- | --- |
| Arduino Uno R3 n°1 — nœud | Lit DHT11 (D5), MQ-2 (A0), photorésistance (A2) ; fabrique la trame JSON ; l'envoie en LoRa avec CRC | `ArduinoUno` : PCB 68,6 × 53,4 mm, ATmega328P DIP, USB-B, jack, LED ON/L/TX/RX | LED TX clignote à chaque émission ; `seq` croissant ; trame `BOOT` puis `DATA` |
| Dragino LoRa/GPS Shield v1.3 (×2) | Radio LoRa 868 MHz (HopeRF HRF96 ≈ SX1276) + GPS Quectel LC86L | `DraginoShield` : PCB empilé, module radio blindé, GPS + antenne patch, SMA | Ondes radio à l'émission ; GPS affiché « non câblé » (`lat`/`lon` = null, `fix` = 0) |
| Antennes fouet 868 MHz (×2) | Une par shield, sur le SMA voisin du module radio | `WhipAntenna` | Anneaux d'émission / réception |
| Arduino Uno R3 n°2 — passerelle | Reçoit, jette les trames au CRC faux, vérifie `{…}`, ajoute `rssi`/`snr`, écrit une ligne JSON sur l'USB | `ArduinoUno` + shield + câble USB | LED RX ; rejet CRC (flash rouge) ; RSSI −50…−28 dBm, SNR +5,5…+10,5 dB (plage mesurée à 1–2 m) |
| Raspberry Pi 3 B+ | Lecture série (`/dev/ttyACM0`, 9600 bauds), contrôle `seq`, stockage, détection, tableau de bord, alertes | `RaspberryPi3BPlus` : PCB 85 × 56 mm, SoC, 4 USB, RJ45, GPIO 40 broches | LED ACT ; contrôle `seq` (pertes, doublons, rejeu) ; détection par règles (logique du cahier des charges, serveur réel à développer) |
| DHT11 | Température 0–50 °C (±2), humidité 20–90 % (±5) | `DHT11` : boîtier bleu ajouré sur module 3 broches | Événement « souffle » : T 16,6 → 25,8 °C, H saturée à 95 %, retour lent ; lecture ratée → `null` |
| Module photorésistance (AO, DO, GND, VCC) | Luminosité : contexte jour / nuit (bas = lumineux) | `LDRModule` : LDR, potentiomètre, LM393, 2 LED | « Cacher » → ~820–850 ; « Lampe torche » → 2–4 |
| MQ-2 | Fumée et gaz combustibles, valeur relative 0–1023 | `MQ2` : capteur à grille inox sur module | Élément chauffant lumineux ; « allumette éteinte » : repos 32–37 → pic ≈ 72 ; bruit ±3 ; ligne de base glissante |
| KY-026 (flamme IR) | **À obtenir** : le module reçu était un capteur magnétique (KY-024) ; broche A1 réservée | `KY026Ghost` : hologramme filaire « en attente » | `flame` = null. Option « préfigurer le KY-026 » clairement marquée hors V1 |
| Breadboard 400 points + fils | Câblage sans soudure | `Breadboard` + `Wire` (tubes) | Liaisons D5 / A0 / A2 / A1 surlignées, flux animé |

## Logique simulée (reprise mot pour mot du dossier)

- Trame : `{"type","node","seq","t","h","smoke","flame","light","lat","lon","fix","alarm"}` + `rssi`, `snr` ajoutés par la passerelle.
- CRC actif des deux côtés : trame abîmée jetée. Sans CRC : trame abîmée acceptée (cas « Binjour »).
- `seq` : trou = perte, numéro plus ancien = rejeu.
- HMAC et ACK : **prévus** — une trame falsifiée est donc acceptée en V1 (montré tel quel).
- Niveaux : NORMAL / VIGILANCE (T > 35 °C et H < 25 %) / ALERTE (un indicateur direct : fumée > base + 20 sur 2 lectures, flamme) / CRITIQUE (≥ 2 indicateurs directs).
- Indice d'Angström I = H / 20 + (27 − T) / 10, affiché comme tendance.
- Isolation Forest : non évalué (≥ 200 mesures réelles nécessaires) → affiché « indisponible ».

## Éléments 3D d'environnement

Arbres, fougère et rocher : modèles CC0 1.0 de 3dassets.dev (aucune attribution requise), voir `public/models/forest/LICENSE.md`.
