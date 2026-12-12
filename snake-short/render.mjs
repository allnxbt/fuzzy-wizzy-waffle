// Render the three.js scene frame-by-frame (deterministic time) and pipe JPEGs into ffmpeg.
// usage: node render.mjs            -> build/video.mp4 (silent)
//        node render.mjs --stills 1,5,12   -> build/still_<t>.jpg
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const FPS = 30, ROOT = path.dirname(new URL(import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  try {
    const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(await readFile(p));
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const epArg = process.argv.indexOf('--ep'), EP = epArg > 0 ? process.argv[epArg + 1] : null;
const OUT = EP ? `${ROOT}/ep/${EP}` : `${ROOT}/build`;
const url = `http://localhost:${server.address().port}/index.html?render${EP ? '&ep=' + EP : ''}`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.error('[page error]', e.message));
await page.goto(url);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await page.evaluate(async () => { await document.fonts.load('600 80px Poppins'); await document.fonts.load('700 78px Poppins'); await document.fonts.ready; });
const duration = await page.evaluate(() => window.DURATION);

const grab = async t => Buffer.from((await page.evaluate(t => window.frameAt(t), t)).split(',')[1], 'base64');

const si = process.argv.indexOf('--stills');
if (si > 0) {
  for (const t of process.argv[si + 1].split(',').map(Number)) writeFileSync(`${OUT}/still_${t}.jpg`, await grab(t));
} else {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', `${OUT}/video.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.ceil(duration * FPS);
  for (let i = 0; i < n; i++) {
    const buf = await grab(i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 0) console.log(`frame ${i}/${n}`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log('wrote ' + OUT + '/video.mp4', duration.toFixed(2) + 's');
}
await browser.close(); server.close();
