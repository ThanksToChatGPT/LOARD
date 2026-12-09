// Genera .bpmn, los dibuja con bpmn-js en Edge sin ventana y deja SVG + PDF vectorial.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from './lib.mjs';
import * as D from './diagramas.mjs';

const OUT = resolve(process.argv[2] ?? 'out');
mkdirSync(OUT, { recursive: true });
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PROFILE = resolve('edgeprof');
const viewer = pathToFileURL(resolve('node_modules/bpmn-js/dist/bpmn-viewer.production.min.js')).href;
const only = process.argv.slice(3);

const nombres = { asIsCorte: 'bpmn-as-is-corte', asIsDossier: 'bpmn-as-is-dossier', toBeCorte: 'bpmn-to-be-corte', toBeSST: 'bpmn-to-be-sst', toBeDossier: 'bpmn-to-be-dossier' };

function edge(args) {
  return execFileSync(EDGE, ['--headless=new', '--disable-gpu', `--user-data-dir=${PROFILE}`, '--no-first-run', '--allow-file-access-from-files', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

for (const [key, file] of Object.entries(nombres)) {
  if (only.length && !only.includes(key)) continue;
  const { xml } = build(D[key]);
  writeFileSync(`${OUT}/${file}.bpmn`, xml, 'utf8');

  const html = `<!doctype html><meta charset="utf-8"><body><div id="c" style="width:2400px;height:1400px"></div>
<script src="${viewer}"></script>
<script>
const xml = ${JSON.stringify(xml)};
const v = new BpmnJS({ container: '#c', textRenderer: { defaultStyle: { fontFamily: 'Arial, sans-serif', fontSize: 14, lineHeight: 1.15 }, externalStyle: { fontSize: 13 } } });
v.importXML(xml).then(r => v.saveSVG()).then(({ svg }) => {
  document.body.innerHTML = '<pre id="out">' + btoa(unescape(encodeURIComponent(svg))) + '</pre>';
}).catch(e => { document.body.innerHTML = '<pre id="err">' + String(e && e.message || e) + (e.warnings ? JSON.stringify(e.warnings.map(w=>w.message)) : '') + '</pre>'; });
</script>`;
  const htmlPath = `${OUT}/_${file}.html`;
  writeFileSync(htmlPath, html, 'utf8');
  const dom = edge(['--virtual-time-budget=20000', '--dump-dom', pathToFileURL(htmlPath).href]);
  const err = dom.match(/<pre id="err">([\s\S]*?)<\/pre>/);
  if (err) { console.error(file, 'ERROR', err[1]); continue; }
  const m = dom.match(/<pre id="out">([^<]+)<\/pre>/);
  if (!m) { console.error(file, 'sin salida'); continue; }
  let svg = Buffer.from(m[1], 'base64').toString('utf8');
  writeFileSync(`${OUT}/${file}.svg`, svg, 'utf8');

  const w = Number(svg.match(/width="([\d.]+)"/)[1]);
  const h = Number(svg.match(/height="([\d.]+)"/)[1]);
  const page = `<!doctype html><meta charset="utf-8"><style>@page{size:${w}px ${h}px;margin:0}html,body{margin:0;padding:0}svg{display:block}</style>${svg}`;
  const pagePath = `${OUT}/_${file}-page.html`;
  writeFileSync(pagePath, page, 'utf8');
  edge([`--print-to-pdf=${OUT}/${file}.pdf`, '--no-pdf-header-footer', '--print-to-pdf-no-header', pathToFileURL(pagePath).href]);
  console.log(file, Math.round(w), 'x', Math.round(h));
}
