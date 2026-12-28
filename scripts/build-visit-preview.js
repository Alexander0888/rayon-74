import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { build } from 'vite';
import { shiftDay } from '../src/app/calendar.js';
import { decemberVisit, productHud } from '../src/content/fr.js';
import { sessionlessClient } from './localSupabase.js';

const [outputFile, ...extraProducts] = process.argv.slice(2);
if (!outputFile) throw new Error('Specify an output HTML file for the tour preview.');
const benchmark = extraProducts[0] === '--benchmark';
const december = benchmark || extraProducts[0] === '--decembre';
const startView = december && extraProducts[1]?.startsWith('--vue=') ? extraProducts[1].slice(6) : null;
if (startView !== null && !Object.hasOwn(decemberVisit.views, startView)) throw new Error('Unknown December viewpoint.');

async function previewData() {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = parseEnv(
    await readFile('.env.shared.local', 'utf8'),
  );
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname) || !key.startsWith('sb_publishable_')) {
    throw new Error('The preview requires a local Supabase URL and its publishable key.');
  }

  const guest = sessionlessClient(url, key);
  const keys = [...new Set([...Object.keys(productHud.products), ...extraProducts])];
  async function loadHud(product, end = null) {
    const { data, error } = await guest.rpc('get_demo_product_hud', { p_product: product, p_end_date: end });
    if (error || !data) throw new Error('Demo product unavailable: ' + product);
    return data;
  }

  return Object.fromEntries(await Promise.all(keys.map(async (product) => {
    const initial = await loadHud(product);
    const latest = initial.periodEnd === initial.today ? initial : await loadHud(product, initial.today);
    const windows = [latest];
    for (let end = shiftDay(latest.today, -30); latest.historyStart && end >= latest.historyStart; end = shiftDay(end, -30)) {
      windows.push(await loadHud(product, end));
    }
    windows.reverse();
    return [product, {
      ...latest,
      periodEnd: initial.periodEnd,
      orders: windows.flatMap(({ orders }) => orders),
      waste: windows.flatMap(({ waste }) => waste),
      orderDays: windows.flatMap(({ orderDays }) => orderDays),
      wasteDays: windows.flatMap(({ wasteDays }) => wasteDays),
    }];
  })));
}

const preview = december ? null : await previewData();
const route = benchmark ? '/visit/performance' :
  december ? '/visit/decembre' + (startView ? '?vue=' + startView : '') : '/visit/rayon';
const bundle = await build({
  mode: 'visit-preview',
  envDir: false,
  define: {
    __RAYON_HUD_PREVIEW__: JSON.stringify(preview),
    'import.meta.env.VITE_SUPABASE_URL': 'undefined',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': 'undefined',
    'import.meta.env.VITE_BENCHMARK_URL': 'undefined',
    'import.meta.env.VITE_BENCHMARK_PUBLISHABLE_KEY': 'undefined',
    'import.meta.env.VITE_BENCHMARK_CONTACT': 'undefined',
    'import.meta.env.VITE_BENCHMARK_RECIPIENTS': 'undefined',
  },
  build: {
    write: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const files = (Array.isArray(bundle) ? bundle : [bundle]).flatMap(({ output }) => output);
const html = files.find((file) => file.fileName === 'index.html')?.source;
const code = files.find((file) => file.type === 'chunk' && file.isEntry)?.code;
const css = files.find((file) => file.fileName.endsWith('.css'))?.source;
if (typeof html !== 'string' || !code || typeof css !== 'string' || files.length !== 3) {
  throw new Error('Expected one HTML page, one script, and one stylesheet for the offline preview.');
}

const standalone = html
  .replace(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/, () =>
    '<script>if (!location.hash) location.hash = "' + route + '"</script>\n<script type="module">' +
    code.replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>');
const path = resolve(outputFile);
await mkdir(dirname(path), { recursive: true });
await writeFile(path, standalone);
console.log('Preview saved to ' + path);
