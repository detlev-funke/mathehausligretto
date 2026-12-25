# Schuh-Stopp!

Schnelles Reaktionsspiel für 1 bis 6 Spieler an **einem** Tablet oder bis zu 8 online, jeder am eigenen Gerät. Alle spielen gleichzeitig:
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

## Online spielen

Unter „Online“ einen Raum öffnen und Link, QR-Code oder den fünfstelligen Raumcode weitergeben. Bis zu acht Geräte, freie Plätze füllt der Computer.

- **Ohne eigenen Server:** Alles läuft über öffentliche [Nostr](https://nostr.com)-Relays, verschlüsselt mit einem Schlüssel aus dem Raumcode. Klappt zusätzlich eine direkte Verbindung zwischen Gast und Gastgeber (WebRTC), wird sie genutzt, weil sie schneller ist. Dafür können Gast und Gastgeber technisch gegenseitig ihre IP-Adresse sehen, Gäste untereinander nicht.
- **Gastgeber entscheidet:** Nur sein Gerät rechnet (`js/game.js`), Gäste schicken Züge und bekommen den Zustand. Seine eigenen Züge werden um die Laufzeit der Gäste verzögert, damit er keinen Vorteil hat.
- **Abbrüche:** Verliert ein Gast die Verbindung, vertritt ihn der Computer, bis er zurückkommt. Schließt der Gastgeber die Seite, ist der Raum weg.
- **Robust:** Jedes Paket geht über drei Relays. Doppelte werden verworfen, fehlende nachgefordert, tote oder bremsende Relays gewechselt. Die Relay-Liste steht oben in `js/link.js`.
- **Grenze:** Der Gastgeber muss das Spiel im Vordergrund offen halten, denn Handys frieren Seiten im Hintergrund ein.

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
- `js/link.js`: Verbindung über Nostr-Relays, dazu WebRTC als Abkürzung
- `js/room.js`: Online-Raum, Lobby-Logik, Wiederverbinden
- `js/vendor/`: @noble/secp256k1 3.3.0 (MIT, Signaturen für Nostr, mit esbuild gebündelt) und qrcode-generator 2.0.4 (MIT)
- `sw.js`: Offline-Speicher; bei neuen Dateien die Liste dort ergänzen

Schriften in `fonts/` stehen unter der SIL Open Font License.
