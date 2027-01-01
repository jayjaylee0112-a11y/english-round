// node build.mjs          -> game.js (minified, what the site uses) + dev/ (readable copy for the tests)
// node build.mjs --bump   -> the same, and raises the cache version in sw.js so that players get the new files
import { build } from 'esbuild';
import fs from 'node:fs';
if (process.argv.includes('--bump')) { let n; fs.writeFileSync('sw.js', fs.readFileSync('sw.js', 'utf8').replace(/jinji-v(\d+)/g, (_, v) => 'jinji-v' + (n = +v + 1))); console.log('cache version', n); }
const ver = /jinji-v(\d+)/.exec(fs.readFileSync('sw.js', 'utf8'))[1];   // shown in the menu and in the feedback text
const o = { entryPoints: ['src/main.js'], bundle: true, format: 'iife', target: 'es2020', logLevel: 'warning', define: { VERSION: `"${ver}"` } };
await build({ ...o, outfile: 'game.js', minify: true });
fs.mkdirSync('dev', { recursive: true }); for (const f of ['index.html', 'sw.js', 'manifest.json']) fs.copyFileSync(f, 'dev/' + f);
if (!fs.existsSync('dev/assets')) fs.symlinkSync(fs.realpathSync('assets'), 'dev/assets', 'junction');
await build({ ...o, outfile: 'dev/game.js' });
console.log('built');
