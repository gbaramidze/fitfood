// Renders the looping posts. node content/instagram/_src/loops.mjs [scene ...] [--still]
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../loops'), ROOT = path.join(HERE, '../../..');
const FPS = 30, MUSIC = path.join(HERE, 'music/lofi-sunny-cafe.mp3');
const V = n => path.join(ROOT, 'public/video', n + ' 9x16.mov');
// name, seconds, music start; footage loops list [file, start, length]
const LOOPS = {
  belt: { n: 1, s: 10, m: 8 }, levels: { n: 2, s: 9.8, m: 20 }, swap: { n: 3, s: 8, m: 32 }, day: { n: 4, s: 9, m: 44 }, clock: { n: 5, s: 8, m: 56 },
  cook: { n: 6, m: 68, v: [['Tuna Energy', .4, 1.2], ['Italian Balance', 2.4, .9], ['Tuna Energy', 4.4, 1.1], ['Tuna Energy', 5.75, .8], ['Italian Balance', 7.2, 1.1], ['hake royale', 12.4, .8], ['Tuna Energy', 8.6, .8], ['Tuna Energy', 9.55, .8], ['hake royale', 13.8, 1.2]] },
  mexican: { n: 7, m: 80, v: [['mexican balance', .5, 1.2], ['mexican balance', 2.6, 1.2], ['mexican balance', 4.6, 1.4], ['mexican balance', 7.6, 1.2], ['mexican balance', 10.2, 1.3], ['mexican balance', 17.5, 1.2], ['mexican balance', 19.2, 1.2]] },
  italian: { n: 8, m: 92, v: [['Italian Balance', 2.3, 1.1], ['Italian Balance', 4.2, 1.2], ['Italian Balance', 6.2, 1.2], ['Italian Balance', 8.2, .9], ['Italian Balance', 10.6, 1.3], ['Italian Balance', 13.2, 1.3], ['Italian Balance', 15.45, .55]] },
};
const args = process.argv.slice(2), still = args.includes('--still'), names = args.filter(a => !a.startsWith('--'));
const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
const tmp = mkdtempSync(path.join(tmpdir(), 'loops-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=9377', '--allow-file-access-from-files', '--hide-scrollbars', `--user-data-dir=${tmp}/u`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let page; for (let i = 0; i < 60 && !page; i++) { await sleep(250); try { page = (await (await fetch('http://127.0.0.1:9377/json')).json()).find(p => p.type === 'page'); } catch {} }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m.result ?? m); wait.delete(m.id); } };
const cdp = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = e => cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
const music = (start, d) => ['-ss', String(start), '-t', String(d), '-i', MUSIC, '-ss', String(start - .5), '-t', '0.5', '-i', MUSIC];
// the end of the bar fades into what stands just before its start, so the sound has no seam either
const seam = (a, b, d) => `[${a}:a]afade=t=out:st=${d - .5}:d=0.5:curve=qsin[x];[${b}:a]afade=t=in:d=0.5:curve=qsin,adelay=${Math.round((d - .5) * 1000)}:all=1[y];[x][y]amix=inputs=2:normalize=0[mx]`;
// one fixed gain to -14 LUFS (a moving gain would be heard at the seam)
const gain = (start, d) => { const r = spawnSync('ffmpeg', ['-hide_banner', ...music(start, d), '-filter_complex', seam(0, 1, d) + ';[mx]ebur128[o]', '-map', '[o]', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const I = +r.match(/Integrated loudness:\s+I:\s+(-?[\d.]+)/)[1]; return `;[mx]volume=${(-14 - I).toFixed(2)}dB,alimiter=limit=0.84:level=false[au]`; };
const enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart'];
try {
  for (const [name, c] of Object.entries(LOOPS)) {
    if (names.length && !names.includes(name)) continue;
    const out = path.join(OUT, `${c.n}-${name}.mp4`), dir = path.join(tmp, name); mkdirSync(dir, { recursive: true });
    await cdp('Emulation.setDefaultBackgroundColorOverride', c.v ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
    await cdp('Page.navigate', { url: pathToFileURL(path.join(HERE, 'loops.html')) + '?scene=' + name }); await sleep(1500); await js('window.ready'); await sleep(300);
    if (c.v) {
      writeFileSync(`${dir}/o.png`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      const d = +c.v.reduce((a, x) => a + x[2], 0).toFixed(2), n = c.v.length, inp = c.v.flatMap(x => ['-ss', String(x[1]), '-t', String(x[2]), '-i', V(x[0])]);
      // the dish name is burned into the lower part of the footage, so only the top 1600 px are used
      const vf = c.v.map((_, i) => `[${i}:v]crop=900:1600:90:0,scale=1080:1920:flags=lanczos,fps=${FPS},setsar=1,format=yuv420p[v${i}]`).join(';') + ';' + c.v.map((_, i) => `[v${i}]`).join('') + `concat=n=${n}:v=1[c];[c][${n}:v]overlay=format=auto[vo];` + seam(n + 1, n + 2, d) + gain(c.m, d);
      ff([...inp, '-i', `${dir}/o.png`, ...music(c.m, d), '-filter_complex', vf, '-map', '[vo]', '-map', '[au]', '-t', String(d), ...enc, out]);
    } else {
      const N = Math.round(c.s * FPS), list = still ? [0, .12, .24, .37, .5, .62, .75, .88, .97].map(x => Math.round(x * N)) : [...Array(N).keys()];
      for (const [k, i] of list.entries()) { await js(`window.seek(${i / N})`); writeFileSync(`${dir}/${String(k).padStart(4, '0')}.jpg`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 95 })).data, 'base64')); }
      if (still) ff(['-i', `${dir}/%04d.jpg`, '-vf', 'scale=270:-1,tile=9x1', '-frames:v', '1', path.join(process.env.STILLS, name + '.jpg')]);
      else ff(['-framerate', String(FPS), '-i', `${dir}/%04d.jpg`, ...music(c.m, c.s), '-filter_complex', seam(1, 2, c.s) + gain(c.m, c.s), '-map', '0:v', '-map', '[au]', '-t', String(c.s), ...enc, out]);
    }
    console.log(name, 'ok');
  }
} finally { ws.close(); chrome.kill(); await sleep(500); try { rmSync(tmp, { recursive: true, force: true }); } catch {} }
