import { mkdir, readFile, writeFile } from 'node:fs/promises';

const dest = new URL('../dist/server/', import.meta.url);
await mkdir(dest, { recursive: true });
const sources = await Promise.all(['content','views','app'].map(name =>
  readFile(new URL('../src/' + name + '.mjs', import.meta.url), 'utf8')));
const files = [['site.css','text/css; charset=utf-8'],['site.js','application/javascript; charset=utf-8'],['forest.webp','image/webp']];
const mapped = await Promise.all(files.map(async ([name,type]) => [
  '/assets/' + name, [type, (await readFile(new URL('../public/assets/' + name, import.meta.url))).toString('base64')],
]));
const assetModule =
  'const siteAssetData = ' + JSON.stringify(Object.fromEntries(mapped)) + ';\n' +
  'function readSiteAsset(path) { const file = siteAssetData[path]; if (!file) return null; ' +
  'return {type: file[0], body: Uint8Array.from(atob(file[1]), value => value.charCodeAt(0))}; }\n' +
  'export default { fetch: makeApp(readSiteAsset) };\n';
await writeFile(new URL('index.js', dest), sources.map(source =>
  source.replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '')).join('\n') + assetModule);
