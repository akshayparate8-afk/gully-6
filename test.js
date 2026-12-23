// Run all parts at once:  for t in rules play challenge idle attack; do node test.js $t & done; wait
// Needs Playwright. Optional second argument: folder for screenshots.
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), http = require('http'), fs = require('fs'), { seal } = require('./seal.js');
const [, , part, shots] = process.argv;
const RAW = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
// Test copy only: opens up the private state and lets the bot tap. The 'attack' part uses the real file.
const OPENED = seal(RAW.replace(/\(\(\) => \{ 'use strict';.*PRIVATE-START.*\n/, '').replace(/\}\)\(\);.*PRIVATE-END/, '').replace('e => e.isTrusted', 'e => true'));
let browser, url; const errs = [];
const open = async (hash = '') => {
  const c = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url + hash); return p;
};
const shot = async (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
const ended = p => p.waitForSelector('#end:not([hidden])', { timeout: 60000 });
const bot = (p, err) => p.evaluate(err => { const f = () => {
  if (game && game.phase === 'bowl' && !game.swing && clock() - game.since >= currentBall().ms + INPUT_DELAY + err) {
    const d = currentBall(), free = [-8, -4, 0, 4, 8].find(x => x !== d.window && !d.fielders.some(q => q.x === x));
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: (free * P(0, 0, WALL).k + W / 2) * S, clientY: 600, cancelable: true })); }
  requestAnimationFrame(f); }; f(); }, err);

const SIX = '0000'.repeat(6);
const parts = {
  async rules() {
    const p = await open(), R = await p.evaluate(() => {
      const J = Rules.judge, T = Rules.TIMING, B = { line: 0, fielders: [{ x: 4, z: 20 }], window: -4 }, out = {};
      const g = T.perfect + 5, o = T.good + 5, e = T.okay + 5;
      out.cases = [J(B, 4, 0), J(B, -4, 0), J(B, 0, g), J(B, 4, g), J(B, 0, o), J(B, 4, -o), J(B, 2, e), J(B, 8, e), J(B, 0, null), J({ ...B, line: .3 }, 0, null)].map(r => r.code + r.how);
      const same = (a, b) => JSON.stringify(Rules.makeOver(a)) === JSON.stringify(Rules.makeOver(b));
      out.same = same(123, 123) && !same(123, 124); out.clear = true;
      for (let s = 0; s < 5000; s++) for (const d of Rules.makeOver(s)) if (d.fielders.some(f => f.x === d.window) || d.fielders.length > 3) out.clear = false;
      const taps = Rules.packTap(4, 0) + Rules.packTap(-9.5, -900) + '0000' + Rules.packTap(9.5, 900) + Rules.packTap(0, 61.7) + Rules.packTap(-3.33, -20);
      const link = Rules.encode({ seed: 4294967295, taps, name: 'A&b <i>', depth: 2 }); out.round = Rules.decode('#' + link); out.taps = taps;
      out.edits = [link.replace(taps, taps.slice(0, 20) + '0001'), link.replace('d=2', 'd=3'), link.replace('A%26b', 'Bob'), link.replace(/s=\w+/, 's=abc'), link.replace(/&k=.*/, '')].map(Rules.decode);
      // Correct checksum but impossible contents
      out.forged = ['zzzz'.repeat(6), '0000', 'x'.repeat(5000), '<b>'].map(t => Rules.decode(Rules.encode({ seed: 5, taps: t, name: 'x', depth: 1 })));
      out.bad = ['', '#v=3&s=zz', '#v=1&s=a&r=666666', '#v=2&s=1yujo11&t=10x00f4a1bt7048c1bt20f4b&n=Ravi&d=1&k=1', '#v=3&s=__proto__', '#%', '#' + 'a'.repeat(1e5)].map(Rules.decode);
      const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
      const over = (s, sd) => Rules.total(Rules.makeOver(s).map(d => J(d, [-8, -4, 0, 4, 8].find(x => x !== d.window && !d.fielders.some(f => f.x === x)), gauss() * sd).code).join(''));
      out.sim = [30, 60, 100, 150].map(sd => { const a = []; let ties = 0;
        for (let s = 0; s < 4000; s++) { const x = over(s, sd); a.push(x); ties += x === over(s, sd); }
        a.sort((x, y) => x - y); return { 'error sd ms': sd, p10: a[400], median: a[2000], p90: a[3600], 'ties %': Math.round(ties / 40) }; });
      return out; });
    assert.deepStrictEqual(R.cases, ['6six', 'Wwindow', '4four', '1stopped', '2gap', '0stopped', 'Wcaught', '1edge', 'Wbowled', '0missed']);
    assert.strictEqual(await p.evaluate(() => Rules.total('W0W146') + Rules.total('WWWWWW')), 11, 'wickets must cost nothing');
    assert(R.same && R.clear && R.bad.every(x => x === null));
    assert(R.edits.every(x => x === null) && R.forged.every(x => x === null));
    const { codes, ...rest } = R.round; assert(/^[01246W]{6}$/.test(codes)); assert.deepStrictEqual(rest, { seed: 4294967295, taps: R.taps, name: 'A&b <i>', depth: 2 }); console.table(R.sim);
  },
  async play() {   // first-time player: trial ball, six balls, share message
    const p = await open(); await bot(p, 0); await p.click('#play');
    await p.waitForFunction(() => game && game.index === 1 && game.phase === 'result' && clock() - game.since > 600); await shot(p, '1-hit');
    await ended(p); await p.fill('#name', 'Ravi <b>x');
    const m = await p.evaluate(() => ({ ...shareMessage(), codes: last.codes, again: Rules.replay(last.seed, last.taps), got: Rules.decode(shareMessage().link.split('#')[1]) })); assert.strictEqual(m.again, m.codes); assert.strictEqual(m.got.codes, m.codes); console.log(m.text);
    assert(/^[01246W]{6}$/.test(m.codes) && /[1246]/.test(m.codes)); assert.strictEqual((await open('#' + m.link.split('#')[1]) && 1), 1);
  },
  async challenge() {   // friend opens link, plays same balls, replies; no second try
    const p0 = await open(), hash = await p0.evaluate(SIX => '#' + Rules.encode({ seed: 777, taps: SIX, name: 'Ravi <b>x', depth: 1 }), SIX);
    const q = await open(hash); assert((await q.textContent('#startTitle')).includes('Ravi <b>x scored ' + await p0.evaluate(t => Rules.total(Rules.replay(777, t)), SIX)));
    await bot(q, 40); await q.click('#play'); await q.waitForFunction(() => game && game.index === 1 && game.phase === 'look' && clock() - game.since > 200); await shot(q, '2-chase');
    await ended(q); await shot(q, '3-compare'); assert.strictEqual(await q.evaluate(() => last.seed), 777);
    await q.reload(); assert(await q.isVisible('#end') && !(await q.isVisible('#start')));
    const reply = await q.evaluate(() => shareMessage().link);
    await p0.evaluate(t => store.set('played', [{ seed: 777, taps: t }]), SIX); await p0.goto(reply); await p0.reload(); assert(await p0.isVisible('#end'));
    await p0.click('#again'); assert(await p0.evaluate(() => !location.hash && !game.versus));
  },
  async attack() {   // the real, unmodified file
    assert.strictEqual(seal(RAW), RAW, 'index.html changed: run node seal.js');
    const p = await open();
    const names = ['Rules', 'game', 'last', 'store', 'swing', 'shareMessage'], peek = pg => pg.evaluate(`[${names.map(n => `typeof ${n} !== 'undefined'`)}].filter(Boolean).length`);
    const leaks = await peek(p);
    assert.strictEqual(leaks, 0);
    const c = await browser.newContext(), o = await c.newPage(); await o.route('**/*', r => r.fulfill({ contentType: 'text/html', body: OPENED })); await o.goto(url);
    assert.strictEqual(await peek(o), names.length, 'the check itself must be able to see leaks');
    // Injected script, inline handler, outside request and outside image must all be blocked
    const hit = await p.evaluate(async () => { const s = document.createElement('script'); s.textContent = 'window.hacked=1'; document.body.append(s);
      const d = document.createElement('div'); d.innerHTML = '<img src=x onerror="window.hacked=2">'; document.body.append(d);
      let net = 'blocked'; try { await fetch(location.href); net = 'allowed'; } catch {} await new Promise(r => setTimeout(r, 200)); return [window.hacked, net]; });
    assert.deepStrictEqual(hit, [undefined, 'blocked']);
    // Scripted taps are ignored: spam them for a whole innings, every ball must be a miss
    await p.evaluate(() => { const c = document.getElementById('c'); setInterval(() => c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 200, clientY: 600 })), 15); });
    await p.click('#play'); await ended(p);
    assert(/^[0W]{6}$/.test(await p.evaluate(() => [...document.querySelectorAll('#rows .ball')].map(e => e.textContent).join(''))));
    // Corrupted storage must not break the game
    await p.evaluate(() => { for (const [k, v] of Object.entries({ played: '{"a":1}', best: '"<b>"', name: '[1]', muted: '{' })) localStorage.setItem('gully6.' + k, v); });
    await p.reload(); assert(await p.isVisible('#start'));
  },
  async idle() {   // nobody taps; also small and wide screens, and pausing
    const p = await open(); await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(100); await shot(p, '4-small-start');
    await p.click('#play');
    await p.waitForFunction(() => game && game.index === 0); await shot(p, '5-small-play');
    const [a, b] = await p.evaluate(async () => { hiddenAt = performance.now(); const a = clock(); await new Promise(r => setTimeout(r, 300)); const b = clock(); lost += performance.now() - hiddenAt; hiddenAt = null; return [a, b]; });
    assert.strictEqual(a, b, 'clock must stop while hidden');
    await ended(p); assert(await p.evaluate(() => /^[0W]{6}$/.test(last.codes)));
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 320));
    await p.setViewportSize({ width: 1200, height: 750 }); await p.waitForTimeout(100); await shot(p, '6-desktop');
  },
};
(async () => {
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(part === 'attack' ? RAW : OPENED); }).listen(0);
  url = `http://localhost:${srv.address().port}/`; browser = await chromium.launch();
  await parts[part](); assert.deepStrictEqual(errs, []); console.log(part, 'PASSED'); await browser.close(); srv.close();
})().catch(e => { console.error(part, 'FAILED', e); process.exit(1); });
