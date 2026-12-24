# Schuh-Stopp!

Schnelles Reaktionsspiel für 1 bis 4 Spieler an **einem** Tablet. Alle spielen gleichzeitig:
Figuren rufen „Ich bin klein, ich brauche kleine Schuhe!“, und wer zuerst den passenden Schuh
hinschiebt oder antippt, ist ihn los.

## Spielarten

| Spielart | Ziel |
| --- | --- |
| Stapelrennen | Den eigenen Schuhstapel als Erster leeren |
| Anziehparade | Figuren der Reihe nach anziehen: Socken, Schuhe, (Schal), Mütze |
| Schuhladen | Gemeinsam Kunden bedienen, bevor sie barfuß gehen |
| Schnapp den Schuh | Eine Figur, alle gleichzeitig: Wer ist schneller? |

- **Kinder** achten nur auf die Größe, **Erwachsene** auch auf die Farbe. Das geht je Platz, also auch gemischt.
- **Rechnen**: Figuren rufen Aufgaben, das Ergebnis ist die Schuhgröße (1 bis 6).
- **Fiese Wünsche** (nur reine Erwachsenenrunden): Große wollen kleine Schuhe, die Schriftfarbe lügt.
- **Grafikstile**: Bilderbuch, Pixel 1993, Bauhaus, Neonnacht.
- Freie Plätze kann der Computer übernehmen.

## Starten

Kein Build nötig, reines HTML, CSS und JavaScript.

```sh
python3 -m http.server 8000   # dann http://localhost:8000 öffnen
node --test                   # Regeltests
```

Von einer https-Adresse aus lässt sich das Spiel zum Startbildschirm hinzufügen und läuft danach auch offline.
Am Rechner spielen die Tasten 1 bis 6 die Karten, T tauscht, Esc pausiert.

## Veröffentlichen mit GitHub Pages

1. Den Stand nach `main` übernehmen.
2. Im Repo **Settings → Pages** öffnen, bei *Source* „Deploy from a branch“ wählen, dann Branch `main` und Ordner `/ (root)`, **Save**.
3. Nach ein bis zwei Minuten läuft das Spiel unter <https://detlev-funke.github.io/mathehausligretto/>.

Danach geht jede Änderung auf `main` von selbst online. Auf dem Tablet die Adresse öffnen und zum Startbildschirm hinzufügen:
iPad in Safari über *Teilen → Zum Home-Bildschirm*, Android in Chrome über das Menü.

## Aufbau

- `js/rules.js`: Regeln, Wünsche, Rechenaufgaben, deutsche Sätze (ohne Oberfläche, getestet)
- `js/art.js`: alle Grafiken als SVG und die vier Stile
- `js/game.js`: Spielablauf, Computergegner, Mehrfinger-Eingabe
- `js/menu.js`, `js/sound.js`: Startbildschirm, Klänge und Sprachausgabe
- `sw.js`: Offline-Speicher; bei neuen Dateien die Liste dort ergänzen

Schriften in `fonts/` stehen unter der SIL Open Font License.
