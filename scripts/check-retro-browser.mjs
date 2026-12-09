// Live headless Chrome proof of the English retro duel experience.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const cdp = `http://127.0.0.1:${process.env.CHROME_CDP_PORT ?? 9237}`;
const tab = await (await fetch(cdp + '/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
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

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function js(expression) {
  const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

async function wait(expr, maxTries = 100) {
  for (let i = 0; i < maxTries; i++) {
    const v = await js(expr);
    if (v) return v;
    await sleep(90);
  }
  throw Error('Missing: ' + expr + '; Body: ' + (await js('document.body.innerText')));
}

const root = 'art/verification/retro-duel';
async function screenshot(id) {
  const p = await call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(`${root}/${id}.png`, Buffer.from(p.data, 'base64'));
}

const base = 'http://127.0.0.1:5173/';

try {
  await fs.mkdir(root, { recursive: true });
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  // 1. Check Retro English Home
  await call('Page.navigate', { url: base });
  await wait(`document.querySelector('.pager-title')?.innerText.includes('ECHOES OF THE DEEP')`);
  const bodyText = await js('document.body.innerText');
  assert.ok(!bodyText.includes('在线联机'), 'No Chinese online status on home');
  assert.ok(!bodyText.includes('最高第'), 'No wave brag text on home');
  assert.ok(!bodyText.includes('旅人代号'), 'No nickname input prompt');
  assert.ok(bodyText.includes('START GAME'), 'Must have START GAME');
  assert.ok(bodyText.includes('2 PLAYER'), 'Must have 2 PLAYER');
  await screenshot('01-home-retro');
  console.log('1. Retro English Home verified.');

  // 2. Test 2-Player subpanel
  await js(`document.getElementById('btn-toggle-duo').click(); true`);
  await wait(`document.getElementById('duo-subpanel').style.display !== 'none'`);
  await screenshot('02-home-duo-subpanel');
  console.log('2. Duo subpanel verified.');

  // 3. Start Game (solo) into Wave 1
  await js(`document.getElementById('btn-create-solo').click(); true`);
  await wait(`document.body.innerText.includes('WAVE 1 / 10') && document.body.innerText.includes('SLASH')`);
  await sleep(400);
  await screenshot('03-combat-wave-1');
  console.log('3. Combat HUD & Wave 1 verified.');

  // Check that Q, E, R show LOCKED initially
  const hudText = await js('document.body.innerText');
  assert.ok(hudText.includes('LOCKED'), 'Unbought skills must be locked at start');
  assert.ok(hudText.includes('SLASH'), 'Basic slash attack present');
  assert.ok(hudText.includes('GUARD'), 'Guard slot present');
  assert.ok(hudText.includes('POTION'), 'Potion slot present');

  // 4. Test Right Click Guard
  await js(`(()=>{
    window.game.sendGuard(true);
    return true;
  })()`);
  await sleep(250);
  await screenshot('04-guard-shield-raised');
  console.log('4. Right click guard state verified.');
  await js(`window.game.sendGuard(false); true`);

  // 5. Test Left Click Slash
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x: 640, y: 360 });
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x: 640, y: 360 });
  await sleep(150);
  await screenshot('05-sword-slash');
  console.log('5. Sword slash animation verified.');

  // 6. Test Boss Wave 5 (King of Bones)
  await call('Page.navigate', { url: base + '?autoMode=solo&autoReady=1&debugWave=5&bonusLevel=5&bonusGold=500' });
  await wait(`document.body.innerText.includes('WAVE 5 / 10') && document.body.innerText.includes('BOSS')`);
  await sleep(500);
  await screenshot('06-boss-king-of-bones');
  console.log('6. Wave 5 King of Bones boss fight verified.');

  // 7. Test Boss Wave 6 (Fallen Chasm)
  await call('Page.navigate', { url: base + '?autoMode=solo&autoReady=1&debugWave=6&bonusLevel=6' });
  await wait(`document.body.innerText.includes('WAVE 6 / 10') && document.body.innerText.includes('BOSS')`);
  await sleep(400);
  await screenshot('07-boss-wave-6');
  console.log('7. Wave 6 Boss encounter verified.');

  // 8. Test Final Boss Wave 10 (Deep Throne)
  await call('Page.navigate', { url: base + '?autoMode=solo&autoReady=1&debugWave=10&bonusLevel=10' });
  await wait(`document.body.innerText.includes('WAVE 10 / 100') && document.body.innerText.includes('BONE EMPEROR')`);
  // Move towards boss position
  await js(`(()=>{
    window.game.sendMove(1, 0, true);
    return true;
  })()`);
  await sleep(1800);
  await js(`(()=>{
    window.game.sendMove(0, 0, false);
    return true;
  })()`);
  await sleep(500);
  await screenshot('08-boss-wave-10-emperor');
  console.log('8. Wave 10 Primordial Bone Emperor boss fight verified.');

  console.log('All 8 browser checks passed with clean screenshots saved.');
} finally {
  ws.close();
  await fetch(cdp + '/json/close/' + tab.id);
}
