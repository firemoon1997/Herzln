♥️ Herzln – Kartenspiel Begleiter

Eine moderne, mobilfreundliche Web-App für das österreichische Kartenspiel Herzln (mit Schnapskarten) für 3 oder 4 Spieler.

Die gesamte App besteht aus einer einzigen, eigenständigen HTML-Datei – ohne externe Abhängigkeiten, komplett offline-fähig und ideal zum Hosten über GitHub Pages oder zum direkten Teilen im Freundeskreis.

✨ Features

👥 3 oder 4 Spieler: Frei wählbare Spielernamen, die automatisch gespeichert werden.

🃏 Automatische Geber-Anzeige: In der ersten Runde wird der Start-Geber frei gewählt; ab der zweiten Runde wechselt der Geber automatisch und sicher im Kreis.

🔢 Optionaler Punkte-Modus: Entweder komplett mit automatischer Punkteabrechnung oder im schlanken Modus (zeigt nur Geber & aktuelle Phase).

⚙️ Flexible Hausregeln: Alle Punktewerte pro Phase sowie die Aufteilung beim Unter ansetzen lassen sich in den Einstellungen beliebig anpassen und jederzeit auf den Standard zurücksetzen.

⚡ Schnelle Eingabe (Hold-to-Repeat): Durch Gedrückthalten der +- und −-Buttons zählen die Werte automatisch schneller hoch bzw. runter.

📊 Spieler-Statistiken: Ein Tipp auf einen Spielernamen im Punktestand oder Verlauf zeigt genau an, wie oft Stiche, Herzen, Ober, Herz König und welche Platzierungen beim Unter ansetzen erzielt wurden.

🏅 Abend-Awards: Automatische Auszeichnungen wie Herz-König-Magnet, Ober-Sammler, Herz-Brecher, Stich-Maschine, Unter-Legende und Glückspilz.

🏆 Ewige Bestenliste & Archiv: Abgeschlossene Spielabende lassen sich lokal im Browser speichern, vergleichen und jederzeit teilen.

📤 Ergebnis teilen: Erstellt per Knopfdruck eine fertige Zusammenfassung (Podium & Awards) für WhatsApp & Co.

📖 Integriertes Regelwerk: Komplette Herzln-Anleitung jederzeit direkt in der App abrufbar.

🌙 Dark Mode & 💡 Wake Lock: Augenschonender Abend-Modus und optionaler Schalter, damit sich das Handy-Display am Spieltisch nicht sperrt.

↩️ Rückgängig (Undo) & Auto-Save: Jede Eingabe wird automatisch im localStorage gesichert; die letzte Runde lässt sich jederzeit rückgängig machen.

🃏 Die 5 Phasen (Standardwertung)

Phase

Ziel

Standard-Wertung

Topf-Anteil

1. Stiche

Keine Stiche machen

−1 Pkt. pro Stich

8 Pkt. (4 Sp.) / 10 Pkt. (3 Sp.)

2. Herz

Keine Herz-Karten stechen

−1 Pkt. pro Herz

8 Pkt. (8 Karten)

3. Ober

Keine Ober stechen

−2 Pkt. pro Ober

8 Pkt. (4 Ober)

4. Herz König

Nicht den Herz König kassieren

−8 Pkt.

8 Pkt. (1 Karte)

5. Unter ansetzen

Handkarten zuerst ablegen

Pluspunkte nach Platz

+32 Pkt. (4 Sp.) / +34 Pkt. (3 Sp.)

Standard-Aufteilung beim Unter ansetzen

4 Spieler (32 Punkte): 1. Platz +15 · 2. Platz +10 · 3. Platz +5 · 4. Platz +2

3 Spieler (34 Punkte): 1. Platz +20 · 2. Platz +10 · 3. Platz +4

🚀 Nutzung & Hosting

Option 1: Über GitHub Pages (Empfohlen)

Stelle sicher, dass die Hauptdatei im Repository index.html heißt (falls sie noch herzl-app.html heißt, einfach umbenennen).

Gehe im Repository auf Settings → Pages.

Wähle unter Build and deployment → Source den Punkt Deploy from a branch und wähle den Branch main (/ (root)).

Nach ca. 1 Minute ist die App unter https://<dein-benutzername>.github.io/Herzln/ erreichbar.

Hinweis zur Privatsphäre: Die App enthält <meta name="robots" content="noindex, nofollow">, damit private Spielrunden nicht in Suchmaschinen indiziert werden.

Option 2: Als App auf dem Smartphone speichern

Android (Chrome): GitHub-Pages-Link in Chrome öffnen → Menü (⋮) → Zum Startbildschirm hinzufügen.

iPhone (Safari): Link in Safari öffnen → Teilen-Symbol → Zum Home-Bildschirm.

Option 3: Komplett lokal / offline

Einfach die HTML-Datei herunterladen und direkt im Browser öffnen – es wird weder ein Server noch eine Internetverbindung benötigt.

💾 Datenspeicherung

Alle Spielstände, Einstellungen und das Archiv werden ausschließlich lokal im Browser (localStorage) gespeichert. Es gibt kein Tracking, keine Cookies von Drittanbietern und keine Server-Übertragung.

🛠️ Technologie

Reines HTML5, CSS3 & Vanilla JavaScript (Single-File-Architektur)

Keine Frameworks, kein Build-Schritt, keine externen CDNs
