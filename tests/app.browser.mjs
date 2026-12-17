// Браузерний тест сторінки (Playwright): npm run test:browser
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve('dist/index.html')).href;
const ids = ['zones', 'order', 'programs', 'packages', 'ex1', 'ex2', 'ex3', 'ex4'];
const widths = [320, 390, 430, 1280];

const browser = await chromium.launch();
try {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(url);
    const r = await page.evaluate((ids) => {
      const words = (el) => {
        const c = el.cloneNode(true);
        c.querySelectorAll('figure').forEach((f) => f.remove());
        return c.textContent.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      };
      const small = [...document.querySelectorAll('a.btn, nav.side a, button')]
        .filter((e) => e.offsetParent !== null)
        .filter((e) => e.getBoundingClientRect().height < 43.5).length;
      return {
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
        sections: ids.map((id) => {
          const s = document.getElementById(id);
          return { id, shown: !!s && s.getBoundingClientRect().height > 0, words: s ? words(s) : 0, svg: !!s?.querySelector('figure.art svg'), slot: !!s?.querySelector('figure.slot figcaption') };
        }),
        small,
        main: document.querySelector('main').getBoundingClientRect().width,
      };
    }, ids);
    assert.ok(r.sw <= r.iw, `${width}: горизонтальний скрол ${r.sw} > ${r.iw}`);
    for (const s of r.sections) {
      assert.ok(s.shown, `${width}: ${s.id} не видно`);
      assert.ok(s.words >= 120, `${width}: ${s.id} ${s.words} слів`);
      assert.ok(s.svg && s.slot, `${width}: ${s.id} без ілюстрації чи місця під картинку`);
    }
    assert.equal(r.small, 0, `${width}: кнопки менші за 44 px`);
    if (width === 1280) assert.ok(r.main < 1000, `1280: контент розтягнуто (${r.main})`);
    await page.close();
    console.log('ok', width);
  }
} finally {
  await browser.close();
}
