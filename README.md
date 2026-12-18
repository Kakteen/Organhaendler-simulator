# Oakbridge — Third-Person Browsergame

Ein stilisiertes 3D-Third-Person-Browsergame im Schedule-I-Look mit **React 19, TypeScript, Tailwind CSS v4, Vite 8 und Three.js**, das in der Kleinstadt **Oakbridge** mit sechs oberirdischen Bereichen, drei Flussbrücken, einem eigenen Schwarzen Van (inklusive begehbarem First-Person-Laderaum) und einem unterirdischen Kanalisationssystem spielt.

## Stadtteile & Bereiche
- **West-Waldstück**: Versteckte Waldlichtung mit Holzhütte und deinem fahrbaren Schwarzen Van (Spawnpunkt)
- **Marktplatz**: Altstadt, Marktbrunnen, Rathaus mit Uhrturm, Polizei-Station & Geschäfte
- **Pinehurst Motel**: West-Ausfahrt, Retro-Motel, Oak Diner, Tankstelle & Trailer-Park
- **Maple Heights**: Große Vorstadt-Siedlung mit zahlreichen Wohnhäusern, Gassen & Mini-Mart
- **Hafenviertel**: Oak-River Piers, Hafenkran, Container-Labyrinth sowie das **Schwarzmarkt-Lager** mit Garagen-Einfahrt direkt für deinen Van
- **Rustmill Yard**: Auto-Werkstatt, Alte Mühle, Wasserturm & Hinterhöfe
- **Kanalisation & Schwarzmarkt-Halle**: Erreichbar über die 3 Straßen-Gullys oder direkt per Van durch das Hafen-Gebäude — mit **Dr. Kroll (Organ-Ankauf)**, **Viktor (Waffenhändler)** und **Organ-Kühllager**

## Funktionen & Steuerung
- **Straßen-NPCs, Waffen & Ragdoll-Physik**: Über die untere **Item-Leiste (`1`–`4` + `5` Schalldämpfer)** wählst du Fäuste, Baseballschläger, langsamen Revolver oder Pistole (mit selbst montierbarem Schalldämpfer). Der erste Schlag mit dem Schläger wirft NPCs per Ragdoll-Physik um, bevor sie sich wieder aufrichten — erst der zweite Schlag schaltet sie aus. Van-Kollisionen schleudern Passanten je nach Geschwindigkeit ohne Schaden weg.
- **Schwarzer Van & First-Person-Laderaum**: Vorne einsteigen und durch das Hafen-Tor direkt in den Schwarzmarkt fahren; hinten über die Hecktüren in den schmalen Laderaum wechseln (First-Person) mit zentraler **Operationsliege** und Handwerker-Werkzeugen an den Wänden. Pro NPC lassen sich 3 zufällige Organe entnehmen.
- **Freie Tastenbelegung & Kamera**: Alle Tasten sowie Kamera-Follow, Empfindlichkeit, Abstand und Touch-Modus lassen sich im Steuerungsmenü (`Esc`) frei anpassen.

## Audio & Raumklang
- **Komplett procedural**: Alle Effekte werden zur Laufzeit synthetisiert (Noise-Resonanz, Modalfrequenzen, Waveshaper-Sättigung) — keine externen Sample-Dateien nötig.
- **Räumlich**: Positions-Panner mit Distanzabsorbierung und Luft-Tiefpass, dazu drei Convolver-Räume (Straße, Kanalisation, Innenraum) mit vorzeitigen Reflexionen.
- **Fahrzeug**: Mehr-Ebene-Motor (Verdichtung, Nocken, Auspuff, Reifen-/Roar-Schicht, Bremsen), Gangwechsel-Klapper, Overrun-Pops und Drift-/Brems-Screech mit drei Formanten.
- **Ambiente**: Stadtverkehr-Bed mit langen Schwankungen, Luftton, Tunnelbrummen und gelegentlichen Wasser-Tröpfchen; Regen hat Mittel-, Boden- und Hochton-Schichten.
- **Schritte**: Untergrundabhängig (Asphalt, Grass, Holz, Beton, Metall) mit Fers-/Vorfuß-Timing und Sprungkraft.

## GitHub Pages Deployment
Das Repository enthält `.github/workflows/deploy.yml` sowie `base: './'` in `vite.config.ts`:
1. Code auf `main` pushen.
2. Auf GitHub unter **Settings → Pages → Build and deployment** die Quelle auf **GitHub Actions** stellen.
3. Nach jedem Push baut die Action `dist/` und veröffentlicht das Browsergame automatisch.
