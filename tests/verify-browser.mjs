/**
 * Headless Browser Verification & Screenshot Evidence Generator (Zero External Dependencies)
 * Uses local static HTTP server + Microsoft Edge/Chrome via Chrome DevTools Protocol (CDP).
 * Run with: node tests/verify-browser.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const rootDir = path.resolve(import.meta.dirname, '..');
const screenshotsDir = path.join(rootDir, 'validation', 'screenshots');
fs.mkdirSync(screenshotsDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.png': 'image/png'
};

function findBrowser() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Edge or Chrome binary found.');
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || '/').split('?')[0];
      const safePath = path.normalize(reqUrl === '/' ? '/index.html' : reqUrl).replace(/^(\.\.[/\\])+/, '');
      const filePath = path.join(rootDir, safePath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function waitForDebugEndpoint(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch (_) {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for headless browser DevTools endpoint.');
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const consoleErrors = [];
    const pageErrors = [];

    ws.addEventListener('open', () => {
      resolve({
        consoleErrors,
        pageErrors,
        send(method, params = {}) {
          return new Promise((res, rej) => {
            const id = nextId++;
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          ws.close();
        }
      });
    });

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params.exceptionDetails?.text || 'Runtime exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
        consoleErrors.push(msg.params.entry.text);
      }
    });

    ws.addEventListener('error', reject);
  });
}

async function runScenario(cdp, baseUrl, logLines, cfg) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: cfg.width,
    height: cfg.height,
    deviceScaleFactor: 1,
    mobile: cfg.mobile || false
  });

  await cdp.send('Page.navigate', { url: `${baseUrl}${cfg.path}` });
  await new Promise((r) => setTimeout(r, 900));

  const evalRes = await cdp.send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      const feedback = document.getElementById('form-feedback-region')?.innerText || '';
      const lang = document.documentElement.getAttribute('lang');
      const hasSkip = Boolean(document.querySelector('.skip-link'));
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const scrollWidth = document.documentElement.scrollWidth;
      const innerWidth = window.innerWidth;
      const invalidCount = document.querySelectorAll('[aria-invalid="true"]').length;
      const bookingsCount = document.getElementById('bookings-count-pill')?.textContent || '0';
      const hasLandmarks = Boolean(document.querySelector('header')) &&
        Boolean(document.querySelector('nav')) &&
        Boolean(document.querySelector('main')) &&
        Boolean(document.querySelector('footer'));
      const fullHeight = Math.min(Math.max(document.documentElement.scrollHeight, ${cfg.height}), 2400);
      return { feedback, lang, hasSkip, overflow, scrollWidth, innerWidth, invalidCount, bookingsCount, hasLandmarks, fullHeight };
    })()`
  });

  const info = evalRes.result.value;
  assert.equal(info.lang, 'en', `${cfg.id}: missing lang=en`);
  assert.equal(info.hasSkip, true, `${cfg.id}: missing skip link`);
  assert.equal(info.hasLandmarks, true, `${cfg.id}: missing semantic landmarks`);
  assert.equal(info.overflow, false, `${cfg.id}: horizontal overflow detected (${info.scrollWidth}px > ${info.innerWidth}px)`);

  if (cfg.assert) {
    cfg.assert(info);
  }

  // Capture crisp full-page screenshot (capped reasonably for readability)
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: cfg.width,
    height: info.fullHeight,
    deviceScaleFactor: 1,
    mobile: cfg.mobile || false
  });
  await new Promise((r) => setTimeout(r, 250));

  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(screenshotsDir, cfg.file);
  fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));

  const line = `[PASS] ${cfg.id} (${cfg.width}x${cfg.height}) | scroll=${info.scrollWidth}/${info.innerWidth}px | invalid=${info.invalidCount} | bookings=${info.bookingsCount} | saved=${cfg.file}`;
  logLines.push(line);
  console.log(line);
}

async function main() {
  const browserPath = findBrowser();
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const debugPort = 9222 + Math.floor(Math.random() * 500);
  const userDataDir = path.join(os.tmpdir(), `swynex-edge-verify-${Date.now()}`);

  const proc = spawn(browserPath, [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: 'ignore' });

  const logLines = [
    'Swynex Curriculum V2 / Task 02 — Headless Browser Verification Log',
    `Timestamp: ${new Date().toISOString()}`,
    `Browser: ${path.basename(browserPath)}`,
    `Server: ${baseUrl}`,
    ''
  ];

  let cdp;
  try {
    const wsUrl = await waitForDebugEndpoint(debugPort);
    cdp = await createCdpClient(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    const scenarios = [
      {
        id: 'T01-normal-booking',
        path: '/pages/booking.html?case=t01&submit=1',
        width: 1280,
        height: 900,
        file: 'T01-normal-booking.png',
        assert(info) {
          assert.match(info.feedback, /Confirmed \(Simulated\)/i);
          assert.match(info.feedback, /SERVICE-0001/);
          assert.equal(info.bookingsCount, '1');
          assert.equal(info.invalidCount, 0);
        }
      },
      {
        id: 'T02a-empty-submission',
        path: '/pages/booking.html?case=t02_empty&submit=1',
        width: 1280,
        height: 900,
        file: 'T02a-empty-submission.png',
        assert(info) {
          assert.match(info.feedback, /6 issue\(s\) need attention/i);
          assert.equal(info.invalidCount, 6);
        }
      },
      {
        id: 'T02b-missing-fields',
        path: '/pages/booking.html?case=t02_missing&submit=1',
        width: 1280,
        height: 900,
        file: 'T02b-missing-fields.png',
        assert(info) {
          assert.match(info.feedback, /3 issue\(s\) need attention/i);
          assert.equal(info.invalidCount, 3);
        }
      },
      {
        id: 'T03-constraint-violations',
        path: '/pages/booking.html?case=t03_violation&submit=1',
        width: 1280,
        height: 900,
        file: 'T03-constraint-violations.png',
        assert(info) {
          assert.match(info.feedback, /5 issue\(s\) need attention/i);
          assert.equal(info.invalidCount, 5);
        }
      },
      {
        id: 'T04-catalog-mismatch',
        path: '/pages/booking.html?case=t04_mismatch&submit=1',
        width: 1280,
        height: 900,
        file: 'T04-catalog-mismatch.png',
        assert(info) {
          assert.match(info.feedback, /4 issue\(s\) need attention/i);
          assert.equal(info.invalidCount, 4);
        }
      },
      {
        id: 'T05-mobile-375px',
        path: '/pages/booking.html?case=t01',
        width: 375,
        height: 812,
        mobile: true,
        file: 'T05-mobile-375px.png'
      },
      {
        id: 'T05-tablet-768px',
        path: '/pages/booking.html?case=t01',
        width: 768,
        height: 1024,
        file: 'T05-tablet-768px.png'
      },
      {
        id: 'T06-duplicate-slot-conflict',
        path: '/pages/booking.html?case=t01&submit=1&duplicate=1',
        width: 1280,
        height: 900,
        file: 'T06-duplicate-slot-conflict.png',
        assert(info) {
          assert.match(info.feedback, /already booked in this session/i);
          assert.equal(info.bookingsCount, '1');
          assert.equal(info.invalidCount, 1);
        }
      }
    ];

    for (const s of scenarios) {
      await runScenario(cdp, baseUrl, logLines, s);
    }

    assert.equal(cdp.pageErrors.length, 0, `Page errors detected: ${cdp.pageErrors.join('; ')}`);
    assert.equal(cdp.consoleErrors.length, 0, `Console errors detected: ${cdp.consoleErrors.join('; ')}`);

    logLines.push('');
    logLines.push(`Console errors: ${cdp.consoleErrors.length}`);
    logLines.push(`Page runtime errors: ${cdp.pageErrors.length}`);
    logLines.push(`Total browser checks passed: ${scenarios.length}/${scenarios.length}`);

    fs.writeFileSync(path.join(rootDir, 'validation', 'verification-log.txt'), logLines.join('\n') + '\n');
    console.log(`\nDone: ${scenarios.length}/${scenarios.length} browser verification scenarios passed with 0 errors.`);
  } finally {
    if (cdp) cdp.close();
    proc.kill();
    server.close();
    await new Promise((r) => setTimeout(r, 800));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (_) {
      // Edge may briefly retain a lock on Windows; ignore cleanup error
    }
  }
}

main().catch((err) => {
  console.error('Browser verification failed:', err);
  process.exit(1);
});
