/**
 * Packs the demo build (vite build --mode demo) into one self-contained HTML
 * file: CSS and JS inline, fonts as data URIs (woff2 only).
 * Output: dist-demo/haushalter-vorschau.html
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-demo';
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const cssHref = /<link rel="stylesheet"[^>]*href="\.\/([^"]+)"/.exec(html)?.[1];
const jsSrc = /<script type="module"[^>]*src="\.\/([^"]+)"/.exec(html)?.[1];
if (!cssHref || !jsSrc) throw new Error('Unexpected index.html shape');

let css = readFileSync(join(dir, cssHref), 'utf8');
css = css.replace(/,\s*url\([^)]*\.woff\)\s*format\("woff"\)/g, '');
css = css.replace(/url\(\/?\.?\/?(?:assets\/)?([^)]+\.woff2)\)/g, (_, f) => {
  const data = readFileSync(join(dir, 'assets', f.replace(/^.*\//, ''))).toString('base64');
  return `url(data:font/woff2;base64,${data})`;
});
// Code split into chunks would be loaded later from files that the single page lacks.
const chunks = readdirSync(join(dir, 'assets')).filter((f) => f.endsWith('.js'));
if (chunks.length > 1) throw new Error(`Demo must be one script, found ${chunks.join(', ')}`);
const js = readFileSync(join(dir, jsSrc), 'utf8').replace(/<\/script/gi, '<\\/script');
const themeScript = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

const out = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Haushalter – Vorschau</title>
<meta name="claude:search" content="Vorschau der App Haushalter, eines christlichen Haushaltsplaners mit Töpfen, festen Kosten, Sparzielen und Monatsabschluss. Man trägt Ausgaben ein, sieht die Woche und plant den nächsten Monat. Papierfarbener Grund, dunkelblau und gold, wie eine Handy-App. Auch: Budget-App, Haushaltsbuch, Umschlagmethode.">
<meta name="description" content="Treu verwalten, was anvertraut ist">
<script>${themeScript}</script>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script type="module">${js}</script>
</body>
</html>
`;
writeFileSync(join(dir, 'haushalter-vorschau.html'), out);
console.log(`${dir}/haushalter-vorschau.html ${(out.length / 1024).toFixed(0)} KB`);
