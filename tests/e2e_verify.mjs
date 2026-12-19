import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const DIST = path.resolve('dist');
const OUT = path.resolve('artifacts/screenshots');
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(4179, '127.0.0.1', resolve));
console.log('Serving dist/ on http://127.0.0.1:4179');

const errors = [];
const failedReqs = [];

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader'],
});

try {
  // === DESKTOP 1280x720 ===
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`CONSOLE_ERR: ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('fonts.g')) {
      failedReqs.push(`${r.status()} ${r.url()}`);
    }
  });

  await page.goto('file://' + path.join(DIST, 'index.html'), { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, '01_kingdom_desktop.png') });

  // Tap Cookies
  await page.getByRole('button', { name: /Cookies/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '02_cookies_desktop.png') });

  // Tap Gacha & do a 10x pull
  await page.getByRole('button', { name: /Gacha/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '03_gacha_banner.png') });
  await page.getByRole('button', { name: /Pull 10x/i }).click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, '04_gacha_beat1.png') });
  await page.getByRole('button', { name: /Skip/i }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '05_gacha_summary.png') });
  await page.getByRole('button', { name: /Done/i }).click();
  await page.waitForTimeout(300);

  // Tap Arena & start live battle
  await page.getByRole('button', { name: /Arena/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '06_arena_lobby.png') });
  await page.getByRole('button', { name: /Battle!/i }).nth(1).click();
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(OUT, '07_arena_combat.png') });

  // Force Obsidian Meringue Phase 2 Grand Shattering Finale cut-in screenshot!
  await page.evaluate(() => {
    const eng = window.__CRK_ENGINE__;
    if (!eng) return;
    const obs = eng.units.find((u) => u.cookieId === 'obsidian_meringue' && u.team === 'ally');
    if (obs) {
      obs.fateThreads = 10;
      obs.obsidianCastCount = 1;
      eng.executeSkill(obs);
    }
  });
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(OUT, '08_ultimate_cutin.png') });

  // === MOBILE 390x844 ===
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const mpage = await mctx.newPage();
  mpage.on('pageerror', (e) => errors.push(`MOBILE_PAGEERROR: ${e.message}`));
  await mpage.goto('file://' + path.join(DIST, 'index.html'), { waitUntil: 'networkidle' });
  await mpage.waitForTimeout(700);
  await mpage.screenshot({ path: path.join(OUT, '09_kingdom_mobile.png') });
  await mpage.getByRole('button', { name: /Arena/i }).click();
  await mpage.waitForTimeout(500);
  await mpage.getByRole('button', { name: /Battle!/i }).first().click();
  await mpage.waitForTimeout(2200);
  await mpage.screenshot({ path: path.join(OUT, '10_combat_mobile.png') });

  console.log('Screenshots captured:', fs.readdirSync(OUT).sort());
  console.log('Errors:', errors.length, errors);
  console.log('Failed requests:', failedReqs.length, failedReqs);
} finally {
  await browser.close();
  server.close();
}
