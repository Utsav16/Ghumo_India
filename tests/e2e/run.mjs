#!/usr/bin/env node
// Browser tests for the Ghumo app. Opens the built app (dist/index.html, from `npm run build`) from disk in headless
// Edge or Chrome, driven over a pipe (--remote-debugging-pipe), so no network port is opened. The app's real
// Content-Security-Policy stays on.
//   node tests/e2e/run.mjs              run the checks; screenshots go to tests/e2e/out/
//   node tests/e2e/run.mjs --firefox    also render the main screens in Firefox (tests/e2e/out/firefox/)
//   node tests/e2e/run.mjs --docs       also copy README screenshots to docs/screenshots/
//   GHUMO_BROWSER=<chrome/edge path>    GHUMO_FIREFOX=<firefox path>
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SCENARIOS, HELPERS, FIREFOX_SHOTS, DOCS_SHOTS } from './scenarios.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const OUT = path.join(here, 'out');
const DOCS = path.join(root, 'docs', 'screenshots');
const args = process.argv.slice(2);
const withFirefox = args.includes('--firefox');
const docsMode = args.includes('--docs');
const DIST = path.join(root, 'dist', 'index.html');
const APP = pathToFileURL(DIST).href;

function findBrowser() {
  const env = process.env.GHUMO_BROWSER;
  return (env ? [env] : [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  ]).find((p) => p && fs.existsSync(p));
}
function findFirefox() {
  return [process.env.GHUMO_FIREFOX, 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', '/Applications/Firefox.app/Contents/MacOS/firefox', '/usr/bin/firefox']
    .find((p) => p && fs.existsSync(p));
}

// ---------- a minimal DevTools-protocol client over the pipe ----------
class Browser {
  constructor(exe) {
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ghumo-e2e-'));
    this.proc = spawn(exe, [
      '--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + this.profile,
      '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
      '--disable-component-update', '--disable-features=Translate,msEdgeSidebarV2,EdgeCollections', '--hide-scrollbars', '--mute-audio',
      ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
      'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
    this.stderr = '';
    this.proc.stderr.on('data', (d) => { this.stderr = (this.stderr + d).slice(-4000); });
    this.out = this.proc.stdio[3];
    this.seq = 0;
    this.pending = new Map();
    this.listeners = new Set();
    let buf = Buffer.alloc(0);
    this.proc.stdio[4].on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      let i;
      while ((i = buf.indexOf(0)) >= 0) {
        const msg = JSON.parse(buf.subarray(0, i).toString('utf8'));
        buf = buf.subarray(i + 1);
        if (msg.id && this.pending.has(msg.id)) {
          const p = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(p.method + ': ' + msg.error.message)); else p.resolve(msg.result);
        } else for (const fn of this.listeners) fn(msg);
      }
    });
    this.closed = new Promise((r) => this.proc.on('exit', r));
  }
  send(method, params = {}, sessionId) {
    const id = ++this.seq;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    this.out.write(JSON.stringify(msg) + '\0');
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(method + ': no reply (browser stderr: ' + this.stderr.slice(-300) + ')')); }
      }, 60000);
    });
  }
  async page({ width, height, mobile, scale }) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    const S = (m, p) => this.send(m, p, sessionId);
    await S('Page.enable');
    await S('Runtime.enable');
    await S('Log.enable');
    await S('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale || 1, mobile: !!mobile });
    if (mobile) await S('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await S('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Kolkata' });
    await S('Page.addScriptToEvaluateOnNewDocument', { source: HELPERS });
    const page = { S, size: { width, height, mobile: !!mobile, scale: scale || 1 }, problems: [] };
    const fn = (m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        page.problems.push('exception: ' + ((d.exception && d.exception.description) || d.text));
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        page.problems.push('console.error: ' + m.params.args.map((a) => a.value || a.description || '').join(' '));
      } else if (m.method === 'Log.entryAdded' && /Content Security Policy|Refused to/i.test(m.params.entry.text)) {
        page.problems.push('CSP: ' + m.params.entry.text);
      }
    };
    this.listeners.add(fn);
    page.close = () => { this.listeners.delete(fn); return this.send('Target.closeTarget', { targetId }); };
    return page;
  }
  async close() {
    try { await this.send('Browser.close'); } catch (e) { this.proc.kill(); }
    await Promise.race([this.closed, new Promise((r) => setTimeout(r, 5000))]);
    try { fs.rmSync(this.profile, { recursive: true, force: true }); } catch (e) { /* the browser may still hold files */ }
  }
}

async function evaluate(page, source, arg) {
  const expression = '(' + source + ')(window.__T, ' + JSON.stringify(arg === undefined ? null : arg) + ')';
  const r = await page.S('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error((d.exception && (d.exception.description || d.exception.value)) || d.text);
  }
  return r.result.value;
}

// Wait for a freshly loaded copy of the app (window.__stale marks the copy that is being replaced).
async function waitForApp(page) {
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    try {
      const r = await page.S('Runtime.evaluate', {
        expression: '!window.__stale && !!document.querySelector(".tabs")', returnByValue: true,
      });
      if (r.result && r.result.value === true) return;
    } catch (e) { /* the page is between documents */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('the app did not start');
}
async function navigate(page, hash) {
  await page.S('Page.navigate', { url: APP + (hash || '') });
  await waitForApp(page);
}
// A full reload (changing only the #hash would not restart the app).
async function reloadTo(page, hash) {
  await page.S('Runtime.evaluate', { expression: 'window.__stale = true;' + (hash == null ? '' : ' location.hash = ' + JSON.stringify(hash) + ';') });
  await page.S('Page.reload', {});
  await waitForApp(page);
}

async function screenshot(page, name) {
  // Hide toasts while shooting (React owns their DOM, so only hide them), show every section that would rise in
  // on scrolling (as it ends up), and let animations that end finish.
  await evaluate(page, 'async (t) => { const b = document.getElementById("toasts"); if (b) b.style.visibility = "hidden"; '
    + 't.$$("[data-reveal]").forEach((el) => el.classList.add("is-in")); await t.sleep(50); await t.settle(); await t.sleep(150); }');
  const { data } = await page.S('Page.captureScreenshot', { format: 'png' });
  await evaluate(page, '(t) => { const b = document.getElementById("toasts"); if (b) b.style.visibility = ""; }');
  fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(data, 'base64'));
}

// The page as the browser would print it (print styles on), saved as a PDF next to the screenshots.
async function savePdf(page, name) {
  const { data } = await page.S('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(path.join(OUT, name + '.pdf'), Buffer.from(data, 'base64'));
  // The top of it as a picture too, to look at without a PDF viewer.
  await page.S('Emulation.setEmulatedMedia', { media: 'print' });
  try {
    const { cssContentSize: size } = await page.S('Page.getLayoutMetrics');
    const shot = await page.S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: Math.ceil(size.width), height: Math.min(2600, Math.ceil(size.height)), scale: 1 } });
    fs.writeFileSync(path.join(OUT, name + '-print.png'), Buffer.from(shot.data, 'base64'));
  } finally {
    await page.S('Emulation.setEmulatedMedia', { media: '' });
  }
}

async function runScenario(browser, sc) {
  const page = await browser.page(sc.viewport);
  const results = [];
  const notes = [];
  let failed = false;
  try {
    await navigate(page, (sc.query || '') + (sc.start || ''));
    await evaluate(page, '(t) => localStorage.clear()');
    await reloadTo(page, sc.start || '');
  } catch (e) {
    results.push({ title: 'open the app', ok: false, error: e.message });
    failed = true;
  }
  for (const step of sc.steps) {
    if (failed) { results.push({ title: step.title, skipped: true }); continue; }
    const t0 = Date.now();
    try {
      if (step.reload) await reloadTo(page, step.reload === true ? null : step.reload);
      if (step.run) {
        const value = await evaluate(page, step.run.toString(), step.arg);
        if (value && value.note) notes.push(step.title + ': ' + value.note);
      }
      if (step.shot) await screenshot(page, sc.name + '-' + step.shot);
      if (step.pdf) await savePdf(page, sc.name + '-' + step.pdf);
      results.push({ title: step.title, ok: true, ms: Date.now() - t0 });
    } catch (e) {
      failed = true;
      results.push({ title: step.title, ok: false, error: e.message.split('\n')[0] });
      try { await screenshot(page, sc.name + '--failed'); } catch (e2) { /* ignore */ }
    }
  }
  await page.close();
  return { name: sc.name, results, problems: page.problems, notes };
}

// Firefox: open the real app (scripts and CSP on) and take a screenshot once it has loaded.
function firefoxShots(ff) {
  const dir = path.join(OUT, 'firefox');
  fs.mkdirSync(dir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ghumo-ff-'));
  const made = [];
  for (const s of FIREFOX_SHOTS) {
    const png = path.join(dir, s.name + '.png');
    fs.rmSync(png, { force: true });
    // ?still: the screenshot is taken at the load event, so nothing may be mid-animation.
    spawnSync(ff, ['--headless', '--no-remote', '--profile', profile, '--window-size=' + s.size, '--screenshot', png, APP + '?still' + s.hash], { timeout: 90000, stdio: 'ignore' });
    if (fs.existsSync(png)) made.push(s.name);
  }
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  return made;
}

// ---------- main ----------
const exe = findBrowser();
if (!exe) { console.error('No Chrome or Edge found. Set GHUMO_BROWSER to the browser executable.'); process.exit(2); }
if (!fs.existsSync(DIST)) { console.error('dist/index.html is missing. Run "npm run build" first.'); process.exit(2); }
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
console.log('\nGhumo browser tests (' + path.basename(exe) + ')');
const browser = new Browser(exe);
const all = [];
try {
  await browser.send('Browser.getVersion');
  for (const sc of SCENARIOS) all.push(await runScenario(browser, sc));
} finally {
  await browser.close();
}
let passed = 0, failed = 0;
for (const s of all) {
  console.log('  ' + s.name);
  for (const r of s.results) {
    if (r.skipped) { console.log('    - ' + r.title + ' (skipped)'); continue; }
    if (r.ok) passed++; else failed++;
    console.log('    ' + (r.ok ? '✓ ' : '✗ ') + r.title + (r.ok ? '' : '\n        ' + r.error));
  }
  if (s.problems.length) { failed++; console.log('    ✗ page errors:\n        ' + s.problems.join('\n        ')); }
  for (const n of s.notes) console.log('    · ' + n);
}
if (withFirefox) {
  const ff = findFirefox();
  if (!ff) console.log('  Firefox not found; skipped the Firefox screenshots.');
  else {
    const made = firefoxShots(ff);
    console.log('  Firefox rendered ' + made.length + ' of ' + FIREFOX_SHOTS.length + ' screens → tests/e2e/out/firefox/');
    if (made.length < FIREFOX_SHOTS.length) failed++;
  }
}
if (docsMode) {
  fs.mkdirSync(DOCS, { recursive: true });
  for (const [from, to] of DOCS_SHOTS) {
    const src = path.join(OUT, from + '.png');
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DOCS, to + '.png'));
  }
  console.log('  README screenshots copied to docs/screenshots/');
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(all, null, 2));
console.log(`  ${passed} passed, ${failed} failed  ·  screenshots in tests/e2e/out/`);
process.exitCode = failed ? 1 : 0;
