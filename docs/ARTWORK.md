# Porträts und Tokens in Creature Forge 1.3.0

## Einrichtung für die Spielleitung

1. Aktiviere die gewünschten Paizo-Token-Module in der Welt.
2. Öffne in der Kreaturenvorschau **Bilder auswählen** und dann **Bildquellen und Automatik für diese Welt**.
3. Wähle die passenden Akteur-Kompendien, beispielsweise die drei Bestiarien, Monster Core, Monster Core 2 und Draconic Codex. Auch eigene NSC-Kompendien sind möglich. Eine leere Auswahl schaltet die Bildquellen ab.
4. Speichere die Auswahl. Die Automatik ist standardmäßig aktiv. Eine zuvor gespeicherte Deaktivierung bleibt erhalten.

Creature Forge verwendet die Bilder, die Foundry für den jeweiligen Kompendiumseintrag bereitstellt. Zusätzliche Varianten ohne zugeordneten Akteur erscheinen nicht in der Liste. Das Modul enthält keine Paizo-Bilder.

## Auswahl und Vorschau

Die Automatik berücksichtigt bis zu zwölf passende Kandidaten. Ein exakter Name kann auch eine abweichende Kategorie überstimmen. Ansonsten zählen Kategorie, Untertyp und Merkmale sowie Größe und Stufe. Ohne passenden Treffer bleibt das Standardbild erhalten.

Über **Porträt und Token vergrößern** kannst du beide Bilddateien vor der Auswahl prüfen. Die Darstellung auf der Szene kann durch dynamische Ringe abweichen. Ein Klick auf das Bildpaar im Auswahldialog übernimmt es. Die manuelle Auswahl bleibt beim Neuwürfeln einzelner Bereiche erhalten. Eine neue Generierung oder ein vollständiger Neuwurf setzt sie zurück.

**Weltvorgabe verwenden** reaktiviert die gespeicherte Regel für diese Kreatur. **Standardbild verwenden** überspringt die Bilder für die aktuelle Kreatur. Beim Erstellen werden Bildpfade, Skalierung und gegebenenfalls das Ringmotiv übernommen. Statistik und Tokengröße stammen aus der generierten Kreatur. Blueprint-Exporte enthalten keine Bilder.

## Technische Prüfung

242 automatisierte Tests bestanden. 95 JavaScript-Dateien wurden syntaktisch geprüft. Der Test lässt sich im Modulverzeichnis mit `node --test tests/*.test.js` wiederholen.

Mit `node tools/benchmark-artwork.mjs` werden fünf simulierte Kompendien mit je 2.000 NSC durchsucht. Nach fünf Aufwärmdurchläufen folgen 30 Messungen für dieselbe Kreatur. Die Anzahl der Dokumentabrufe umfasst alle 35 Durchläufe. Gemessen wurde unter Node 24.13.0 ohne Netzwerk, Foundry oder Bilddekodierung.

| Messwert | dev.2 | rc.1 |
| --- | ---: | ---: |
| Indexabrufe | 5 | 5 |
| Dokumentabrufe | 35 | 1 |
| Automatische Auswahl im Median | 5,93 ms | 0,80 ms |
| Manuelle Suche im Median | 2,53 ms | 2,82 ms |

Der Editor hält bis zu 96 Bildpaare im Speicher. Bei Änderungen am Inhalt eines Kompendiums die Bildquellen erneut speichern, um die Daten zu aktualisieren. Die manuelle Suche wird beim Seitenwechsel für denselben Suchbegriff wiederverwendet.

## Funktionscheck in Foundry zum Nachprüfen

- Einen Drachen generieren, das Paar vergrößern und den erstellten Akteur samt Token auf der Szene vergleichen.
- Ein anderes Paar wählen, nur die Fähigkeiten neu würfeln und die Auswahl prüfen.
- Die verwendete Quelle abwählen und speichern. Der bisherige Vorschlag aus dieser Quelle darf nicht mehr übernommen werden.
