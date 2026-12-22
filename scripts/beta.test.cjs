// Rulare din rădăcina proiectului: node --test scripts/beta.test.cjs
// Testele folosesc doar API-urile Node. Nu contactează rețeaua.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const worker = read('sw.js');
const version = worker.match(/const V = 'frq-v(\d+)'/)[1];

function install(fail) {
  const events = {};
  const files = new Set();
  let active = false;
  vm.runInNewContext(worker, {
    self: {
      addEventListener(name, handler) { events[name] = handler; },
      skipWaiting() { active = true; },
    },
    Request: class { constructor(file) { this.file = file; } },
    fetch: async ({ file }) => {
      const ok = file !== fail && fs.existsSync(path.join(root, file));
      return { ok, status: ok ? 200 : 503 };
    },
    caches: { open: async () => ({ put: async key => files.add(key) }) },
  });
  let ready;
  events.install({ waitUntil(task) { ready = task; } });
  return { files, ready, active: () => active };
}

test('Paginile și fișierele din cache folosesc aceeași versiune', async () => {
  const sw = install();
  await sw.ready;
  assert.ok(sw.active());
  for (const html of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
    for (const [, url] of read(html).matchAll(/(?:src|href)="([^":]+\.(?:js|css)(?:\?[^"]*)?)"/g)) {
      assert.ok(url.endsWith('?v=' + version), html + ' → ' + url);
      assert.ok(sw.files.has(url.replace(/^\/car-higher-lower\//, '')), 'Lipsește din cache: ' + url);
    }
  }
});

test('O dependență esențială indisponibilă păstrează versiunea instalată', async () => {
  for (const file of ['index.html', 'meniu.js', 'styles.css', 'data/cars.js', 'vendor/three-0.128.0.min.js']) {
    const sw = install(file);
    await assert.rejects(sw.ready, err => err.message.includes(file));
    assert.equal(sw.active(), false);
  }
});

test('O fotografie lipsă nu blochează actualizarea', async () => {
  const sw = install('img/hub-carti-640.webp');
  await sw.ready;
  assert.ok(sw.active());
  assert.ok(!sw.files.has('img/hub-carti-640.webp'));
});

test('Jocurile din grilă au legături distincte, pagini și coperte offline', async () => {
  const sw = install();
  await sw.ready;
  const games = [...read('index.html').matchAll(/<article class="game-card"[^>]*>([\s\S]*?)<\/article>/g)];
  const routes = new Set();
  assert.ok(games.length > 0);
  for (const [, body] of games) {
    const cover = body.match(/<source srcset="([^ ]+)/)[1];
    const page = body.match(/game-cta" href="([^"?]+)/)[1];
    assert.ok(sw.files.has(page), page);
    assert.ok(sw.files.has(cover), cover);
    routes.add(page);
  }
  assert.equal(routes.size, games.length);
});


