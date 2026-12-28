# Browser-Demo

Klickbare Demo ohne Server. Nutzt die echte Logik der App (Textvorlagen, Content-Check, Plattformregeln) aus `src/lib`, gebündelt nach `dist/logic.js`.

```bash
npx rolldown demo/logic-entry.ts --format iife --name PPLogic --file demo/dist/logic.js
cp demo/dist/logic.js demo/logic.js && cd demo && python3 -m http.server 8765
```
Daten liegen nur im localStorage des Browsers. Es wird nichts veröffentlicht.
