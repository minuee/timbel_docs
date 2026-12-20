// manual.html → PDF + 페이지별 PNG (게시판용)
//   node docs/manual-final/_scripts/build.js
// 결과: docs/manual-final/SKHynixRecApp_설치사용안내_1.0.0.pdf, docs/manual-final/pages/page-01.png …
// 한 <section class="page"> = PDF 한 페이지 = PNG 한 장. 내용이 페이지를 넘치면 경고를 낸다.
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.resolve(__dirname, '../../과거참고용/manual/_scripts/node_modules/playwright-core'));

const DIR = path.resolve(__dirname, '..');
const HTML = path.join(DIR, 'manual.html');
const PDF = path.join(DIR, 'SKHynixRecApp_설치사용안내_1.0.0.pdf');
const PAGES = path.join(DIR, 'pages');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 2 });
  await page.goto('file://' + HTML);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);

  // 넘침 확인: 페이지 안 내용(꼬리말 빼고)이 페이지 아래 여백을 넘으면 경고
  const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => {
    const limit = p.getBoundingClientRect().bottom - 14 * 3.78; // 아래 14mm 는 꼬리말 자리
    let maxBottom = 0;
    p.querySelectorAll(':scope > *:not(.foot)').forEach((el) => { maxBottom = Math.max(maxBottom, el.getBoundingClientRect().bottom); });
    return { page: i + 1, overflowPx: Math.round(maxBottom - limit) };
  }));
  over.forEach((o) => console.log(`page ${o.page}: ${o.overflowPx > 0 ? 'OVERFLOW ' + o.overflowPx + 'px' : 'ok (' + -o.overflowPx + 'px 남음)'}`));

  fs.rmSync(PAGES, { recursive: true, force: true });
  fs.mkdirSync(PAGES, { recursive: true });
  const sections = await page.locator('.page').all();
  for (const [i, s] of sections.entries()) {
    await s.screenshot({ path: path.join(PAGES, `page-${String(i + 1).padStart(2, '0')}.png`) });
  }

  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: PDF, format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, preferCSSPageSize: true });
  await browser.close();
  console.log('PDF  →', PDF);
  console.log('PNG  →', PAGES, `(${sections.length}장)`);
})().catch((e) => { console.error(e); process.exit(1); });
