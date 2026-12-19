# Haushalter

Ein ehrlicher Überblick über das anvertraute Geld, vor allem über die Barausgaben. Schwester-App von Henoch.

> Nun sucht man nicht mehr an den Haushaltern, denn daß sie treu erfunden werden. (1. Korinther 4,2)

Jeden Monat dieselbe Reihenfolge: zuerst geben, dann feste Kosten, dann Töpfe, dann zurücklegen. Alles bleibt auf dem Gerät (IndexedDB); keine Verbindung nach außen.

- App: https://haushalter.henoch.app/ (GitHub Pages, aus `main`; bis 19.12.2026 unter `cft5v9c8yf-stack.github.io/haushalter/`)
- Vorschau mit den Zahlen des Konzepts: https://claude.ai/artifact/JW1gmvTy9gvB2WT2nT2SCh
- Regeln und Arbeitsweise: [`CLAUDE.md`](CLAUDE.md)
- Offene Punkte: [`docs/backlog.md`](docs/backlog.md)

## Technik

React 18, TypeScript, Vite, `vite-plugin-pwa`, React Router, Dexie, Vitest mit `fake-indexeddb`. Schriften lokal (Literata, Source Sans 3).

```
npm ci
npx vitest run        # Tests (Rechenregeln: src/domain/rules.test.ts)
npm run build         # Typen prüfen und bauen
npm run build:demo    # Vorschau als eine Datei: dist-demo/haushalter-vorschau.html
node scripts/icons.mjs  # App-Symbol in allen Größen
```

Die Bibelworte prüft `src/content/verses.source.test.ts` gegen Luther 1912 (Paket `xmlbible-lut1912`, Pfad in `LUT1912_DIR`).
