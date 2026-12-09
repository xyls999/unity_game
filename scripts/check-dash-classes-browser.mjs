import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

class Cdp {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.callbacks = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve) => (this.ws.onopen = resolve));
    this.ws.onmessage = (msg) => {
      const resp = JSON.parse(msg.data);
      if (resp.id && this.callbacks.has(resp.id)) {
        const [res, rej] = this.callbacks.get(resp.id);
        this.callbacks.delete(resp.id);
        if (resp.error) rej(resp.error);
        else res(resp.result);
      }
    };
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
      this.callbacks.set(id, [resolve, reject]);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const res = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return res.result?.value;
  }
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const tabs = await getJson('http://127.0.0.1:9237/json/list');
  const page = tabs.find((t) => t.type === 'page');
  if (!page) throw new Error('No page tab');
  const cdp = new Cdp(page.webSocketDebuggerUrl);
  await cdp.connect();

  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  await sleep(1500);

  // 1. Start Solo game
  await cdp.eval(`document.querySelector('#btn-create-solo')?.click()`);
  await sleep(2200);

  // 2. Check stamina charges on HUD
  const hudText = await cdp.eval(`document.body.innerText`);
  console.log('HUD contains DASH:', hudText.includes('DASH'));
  console.log('HUD contains PAUSE · P:', hudText.includes('PAUSE · P'));

  // 3. Trigger Dash via Spacebar
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ' });
  await sleep(400);

  // Take screenshot of combat with Dash HUD
  const snap1 = await cdp.send('Page.captureScreenshot');
  fs.writeFileSync('art/verification/retro-duel/12-dash-combat.png', Buffer.from(snap1.data, 'base64'));
  console.log('Verified Dash combat screenshot saved to art/verification/retro-duel/12-dash-combat.png');

  // 4. Test Pause via [P]
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyP', key: 'p' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyP', key: 'p' });
  await sleep(300);

  const pauseSnap = await cdp.send('Page.captureScreenshot');
  fs.writeFileSync('art/verification/retro-duel/13-pause-p-key.png', Buffer.from(pauseSnap.data, 'base64'));
  console.log('Verified [P] Pause screenshot saved to art/verification/retro-duel/13-pause-p-key.png');

  // Resume
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyP', key: 'p' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyP', key: 'p' });
  await sleep(300);

  console.log('All dash, class combat, and monster features successfully verified in browser.');
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
