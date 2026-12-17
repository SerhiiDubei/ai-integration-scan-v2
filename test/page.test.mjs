import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const ids = ['zones', 'order', 'programs', 'packages', 'ex1', 'ex2', 'ex3', 'ex4'];

function section(id) {
  const m = html.match(new RegExp(`<section id="${id}"[^>]*>([\\s\\S]*?)</section>`));
  assert.ok(m, `нема розділу ${id}`);
  return m[1];
}
function words(fragment) {
  const text = fragment
    .replace(/<figure class="art">[\s\S]*?<\/figure>/g, ' ')
    .replace(/<figure class="slot">[\s\S]*?<\/figure>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

test('сторінка має назву й заголовок', () => {
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<h1>[^<]+<\/h1>/);
  assert.doesNotMatch(html, /Hello world/);
});

test('усі розділи є й мають ≥120 слів', () => {
  for (const id of ids) assert.ok(words(section(id)) >= 120, `${id}: ${words(section(id))} слів`);
});

test('є чотири зони, чотири програми, три пакети', () => {
  const z = section('zones');
  for (const n of ['Заміщення', 'Посилення', 'Допомога', 'Тільки людина']) assert.ok(z.includes(n), n);
  const p = section('programs');
  for (const n of ['діагностика', 'Воркшоп', 'Пілот', 'Навчання команди']) assert.match(p, new RegExp(n, 'i'));
  const k = section('packages');
  for (const n of ['Старт', 'Команда', 'Під ключ']) assert.ok(k.includes(n), n);
});

test('порядок «процес → задачі → роль AI → інструмент»', () => {
  const o = section('order');
  const pos = ['Процес.', 'Задачі.', 'Роль AI.', 'Інструмент.'].map((s) => o.indexOf(s));
  assert.ok(pos.every((x) => x >= 0));
  assert.deepEqual([...pos].sort((a, b) => a - b), pos);
});

test('ціни позначені як орієнтир', () => {
  const k = section('packages');
  const prices = k.match(/\$\d[\d\u00a0 –]*\d/g) ?? [];
  assert.equal(prices.length, 3);
  assert.equal((k.match(/<p class="price">[^<]*<span class="note">орієнтир, уточнити<\/span>/g) ?? []).length, 3);
});

test('до кожного розділу є SVG зі схемою й порожнє місце з підписом', () => {
  for (const id of ids) {
    const s = section(id);
    assert.match(s, /<figure class="art"><svg viewBox="[^"]+"/, `${id}: svg`);
    const slot = s.match(/<figure class="slot">[\s\S]*?<figcaption>([^<]{20,})<\/figcaption>/);
    assert.ok(slot && slot[1].startsWith('Сюди:'), `${id}: слот`);
  }
});

test('розкладка: 2 колонки від 1024, обмежена ширина, без жорстких широких розмірів', () => {
  assert.match(css, /@media \(min-width:1024px\)\{[\s\S]*grid-template-columns:230px minmax\(0,1fr\)/);
  assert.match(css, /\.wrap\{max-width:1160px/);
  assert.match(css, /main\{max-width:760px\}/);
  assert.match(css, /\.layout>\*\{min-width:0\}/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  const base = css.split('@media')[0];
  for (const m of base.matchAll(/(?<![-\w])(?:min-)?width:(\d+)px/g)) {
    assert.ok(Number(m[1]) <= 320, `жорстка ширина ${m[0]}`);
  }
  assert.match(css, /\.art svg\{[^}]*max-width:100%/);
});

test('кнопки й посилання меню ≥44px, є prefers-reduced-motion', () => {
  assert.match(css, /\.side a,\.btn\{[^}]*min-height:44px;min-width:44px/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test('збірка дає dist/index.html без кореневих абсолютних шляхів', async () => {
  const { execFileSync } = await import('node:child_process');
  execFileSync('node', ['build.mjs'], { stdio: 'pipe' });
  const out = fs.readFileSync('dist/index.html', 'utf8');
  assert.equal(out, html);
  assert.doesNotMatch(out, /(?:src|href)="\/(?!\/)/);
});

test('анімація штрихів: пунктир не коротший за найдовший контур, без конфліктів', () => {
  const m = css.match(/\.draw\{stroke-dasharray:(\d+);stroke-dashoffset:(\d+)/);
  assert.ok(m && Number(m[1]) >= 1100 && m[1] === m[2]);
  assert.doesNotMatch(html, /class="draw"[^>]*stroke-dasharray/);
  assert.doesNotMatch(html, /stroke-dasharray="[^"]*"[^>]*class="draw"/);
});

test('схеми зон підписані по обох осях і збігаються з текстом', () => {
  for (const id of ['zones', 'ex2']) {
    const svg = section(id).match(/<svg[\s\S]*?<\/svg>/)[0];
    for (const label of ['AI може', 'AI не може', 'заміщення', 'допомога', 'посилення', 'тільки людина|тільки']) assert.match(svg, new RegExp(label), `${id}: ${label}`);
    assert.doesNotMatch(svg, /навчити|людина \+ навчання/);
  }
  assert.doesNotMatch(html, /два чесні/);
});

test('є браузерний тест і скрипт test:browser', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  assert.ok(pkg.scripts['test:browser']);
  assert.ok(fs.existsSync('tests/app.browser.mjs'));
});
