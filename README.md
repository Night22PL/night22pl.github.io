<div align="center">

# bib Lernmaterialien: AP1

**Interaktive Lernseiten für Teil 1 der Abschlussprüfung in den IT-Berufen**

![Made with AI](https://img.shields.io/badge/Inhalte-KI--generiert-blueviolet)
![Status](https://img.shields.io/badge/Status-inoffiziell-orange)
![Zweck](https://img.shields.io/badge/Zweck-nicht--kommerziell-green)

</div>

---

## Worum geht's?

Dieser Fork führt die [bib Lernmaterialien von Crafxi](https://github.com/Crafxi/bib_lernmaterial) als Vorbereitung auf die AP1 „Einrichten eines IT-gestützten Arbeitsplatzes“ weiter. Welche Themen wie viel Raum bekommen, richtet sich nach den Punkten in den neun AP1-Prüfungen von Herbst 2021 bis Herbst 2025.

> [!NOTE]
> Privates Projekt, kein offizielles Material des bib international college oder der IHK.

## Was gibt's hier?

| Pfad | Inhalt |
|---|---|
| `index.html` | Startseite mit Countdown und Lernstand |
| `ap1/plan.html` | Punkte je Thema und Prüfung, Lernplan, Prüfungsregeln |
| `ap1/*.html` | Neun Themenseiten mit Erklärung, Laboren, Aufgaben und Spickzettel |
| `ap1/simulation.html` | Zwei Übungsprüfungen mit 90 Minuten und 100 Punkten |
| `ap1/ap1.css`, `ap1/ap1.js` | Gemeinsames Design und Aufgabenlogik |
| `block3/` | Zwei Lernseiten von Crafxi zum Vertiefen, unverändert übernommen |

Alles ist statisches HTML ohne Build-Schritt. `index.html` lässt sich direkt im Browser öffnen. Punkte und Antworten bleiben im Browser gespeichert und werden nirgendwohin geschickt.

## Etwas ändern

- **Prüfungstermin:** Konstante `TERMIN` oben in `ap1/ap1.js`.
- **Neue Aufgabe:** Auf der Themenseite `<div data-ex="name"></div>` einfügen und die Aufgabe im `AP1.start`-Aufruf ergänzen. Es gibt die Typen `frei`, `rechnen`, `wahl`, `zuordnung` und `reihenfolge`.
- **Veröffentlichen:** Der Workflow in `.github/workflows/static.yml` lädt `main` auf GitHub Pages.

## Credits

Aufbau, Idee und die Seiten in `block3/` stammen von Angelo ([Crafxi](https://github.com/Crafxi)). Seine Props gehen an die **pbbf[a/s]25C** und **pbbf[S/V]25B** raus, für die Mitgestaltung dieses Projektes.

## Disclaimer

### Zu den KI-generierten Inhalten

Die Lernseiten sind ganz oder teilweise mit KI entstanden und wurden von mir nur eingeschränkt geprüft. Es können also Fehler drin sein, und ich übernehme keine Gewähr für Richtigkeit, Vollständigkeit oder Aktualität. Verlass dich bitte nicht blind darauf, sondern gleich wichtige Sachen immer mit den offiziellen Skripten, Folien und Vorlesungen ab. Die Seiten basieren teilweise auf Material aus dem Studium. Rechte Dritter an diesen Vorlagen bleiben davon unberührt.

### Zu den IHK-Prüfungen

Originalprüfungen der IHK (ZPA Nord-West) liegen nicht in diesem Repo und dürfen hier auch nicht hochgeladen werden: Ihre Vervielfältigung und Veröffentlichung ist untersagt. Ausgewertet wurden nur Themen und Punktzahlen. Alle Aufgaben auf den AP1-Seiten sind selbst geschrieben. Dass ein Thema oft drankam, heißt nicht, dass es wiederkommt.

### Nutzung auf eigene Verantwortung

Du nutzt alles hier auf eigene Verantwortung. Wenn du dich auf etwas verlässt und die Prüfung trotzdem schiefgeht, kann ich dafür leider nicht haften.

## Für Rechteinhaber

Falls etwas entfernt werden soll, bitte ein Issue in diesem Repo öffnen.
