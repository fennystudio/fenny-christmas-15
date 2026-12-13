const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'tracking.json'), 'utf8'));

function run(search = '', hostname = 'fennystudio.github.io') {
  const links = manifest.buttons.map(b => ({
    dataset: { trackId: b.id, trackLabel: b.label, trackPosition: b.position }, href: b.url
  }));
  const listeners = {};
  let visibility;
  let loaded;
  const context = {
    URLSearchParams, Date, Set,
    location: { search, hostname, href: 'https://' + hostname + '/fenny-christmas-15/' + search },
    IntersectionObserver: function (callback) {
      visibility = callback;
      this.observe = () => {};
      this.unobserve = () => {};
    },
    document: {
      createElement: () => ({}),
      head: { appendChild: tag => { loaded = tag.src; } },
      addEventListener: (name, callback) => { listeners[name] = callback; },
      querySelectorAll: () => links
    }
  };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'analytics.js'), 'utf8'), context);
  return { context, links, listeners, visibility, loaded,
    events: () => (context.dataLayer || []).filter(x => x[0] === 'event').map(x => x[1]) };
}

test('every outbound link has a unique stable ID and a manifest entry', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const anchors = [...html.matchAll(/<a\b[^>]*>/g)].map(x => x[0]);
  assert.equal(anchors.length, 99);
  assert.equal(manifest.buttons.length, anchors.length);
  assert.equal(new Set(manifest.buttons.map(b => b.id)).size, anchors.length);
  for (const b of manifest.buttons) {
    const anchor = anchors.find(a => a.includes(`data-track-id="${b.id}"`));
    assert.ok(anchor, b.id);
    assert.ok(anchor.includes(`data-track-position="${b.position}"`));
    assert.ok(anchor.includes(`href="${b.url}"`));
  }
  assert.match(html, /<script defer src="analytics\.js\?v=20261214"><\/script>/);
});

test('all 99 real click handlers send distinct events without blocking links', () => {
  const state = run();
  assert.match(state.loaded, /gtag\/js\?id=G-FEYLE5FWZZ$/);
  assert.ok(state.events().includes('xmas15_view'));
  for (const link of state.links) {
    state.listeners.click({ target: { closest: () => link },
      preventDefault: () => assert.fail('navigation blocked') });
    assert.ok(state.events().includes('xmas15_click_' + link.dataset.trackId));
  }
  assert.equal(state.events().filter(n => n.startsWith('xmas15_click_')).length, 99);
});

test('QA visits and clicks never enter the production event namespace', () => {
  const state = run('?fenny_qa=1&qa_run=smoke23');
  state.listeners.click({ target: { closest: () => state.links[0] } });
  assert.ok(state.events().every(n => n.startsWith('xmas15_qa_smoke23_')));
  const config = state.context.dataLayer.find(x => x[0] === 'config')[2];
  assert.equal(config.send_page_view, false);
});

test('visible impressions deduplicate; right clicks are ignored, middle clicks count', () => {
  const state = run();
  const link = state.links[0];
  const entry = { target: link, isIntersecting: true, intersectionRatio: 0.8 };
  state.visibility([entry, entry]);
  assert.equal(state.events().filter(n => n === 'xmas15_seen_b001').length, 1);
  state.listeners.auxclick({ type: 'auxclick', button: 2, target: { closest: () => link } });
  assert.equal(state.events().filter(n => n === 'xmas15_click_b001').length, 0);
  state.listeners.auxclick({ type: 'auxclick', button: 1, target: { closest: () => link } });
  assert.equal(state.events().filter(n => n === 'xmas15_click_b001').length, 1);
});

test('copying the coupon code sends its own event', () => {
  const state = run();
  state.listeners.click({ type: 'click', target: { closest: sel => (sel.includes('button') ? {} : null) } });
  assert.ok(state.events().includes('xmas15_coupon_copy'));
});

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const byPos = p => manifest.buttons.filter(b => b.position === p);
const ORDER = ['免膠繽紛聖誕花環', '繽紛聖誕樹', '迷你聖誕小麋鹿', '迷你聖誕小雪人', '聖誕老公公花環',
  '糖果千層聖誕樹', '經典聖誕花環', '聖誕好運鈴', '冰雪童話聖誕樹', '聖誕蓬蓬老公公',
  '聖誕雪花掛飾', '立體版聖誕老公公', '熊熊守護聖誕樹', 'Q萌聖誕花圈', '聖誕圍巾小熊'];
const GUIDES = { candytree: 'candytree', colortree: 'christmas-tree', bell: 'bell',
  snowtree: 'snowtree', wreath: 'wreath', snowman: 'snowman' };

test('本機預覽與其他網域完全不送追蹤數據', () => {
  for (const host of ['localhost', '127.0.0.1', '', 'example.com']) {
    const state = run('', host);
    assert.equal(state.loaded, undefined, host);
    assert.equal(state.context.dataLayer, undefined, host);
    assert.deepEqual(state.listeners, {}, host);
  }
});

test('15 款順序正確、藍莓寶寶排最後，照片與主按鈕都連同一支 IG Reels 且不重複', () => {
  const names = [...html.matchAll(/<h3>([^<]+)<\/h3>\s*<p>/g)].map(x => x[1]);
  assert.deepEqual(names, [...ORDER, '藍莓寶寶']);
  const videos = manifest.buttons.filter(b => b.position.startsWith('card_video_'));
  assert.equal(videos.length, 16);
  assert.equal(new Set(videos.map(b => b.url)).size, 16);
  const evidence = JSON.parse(fs.readFileSync(path.join(root, 'tests/reels.json'), 'utf8'));
  assert.equal(evidence.length, 16);
  videos.forEach((b, i) => {
    assert.match(b.url, /^https:\/\/www\.instagram\.com\/reel\/[\w-]{11}\/$/);
    assert.equal(byPos(b.position.replace('video', 'photo'))[0].url, b.url);
    assert.equal(evidence[i].name, names[i]);
    assert.equal(evidence[i].permalink, b.url);
    assert.equal(evidence[i].media_product_type, 'REELS');
  });
});

test('只有 6 款有看圖解教學，各自連到自己的教學頁；每張卡片都有材料包', () => {
  const guides = manifest.buttons.filter(b => b.position.startsWith('card_guide_'));
  assert.deepEqual(guides.map(b => b.position.slice(11)).sort(), Object.keys(GUIDES).sort());
  for (const b of guides) {
    assert.equal(b.url, `https://fennystudio.github.io/fenny-${GUIDES[b.position.slice(11)]}-tutorial/`);
  }
  const kits = manifest.buttons.filter(b => b.position.startsWith('card_kit_'));
  assert.equal(kits.length, 16);
  assert.equal(new Set(kits.map(b => b.url)).size, 16);
  for (const b of kits) assert.match(b.url, /^https:\/\/flowers\.fenny-studio\.com\/product\//);
});

const mosaic = () => html.match(/<div class="mosaic"[\s\S]*?(?=<section class="intro">)/)[0];
const mosaicImgs = () => [...mosaic().matchAll(/<img src="cards\/([^"]+)\.jpg" alt="([^"]+)">/g)];

test('藍莓寶寶是加碼款：只出現在卡片區，標明不適用優惠碼，頁面仍寫 15 款', () => {
  const card = html.match(/<article class="card" id="t-blueberry">[\s\S]*?<\/article>/)[0];
  assert.match(card, /<li>寓意攔「莓」運<\/li>/);
  assert.doesNotMatch(card, /看圖解教學/);
  const mine = manifest.buttons.filter(b => /藍莓|blueberry/.test(b.label + b.position + b.url));
  assert.deepEqual(mine.map(b => b.position), ['card_photo_blueberry', 'card_video_blueberry', 'card_kit_blueberry']);
  assert.equal(mosaicImgs().length, 15);
  assert.match(html.match(/<div class="coupon">[\s\S]*?<\/button>/)[0], /藍莓寶寶」不適用/);
  assert.match(html, /<h1>15 款<br>聖誕手作教學<\/h1>/);
  assert.doesNotMatch(html, /16 款|挑一款開始做|加碼款/);
});

test('冰雪童話聖誕樹與糖果千層聖誕樹一律寫全名', () => {
  const text = html.replace(/<style>[\s\S]*?<\/style>/, '');
  assert.doesNotMatch(text, /冰雪童話(?!聖誕樹)/);
  assert.doesNotMatch(text, /糖果千層(?!聖誕樹)/);
});

test('開獎時間前後自動切換抽獎區，其餘內容不受影響', () => {
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];
  const at = iso => {
    const classes = new Set();
    const FakeDate = { parse: Date.parse, now: () => Date.parse(iso) };
    vm.runInNewContext(script, { Date: FakeDate, setInterval: () => 1, clearInterval: () => {},
      document: { title: '', addEventListener: () => {}, documentElement: { classList: { add: c => classes.add(c) } } } });
    return classes.has('drawn');
  };
  assert.equal(at('2026-12-16T20:59:59+08:00'), false);
  assert.equal(at('2026-12-16T21:00:00+08:00'), true);
  assert.equal(at('2026-12-16T13:00:00Z'), true);
  assert.match(html, /<p class="draw-inner after-draw">已開獎，謝謝大家參加～<\/p>/);
});

test('小圖、教學卡片、上下兩份材料包清單的順序一致', () => {
  const kits = manifest.buttons.filter(b => b.position.startsWith('card_kit_')).map(b => b.url);
  const grid = mosaicImgs().map(m => m[1]);
  assert.deepEqual(grid, manifest.buttons.filter(b => b.position.startsWith('card_video_')).map(b => b.position.slice(11)).slice(0, 15));
  const top = byPos('top_series').map(b => b.url).filter(u => u.includes('/product/'));
  const bottom = byPos('bottom_series').map(b => b.url);
  assert.equal(top.length, 17);
  assert.deepEqual(top, bottom);
  assert.deepEqual(top.slice(0, 15), kits.slice(0, 15));
});

test('抽獎區三個平台各一顆按鈕，不寫名額與參加步驟', () => {
  const draw = html.match(/<section class="draw"[\s\S]*?<\/section>/)[0];
  const text = draw.replace(/<[^>]+>/g, '');
  assert.match(text, /聖誕抽獎最終章 🎁/);
  assert.match(text, /抽「最想做的 DIY 材料包」/);
  assert.match(text, /12\/16（三）21:00 開獎/);
  assert.match(draw, /IG、FB、Threads 都可以參加，<br>留言越多，中獎機會越高！/);
  assert.deepEqual([...draw.matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map(m => m[1]), ['IG', 'FB', 'Threads']);
  const hosts = { draw_ig: 'www.instagram.com', draw_fb: 'www.facebook.com', draw_threads: 'www.threads.com' };
  for (const [pos, host] of Object.entries(hosts)) {
    assert.equal(byPos(pos).length, 1);
    assert.equal(new URL(byPos(pos)[0].url).hostname, host);
  }
  assert.doesNotMatch(html, /\d+ ?位|個讚|三邊都參加|機率|到抽獎貼文|標記一位/);
});

test('抽獎區在主視覺裡，排在標題之後、15 張小圖之前，沒有重複的標籤', () => {
  const hero = html.match(/<section class="hero">[\s\S]*?(?=<section class="intro">)/)[0];
  const at = s => { const i = hero.indexOf(s); assert.notEqual(i, -1, s); return i; };
  assert.ok(at('<h1>') < at('class="sub"'));
  assert.ok(at('class="sub"') < at('id="draw"'));
  assert.ok(at('btn-join') < at('class="mosaic"'));
  assert.match(hero, /<div class="tag">FENNY STUDIO 🎄 2026 聖誕<\/div>/);
  assert.equal(byPos('hero_draw').length, 0);
  assert.equal((hero.match(/聖誕抽獎最終章/g) || []).length, 1);
});

test('主視覺小圖是純圖片：不含連結、按鈕、追蹤與按鈕效果，保留替代文字', () => {
  const block = mosaic();
  assert.doesNotMatch(block, /<a\b|<button\b|href=|data-track|onclick|tabindex|role="(?:button|link)"/);
  assert.equal(byPos('hero_grid').length, 0);
  assert.equal(mosaicImgs().length, 15);
  for (const [, key, alt] of mosaicImgs()) {
    const name = html.match(new RegExp(`id="t-${key}">[\\s\\S]*?<h3[^>]*>([^<]+)</h3>`))[1];
    assert.equal(alt, name);
  }
  const rules = [...html.matchAll(/\.mosaic[^{}]*\{[^}]*\}/g)].map(m => m[0]).join('\n');
  assert.doesNotMatch(rules, /cursor|box-shadow|transform|transition|:hover|:active/);
});

test('卡片區大標與小標籤照指定文字', () => {
  assert.match(html, /<h2><span>這些都是芬妮為聖誕節<\/span><span>研發的毛根手作！<\/span><\/h2>/);
  const tag = key => html.match(new RegExp(`id="t-${key}">[\\s\\S]*?<ul class="chips"><li>([^<]+)</li>`))[1];
  const TAGS = { bell: '有四種漸層色！', colortree: '附彩色燈串', starsanta: '最具挑戰的可愛手作', beartree: '超萌聖誕樹',
    blueberry: '寓意攔「莓」運', snowflake: '附緞帶小鈴鐺', classicwreath: '七款聖誕配色' };
  for (const [key, text] of Object.entries(TAGS)) assert.equal(tag(key), text);
  assert.doesNotMatch(html.match(/<section class="picks"[\s\S]*?<\/section>/)[0], /公分|官網品名/);
});
