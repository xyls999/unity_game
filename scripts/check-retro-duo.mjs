// Headless verification of two-player retro co-op
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const cdp = `http://127.0.0.1:${process.env.CHROME_CDP_PORT ?? 9237}`;
const tabs = [];

async function makeTab() {
  const t = await (await fetch(cdp + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let seq = 0;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return;
    const p = pending.get(m.id);
    pending.delete(m.id);
    if (p) (m.error ? p[1] : p[0])(m.error ?? m.result);
  };
  const call = (method, params = {}) =>
    new Promise((ok, bad) => {
      pending.set(++seq, [ok, bad]);
      ws.send(JSON.stringify({ id: seq, method, params }));
    });
  const js = async (expr) => {
    const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const wait = async (expr, tries = 100) => {
    for (let i = 0; i < tries; i++) {
      const v = await js(expr);
      if (v) return v;
      await sleep(100);
    }
    throw Error('Timed out waiting for ' + expr + '; body: ' + (await js('document.body.innerText')));
  };
  tabs.push({ t, ws, call, js, wait });
  return tabs[tabs.length - 1];
}

const base = 'http://127.0.0.1:5173/';

try {
  const c1 = await makeTab();
  const c2 = await makeTab();

  // Client 1: Open, toggle 2-player, create room
  await c1.call('Page.navigate', { url: base });
  await c1.wait(`document.getElementById('btn-toggle-duo')`);
  await c1.js(`document.getElementById('btn-toggle-duo').click(); true`);
  await c1.wait(`document.getElementById('btn-create-duo')`);
  await c1.js(`document.getElementById('btn-create-duo').click(); true`);
  await c1.wait(`document.body.innerText.includes('ROOM CODE:')`);

  const codeMatch = await c1.js(`document.body.innerText.match(/ROOM CODE:\\s*([A-Z0-9]{6})/)?.[1]`);
  assert.ok(codeMatch, 'Client 1 should obtain 6-character room code');
  console.log('Client 1 created duo room with code:', codeMatch);

  // Client 2: Open, toggle 2-player, input code, join
  await c2.call('Page.navigate', { url: base });
  await c2.wait(`document.getElementById('btn-toggle-duo')`);
  await c2.js(`document.getElementById('btn-toggle-duo').click(); true`);
  await c2.wait(`document.getElementById('input-room-code')`);
  await c2.js(`
    document.getElementById('input-room-code').value = ${JSON.stringify(codeMatch)};
    document.getElementById('btn-join-code').click();
    true
  `);

  // Both clients see each other in lobby
  await c1.wait(`document.body.innerText.includes('P2: KNIGHT')`);
  await c2.wait(`document.body.innerText.includes('P2: KNIGHT')`);
  console.log('Both players joined co-op lobby.');

  // Ready up both
  await c2.js(`document.getElementById('btn-ready').click(); true`);
  await c1.js(`document.getElementById('btn-ready').click(); true`);

  // Both transition to playing
  await c1.wait(`document.body.innerText.includes('WAVE 1 / 10')`);
  await c2.wait(`document.body.innerText.includes('WAVE 1 / 10')`);
  console.log('Both players entered game simultaneously!');

  const img1 = await c1.call('Page.captureScreenshot', { format: 'png' });
  const img2 = await c2.call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile('art/verification/retro-duel/09-duo-p1.png', Buffer.from(img1.data, 'base64'));
  await fs.writeFile('art/verification/retro-duel/10-duo-p2.png', Buffer.from(img2.data, 'base64'));

  console.log('Dual player verification succeeded, screenshots saved.');
} finally {
  for (const { t, ws } of tabs) {
    ws.close();
    await fetch(cdp + '/json/close/' + t.id);
  }
}
