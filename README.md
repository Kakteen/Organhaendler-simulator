# Oakbridge

> Eine atmosphärische 3D-Kleinstadt als browserbasiertes Third-Person-Spiel.

[![Live Demo](https://img.shields.io/badge/Live-Demo-f59e0b?style=for-the-badge&logo=githubpages&logoColor=111827)](https://kakteen.github.io/Organhaendler-simulator/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=111827)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)

<p align="center">
  <a href="https://kakteen.github.io/Organhaendler-simulator/">
    <img src="docs/screenshots/title-screen.jpg" alt="Oakbridge Titelbildschirm" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://kakteen.github.io/Organhaendler-simulator/"><strong>Jetzt Oakbridge spielen</strong></a>
</p>

---

## Die Welt

Oakbridge ist eine frei erkundbare Kleinstadt mit einem eigenen Straßenbild, mehreren Vierteln, dynamischem Wetter und einer unterirdischen Schwarzmarkt-Halle.

| Ort | Charakter |
| --- | --- |
| **West-Waldstück** | Waldweg, sichere Spawnzone und Schwarzer Van |
| **Downtown** | Rathaus, Polizei, Café und dicht bebautes Stadtzentrum |
| **Northwood** | Motel, Tankstelle, Wasserturm und Wohnhäuser |
| **Westside** | Krankenhaus, Tankstelle und mittelklassege Wohngegend |
| **East Harbor** | Fischladen, Autowerkstatt, Hafen und Schwarzmarkt-Eingang |
| **Southbridge** | Tankstelle, Café und Flussschleife |
| **Kanalisation** | Unterirdische Wege, Operationsräume und Händler |

<p align="center">
  <img src="docs/screenshots/world-gameplay.jpg" alt="Gameplay in Oakbridge mit Van und minimierter Karte" width="100%">
</p>

## Gameplay

### Erkunden und Überleben

- Wechsle zwischen verschiedenen Stadtteilen und entdecke neue Bereiche.
- Fahre mit dem Schwarzen Van durch die Straßen oder betrete ihn direkt über die Hecktüren.
- Nutze Dynamik, Deckung und Bewegung, um Bürgern und der Polizei auszuweichen.
- Erlebe Tageszeiten, Wetterwechsel und unterschiedliche Licht- und Sichtverhältnisse.
- Wähle zwischen Stadtkamera, Erkundung zu Fuß und First-Person-Ansicht im Van-Laderaum.

### Navigation mit voller Übersicht

Die große Karte zeigt das gesamte Straßennetz, Shops, Black-Market-Zugänge, Gullys, Wasserwege und die aktuelle Spielerposition. POIs lassen sich direkt für die Routenführung auswählen.

<p align="center">
  <img src="docs/screenshots/large-map.jpg" alt="Große Karte von Oakbridge" width="100%">
</p>

### Waffen und Nahkampf

Baue deine Ausrüstung nach und nach aus:

- **Baseballschläger** — erster Treffer wirft Gegner per Ragdoll um, der zweite Knockout.
- **Revolver** — langsamer, direkter Schuss mit Kopftreffer-Vorteil.
- **Pistole** — schneller als der Revolver mit Körper- und Kopftrefferlogik.
- **Schalldämpfer** — wird am Van Crafting-Table an die Pistole montiert.
- **Brecheisen** — öffnet verschlossene Privathäuser.
- **Schmuggel-Sneaker** — erhöhen das Lauftempo um 20 %.

Waffen mit Schussmechanik unterstützen Zielen, Trefferzonen, Knockback und passende Räumungseffekte.

### Schwarzer Van

- Betrete und verlasse den Van über eine klare Interaktion.
- Fahre durch die Stadt und verwende die Handbremse für engere Fahrmanöver.
- Nutze den Laderaum, Operationsliege und Van-Haken für Körpertransport.
- Fahre zum Hafen-Zugang und transportiere den Van direkt in den Schwarzmarkt.
- Kaufe am Kfz-Meister ein Frontstoßstangen-Upgrade mit Stahl-Zacken.

### Schwarzmarkt und Organe

Dr. Kroll kauft pro Bürger bis zu drei zufällig erzeugte Organe. Die Qualität hängt vom Wohlstand des Viertels ab: arme Gegenden liefern niedrigere, wohlhabendere Viertel höhere Qualitäten.

Im unterirdischen Schwarzmarkt befinden sich zusätzlich:

- Waffenhändler Viktor
- Organ-Kühllager
- Operationsliege und Werkzeuge
- Van-Garage und Hafen-Ausfahrt

### Geschäfte und Verbesserungen

- **Tankstellen** verkaufen Getränke, Snacks und Genussmittel mit kurzfristigen Effekten.
- **Waffengeschäft** erweitert deine Nahkampf- und Fernkampfoptionen.
- **Kfz-Meister** verbessert den Schwarzen Van.
- **Crafting-Table** baut Ausrüstung zusammen oder löst sie wieder.
- **Routen, Wegpunkte und Karte** helfen beim effizienten Erkunden.

### Polizei und Konsequenzen

Verdächtiges Verhalten wird von der Umgebung wahrgenommen. Polizisten prüfen Bewegungen und Treffer, können dich verfolgen und festnehmen oder ins Endscreen-System bringen. Die Westwaldzone ist als sichere Spawn- und Van-Zone geschützt.

### Wetter und Raumklang

- Automatisches Wetter mit Klar, Bewölkt, Regen, Starkregen, Nebel und Sturm.
- Tageszeiten vom Sonnenaufgang bis zur Spätnacht.
- Prozedural erzeugte Fahrzeug-, Waffen-, Ambiente- und Wettereffekte.
- Positionsabhängiger Raumklang und mehrere akustische Umgebungen.
- Oberflächenabhängige Schritte auf Asphalt, Gras, Holz, Beton und Metall.

---

## Steuerung

<p align="center">
  <img src="docs/screenshots/controls-help.jpg" alt="Steuerungsübersicht von Oakbridge" width="70%">
</p>

| Aktion | Standardtaste |
| --- | --- |
| Bewegen / fahren | `W` `A` `S` `D` |
| Sprint / Turbo | `Shift` |
| Ducken | `C` |
| Springen / Handbremse | `Leertaste` |
| Interagieren / Van | `E` |
| Schlagen / Schießen | `F` |
| Zielen | `Q` |
| Große Karte | `M` |
| Hilfe / Pause | `H` / `Esc` |
| Waffen und Items | `1` bis `5` |

Alle Tasten sind über das Einstellungsmenü frei belegbar. Kameraabstand, Empfindlichkeit, Follow-Kamera, Invertierung, Grafikqualität, Wetter, Zeitskalierung, HUD und Touch-Modus lassen sich separat anpassen.

---

## Technik

| Bereich | Technologie |
| --- | --- |
| UI | React 19 |
| Sprache | TypeScript |
| 3D | Three.js |
| Styling | Tailwind CSS 4 |
| Build | Vite 8 |
| Persistenz | Browser `localStorage` |
| Physik | Dynamische 3D-Szenen und Ragdoll-System |
| Audio | Vollständig prozedural erzeugte Soundeffekte |

---

## Lokal starten

**Voraussetzungen:** Node.js 20 oder neuer

```bash
npm install
npm run dev
```

Die Entwicklungsansicht läuft standardmäßig unter `http://localhost:3000`.

### Produktion bauen

```bash
npm run build
npm run lint
```

Das erzeugte Browser-Build liegt anschließend in `dist/`.

---

## GitHub Pages

Das Repository enthält einen GitHub Actions Workflow für die Veröffentlichung:

1. Änderungen auf den Branch `main` pushen.
2. Unter **Settings → Pages → Build and deployment** die Quelle auf **GitHub Actions** stellen.
3. Nach jedem Push baut und veröffentlicht die Action das aktuelle `dist/`-Verzeichnis.

Live: [kakteen.github.io/Organhaendler-simulator](https://kakteen.github.io/Organhaendler-simulator/)
