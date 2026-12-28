#!/usr/bin/env node
/* Photograph pages the way visitors see them, and say what went wrong while they loaded.

     node scripts/look.cjs projects/nintendo-ds.html          one page, or several with spaces between them
     node scripts/look.cjs index.html --out /tmp/look         somewhere else than a new folder in /tmp

   Every page is opened four times (laptop and phone, light and dark), scrolled from top to bottom, and laid out screen
   beside screen, on more than one picture when the page is long. Open all of them and look.
   It reports script errors, files that didn't load, anything _headers blocks, and pages that scroll sideways.
   Needs Node 22 and Chrome or Chromium, and nothing else. It starts its own server and stops everything it started. */
'use strict';
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.dirname(__dirname), args = process.argv.slice(2), at = args.indexOf('--out');
const OUT = at >= 0 ? path.resolve(args.splice(at, 2)[1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'look-')), PAGES = args.length ? args : ['index.html'];
const LOOKS = [['laptop', 'light'], ['laptop', 'dark'], ['phone', 'light'], ['phone', 'dark']], SIZE = { laptop: [1440, 900, 3, 3], phone: [390, 844, 7, 2] };      // width, height, then screens in a row and rows on a picture
const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon', pdf: 'application/pdf', wasm: 'application/wasm', mp4: 'video/mp4' };
const wait = ms => new Promise(done => setTimeout(done, ms));

/* the site with its own headers, so what the live site would block is blocked here too */
const HEADERS = Object.fromEntries(fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n').map(l => /^  ([\w-]+): (.*)$/.exec(l)).filter(m => m && !/^Strict/.test(m[1])).map(m => [m[1], m[2]]));
const server = http.createServer((ask, answer) => {
  const file = path.join(ROOT, path.normalize(decodeURIComponent(ask.url.split('?')[0])));
  fs.readFile(file, (missing, body) => { answer.writeHead(missing ? 404 : 200, { ...HEADERS, 'Content-Type': TYPE[path.extname(file).slice(1)] || 'application/octet-stream' }); answer.end(missing ? '' : body); });
});

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'look-chrome-'));
let chrome;
function stop(code) { server.close(); if (chrome) chrome.kill('SIGKILL'); setTimeout(() => { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); process.exit(code); }, 300); }
const limit = setTimeout(() => { console.log('Stopped, this took more than three minutes.'); stop(1); }, 180000);

/* Chrome is told what to do over its own debugging connection */
async function start() {
  const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'], found = names.map(n => (process.env.PATH || '').split(':').map(d => path.join(d, n)).find(f => fs.existsSync(f))).find(Boolean);
  if (!found) throw new Error('Chrome or Chromium is needed to take the pictures.');
  chrome = spawn(found, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });      // the last one is a mouse
  const address = await new Promise((done, fail) => { let said = ''; chrome.stderr.on('data', d => { said += d; const m = /DevTools listening on (ws:\S+)/.exec(said); if (m) done(m[1]); }); chrome.on('exit', () => fail(new Error('Chrome did not start.'))); });
  const socket = new WebSocket(address), waiting = new Map(), hears = new Map(); let last = 0;
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  socket.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [done, fail] = waiting.get(m.id); waiting.delete(m.id); if (m.error) fail(new Error(m.error.message)); else done(m.result); } else if (hears.has(m.sessionId)) hears.get(m.sessionId)(m.method, m.params); };
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { const id = ++last; waiting.set(id, [done, fail]); socket.send(JSON.stringify({ id, method, params, sessionId })); });
  return async function open(hear) {                                       // a new tab, with nothing remembered from the others
    const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    if (hear) hears.set(sessionId, hear);
    const tell = (method, params) => send(method, params, sessionId);
    return { tell, run: async code => (await tell('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })).result.value, shoot: async more => (await tell('Page.captureScreenshot', { format: 'png', ...more })).data, close: () => send('Target.disposeBrowserContext', { browserContextId }) };
  };
}

async function look(open, port, page, device, theme) {
  const [w, h, row, rows] = SIZE[device], phone = device === 'phone', wrong = new Set();
  const tab = await open((what, p) => {
    if (what === 'Runtime.exceptionThrown') wrong.add('Script error: ' + (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text).split('\n')[0]);
    if (what === 'Runtime.consoleAPICalled' && /error|warning/.test(p.type)) wrong.add('Console: ' + p.args.map(a => a.value || a.description).join(' ').slice(0, 300));
    if (what === 'Log.entryAdded' && /error/.test(p.entry.level)) wrong.add((p.entry.text.slice(0, 170) + ' ' + (p.entry.url || '').replace(/^http:..127[^/]+/, '')).trim());
  });
  await Promise.all(['Page', 'Runtime', 'Log'].map(d => tab.tell(d + '.enable')));
  await tab.tell('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 3 : 1, mobile: phone });
  if (phone) { await tab.tell('Emulation.setTouchEmulationEnabled', { enabled: true }); await tab.tell('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' }); }
  await tab.tell('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await tab.tell('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('theme', '${theme}'); } catch (e) {}` });
  await tab.tell('Page.navigate', { url: `http://127.0.0.1:${port}/${page}` });
  for (let k = 0; k < 60 && await tab.run('document.readyState') !== 'complete'; k++) await wait(100);
  await tab.run('document.fonts.ready.then(() => 1)'); await wait(700);
  const shots = [], step = h - 70, tall = await tab.run('document.documentElement.scrollHeight'), screens = Math.max(1, Math.ceil((tall - h) / step) + 1);
  for (let k = 0; k < screens; k++) { await tab.run(`scrollTo(0, ${k * step})`); await wait(280); shots.push(await tab.shoot()); }
  const over = await tab.run('document.documentElement.scrollWidth - document.documentElement.clientWidth'); if (over > 0) wrong.add(`The page is ${over} pixels too wide, so it scrolls sideways.`);
  await tab.close();

  const files = [], each = Math.floor(2000 / Math.min(row, screens)), tall1 = Math.round((each - 8) * h / w) + 8;
  for (let k = 0; k < screens; k += row * rows) {
    const some = shots.slice(k, k + row * rows), sheet = await open(), file = path.join(OUT, `${path.basename(page, '.html')}-${device}-${theme}${k ? '-' + (k / row / rows + 1) : ''}.png`);
    await sheet.tell('Emulation.setDeviceMetricsOverride', { width: 2000, height: Math.ceil(some.length / row) * tall1, deviceScaleFactor: 1, mobile: false });
    const { frameTree } = await sheet.tell('Page.getFrameTree');
    await sheet.tell('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<body style="margin:0;background:#777;display:flex;flex-wrap:wrap;align-items:flex-start">${some.map(s => `<img style="width:${each - 8}px;margin:4px" src="data:image/png;base64,${s}">`).join('')}` });
    await sheet.run('Promise.all([...document.images].map(i => i.decode()))'); fs.writeFileSync(file, Buffer.from(await sheet.shoot(), 'base64')); await sheet.close(); files.push(file);
  }
  return { files, wrong: [...wrong], as: `${device} ${theme}` };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(done => server.listen(0, '127.0.0.1', done));
  const open = await start(), port = server.address().port; let bad = 0;
  for (const page of PAGES) {
    if (!fs.existsSync(path.join(ROOT, page))) throw new Error(`There is no ${page}. Give its place in the site, such as projects/nintendo-ds.html.`);
    console.log(page);
    const seen = await Promise.all(LOOKS.map(([device, theme]) => look(open, port, page, device, theme))), wrong = new Map();
    seen.forEach(one => { one.files.forEach(f => console.log('  ' + f)); one.wrong.forEach(t => wrong.set(t, [...wrong.get(t) || [], one.as])); });
    wrong.forEach((where, t) => { bad++; console.log(`  PROBLEM  ${t}${where.length < 4 ? '  (' + where.join(', ') + ')' : ''}`); });
  }
  clearTimeout(limit); console.log(bad ? `${bad} ${bad > 1 ? 'problems. Fix them' : 'problem. Fix it'}, then run this again.` : 'Nothing went wrong while loading. Now open the pictures and look at every one.'); stop(bad ? 1 : 0);
})().catch(e => { console.log(e.message || e); stop(1); });
