// Static layout test for the driving HUD. Loads index.html (the 3D bundle cannot run
// here: three.js is not installed), shows the HUD, applies the same display rules
// ui.ts applies for steering type and transmission, then measures real boxes.
const { chromium } = require('playwright');
const path = require('path');

const INDEX = process.argv[2] || path.join(__dirname, '..', 'index.html');
const VIEWPORTS = (process.env.VIEWPORTS || '640x360,740x360,800x360,851x393,915x412,960x540,1280x720,360x740,412x915')
  .split(',').map((s) => s.split('x').map(Number));
const COMBOS = [
  { steer: 'buttons', trans: 'auto' },
  { steer: 'buttons', trans: 'manual' },
  { steer: 'wheel', trans: 'auto' },
  { steer: 'wheel', trans: 'manual' },
];
const MIN_TARGET = 44;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  const page = await context.newPage();
  // No network here: abort everything except the local file (CDN importmap, fonts).
  await page.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));

  const results = [];
  for (const [w, h] of VIEWPORTS) {
    for (const combo of COMBOS) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('file://' + INDEX, { waitUntil: 'domcontentloaded' });
      const report = await page.evaluate(({ combo, MIN_TARGET }) => {
        const $ = (s) => document.querySelector(s);
        document.getElementById('title-overlay').style.display = 'none';
        document.getElementById('hud-overlay').style.display = 'block';
        // Same rules as ui.ts applySettingsToHud
        $('#steer-buttons-group').style.display = combo.steer === 'buttons' ? 'flex' : 'none';
        $('#touch-steering-wheel').style.display = combo.steer === 'wheel' ? 'flex' : 'none';
        $('#manual-gear-box').style.display = combo.trans === 'manual' ? 'flex' : 'none';
        $('#btn-clutch').style.display = combo.trans === 'manual' ? 'flex' : 'none';
        // Blocks that are the same in-game but hidden in this static page
        document.querySelectorAll('.ctx-btn').forEach((b) => (b.style.display = 'none'));

        const vw = window.innerWidth, vh = window.innerHeight;
        const visible = (el) => {
          if (!el) return false;
          for (let n = el; n && n !== document.body; n = n.parentElement) {
            const cs = getComputedStyle(n);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
          }
          return el.getBoundingClientRect().width > 0;
        };
        const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
        const overlap = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 0.5 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 0.5;

        // Top-level blocks of the bottom bar that the player uses
        const blockSel = ['.controls-left > .utility-row', '#steer-buttons-group', '#touch-steering-wheel', '.hud-dash', '.controls-right > .utility-row', '#manual-gear-box', '.pedals-row'];
        const blocks = blockSel.map((s) => ({ name: s, el: $(s) })).filter((b) => visible(b.el));
        const boxes = blocks.map((b) => ({ name: b.name, ...rect(b.el) }));

        const issues = [];
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          if (overlap(boxes[i], boxes[j])) issues.push(`overlap ${boxes[i].name} x ${boxes[j].name}`);
        }
        // Blocks vs the top HUD (route box, money, cam buttons)
        const topEls = [...document.querySelectorAll('.hud-top *')].filter((e) => visible(e) && e.children.length === 0);
        for (const b of boxes) for (const t of topEls) {
          if (overlap(b, rect(t))) { issues.push(`overlap ${b.name} x top:${(t.textContent || t.tagName).trim().slice(0, 18)}`); break; }
        }
        for (const b of boxes) {
          if (b.x < 0 || b.y < 0 || b.r > vw + 0.5 || b.b > vh + 0.5) issues.push(`offscreen ${b.name} (${Math.round(b.x)},${Math.round(b.y)})-(${Math.round(b.r)},${Math.round(b.b)}) in ${vw}x${vh}`);
        }
        // Individual buttons: visible, inside the bar, and large enough to press
        const btns = [...document.querySelectorAll('#hud-overlay .hud-bottom button, #touch-steering-wheel')].filter(visible);
        const small = [];
        for (const el of btns) {
          const r = rect(el);
          if (Math.min(r.w, r.h) < MIN_TARGET) small.push(`${el.id || el.className}:${Math.round(r.w)}x${Math.round(r.h)}`);
          if (r.x < 0 || r.r > vw + 0.5 || r.b > vh + 0.5) issues.push(`button offscreen ${el.id || el.className}`);
        }
        // Buttons overlapping each other inside the bar
        for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
          if (btns[i].contains(btns[j]) || btns[j].contains(btns[i])) continue;
          if (overlap(rect(btns[i]), rect(btns[j]))) issues.push(`button overlap ${btns[i].id || btns[i].className} x ${btns[j].id || btns[j].className}`);
        }
        const bar = rect($('.hud-bottom'));
        return { blocks: boxes.map((b) => `${b.name}:${Math.round(b.w)}x${Math.round(b.h)}`), barTop: Math.round(bar.y), issues, smallButtons: small };
      }, { combo, MIN_TARGET });
      results.push({ viewport: `${w}x${h}`, ...combo, ...report });
    }
  }
  await browser.close();

  let failing = 0;
  for (const r of results) {
    const bad = r.issues.length + r.smallButtons.length;
    if (bad) failing++;
    console.log(`${bad ? 'FAIL' : 'PASS'}  ${r.viewport.padEnd(10)} steer=${r.steer.padEnd(7)} trans=${r.trans.padEnd(6)} barTop=${r.barTop}`);
    for (const i of r.issues) console.log(`        - ${i}`);
    if (r.smallButtons.length) console.log(`        - small targets (<${MIN_TARGET}px): ${r.smallButtons.join(', ')}`);
  }
  console.log(`\n${results.length - failing}/${results.length} layouts clean`);
  if (process.env.VERBOSE) console.log(JSON.stringify(results, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
