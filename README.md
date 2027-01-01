# FloLiEm

Private Beikost- und Baby-App für den Homescreen.

Hier liegt nur das Programm. Einträge stehen auf dem Handy und in einem getrennten, privaten Projekt.

| Datei | Inhalt |
|---|---|
| `app.js`, `stil.css` | Oberfläche |
| `schlaf.js` | Schlafmodell und Vorhersage |
| `weinen.js` | Klanganalyse und Einordnung beim Weinen |
| `sync.js` | Speicher auf dem Handy und Abgleich mit dem privaten Projekt |
| `daten.js` | WHO-Wachstumskurven, Lebensmittel (BLS 4.0), Gläschen laut Etikett |
| `rezepte.js` | Rezepte nach Alter |
| `sw.js` | Start ohne Internet |
| `p/` | Papierbilder |

Verwendet number-flow und jsPDF (beide MIT). Bedienideen nach Sonner, shadcn/ui und Magic UI, dafür eigener Code ohne React.

Die Kennzahlen in `weinen.js` sind aus donateacry-corpus (ODbL 1.0, github.com/gveres/donateacry-corpus), ESC-50 (CC BY-NC 3.0, K. J. Piczak) und dem Free Spoken Digit Dataset (CC BY-SA 4.0) berechnet. Aufnahmen sind nicht enthalten.

Kein Ersatz für ärztlichen Rat.
