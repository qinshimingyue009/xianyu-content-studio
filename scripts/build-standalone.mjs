#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUTPUT = path.resolve(ROOT, '..', 'xianyu-content-studio-windows.html');

function escapeScriptSource(source) {
  return source.replace(/<\/script/gi, '<\\/script');
}

async function dataUri(relativePath, mime) {
  const data = await fs.readFile(path.join(PUBLIC_DIR, relativePath));
  return `data:${mime};base64,${data.toString('base64')}`;
}

async function main() {
  const [html, css, app, htmlToImage, jszip, pdfjs, pdfWorker, stylesRaw, sampleMain] = await Promise.all([
    fs.readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'styles.css'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'app.js'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'vendor/html-to-image.js'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'vendor/jszip.min.js'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'vendor/pdf.min.js'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'vendor/pdf.worker.min.js')),
    fs.readFile(path.join(PUBLIC_DIR, 'data/styles.json'), 'utf8'),
    fs.readFile(path.join(PUBLIC_DIR, 'assets/samples/xianyu-main.jpg')),
  ]);

  const styles = JSON.parse(stylesRaw);
  for (const style of styles.styles) {
    style.thumbnail = await dataUri(style.thumbnail, 'image/jpeg');
  }

  const inlineData = `
<script>
window.__XIANYU_STANDALONE__ = true;
window.__XIANYU_STYLES__ = ${JSON.stringify(styles).replace(/<\/script/gi, '<\\/script')};
window.__XIANYU_SAMPLE_MAIN__ = ${JSON.stringify(`data:image/jpeg;base64,${sampleMain.toString('base64')}`)};
window.__PDF_WORKER_BASE64__ = ${JSON.stringify(pdfWorker.toString('base64'))};
<\/script>
`.trim();

  let bundled = html
    .replace('<title>闲鱼内容工作台</title>', '<title>闲鱼内容工作台 · Windows 单文件版</title>')
    .replace('  <link rel="stylesheet" href="styles.css">', `  <style>\n${css}\n  </style>`)
    .replace(/  <script defer src="vendor\/html-to-image\.js"><\/script>\n/, '')
    .replace(/  <script defer src="vendor\/jszip\.min\.js"><\/script>\n/, '')
    .replace(/  <script defer src="vendor\/pdf\.min\.js"><\/script>\n/, '')
    .replace(/  <script defer src="app\.js"><\/script>\n/, '');

  const scripts = [
    inlineData,
    `<script>${escapeScriptSource(pdfjs)}</script>`,
    `<script>${escapeScriptSource(htmlToImage)}</script>`,
    `<script>${escapeScriptSource(jszip)}</script>`,
    `<script>${escapeScriptSource(app)}</script>`,
  ].join('\n');

  bundled = bundled.replace('</body>', `${scripts}\n</body>`);
  await fs.writeFile(OUTPUT, bundled, 'utf8');
  const stat = await fs.stat(OUTPUT);
  console.log(JSON.stringify({
    output: OUTPUT,
    bytes: stat.size,
    styles: styles.styles.length,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
