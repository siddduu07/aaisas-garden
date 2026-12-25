import { build } from 'esbuild'; import fs from 'fs';
const OUT = process.argv[2] || 'docs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', loader: { '.bin': 'binary' }, write: false });
const font = 'data:font/woff2;base64,' + fs.readFileSync('node_modules/@fontsource/cormorant/files/cormorant-latin-500-italic.woff2', 'base64');
const html = fs.readFileSync('src/page.html', 'utf8').replace('__FONT__', () => font).replace('__APP__', () => r.outputFiles[0].text);
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(OUT + '/index.html', html); console.log(html.length, (html.match(/<!--/g) || []).length);
