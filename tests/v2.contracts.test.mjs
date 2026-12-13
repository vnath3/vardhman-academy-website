import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { buildV2, v2Source, v2MediaPaths } from '../scripts/build-v2.mjs';
import { createV2Server } from '../scripts/serve-v2.mjs';
import { root } from '../scripts/build.mjs';
import { readV2Manifest } from '../scripts/contracts.mjs';

test('V2 has stable correct identity/grades, with the original reference presentation layers', async () => {
  const html = await readFile(path.join(v2Source, 'index.html'), 'utf8');
  const concept = await readFile(path.join(v2Source, 'concept.js'), 'utf8');
  const enhancements = await readFile(path.join(v2Source, 'v2.js'), 'utf8');
  assert.match(html, /Vardhaman Academy/);
  assert.match(html, /Classes 1–10/);
  assert.match(html, /Rushabh Mutha/);
  assert.doesNotMatch(html, /Vardhman|VARDHMAN|Classes? 5[–-]10|Classes 5 through 10|\bRushab\b/);
  assert.doesNotMatch(enhancements, /if\(index<4\)|gradeBtns.slice\(0,4\)/);
  for (const file of ['base.css', 'v2.css', 'concept.js', 'v2.js', 'fonts.css']) assert.ok(html.includes(`./${file}`));
  assert.doesNotMatch(html, /https:\/\/fonts\.|wa\.me|youtube\.com|<form/);
});

test('V2 source preserves illustrative stories, demo enquiry, exact logo crop and media paths', async () => {
  const html = await readFile(path.join(v2Source, 'index.html'), 'utf8');
  const styles = await readFile(path.join(v2Source, 'v2.css'), 'utf8');
  const script = await readFile(path.join(v2Source, 'v2.js'), 'utf8');
  assert.match(html, /illustrative sample content, not verified alumni testimonials/);
  assert.match(html, /<a href="#enquiry" class="btn primary">Book a free demo class<\/a>/);
  assert.doesNotMatch(html, /type="(email|tel)"|name="(email|phone)"/);
  // Lead capture lives in popup.js and asks for exactly three things: name, mobile number, class band.
  const popup = await readFile(path.join(v2Source, 'popup.js'), 'utf8');
  assert.deepEqual([...popup.matchAll(/ name="(\w+)"/g)].map(m => m[1]).sort(), ['class_band', 'name', 'phone', 'website']);
  assert.doesNotMatch(popup, /type="email"|name="email"|<textarea/);
  assert.match(popup, /localStorage|sessionStorage/);
  assert.doesNotMatch(html, /nav-call|navCall|heroMapBadge/);
  assert.match(styles, /background-position: -152px -20px/);
  assert.match(styles, /background-size: 580px 580px/);
  assert.match(script, /Rushabh Sir at an external education seminar/);
  for (const asset of (await readV2Manifest()).assets) await stat(path.join(root, asset.source_path));
  assert.match(styles, /prefers-reduced-motion/);
});

test('V2 private review remains explicit and is refused in production environments', async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    await assert.rejects(buildV2({ privateReview: true }), /cannot be built in production mode/);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
  const result = await buildV2({ privateReview: true });
  assert.equal(path.basename(result.output), '.local-preview-v2');
  assert.match(result.html, /noindex, nofollow/);
  assert.doesNotMatch(result.html, /googletagmanager|analytics\.js/);
  assert.equal(await readFile(path.join(result.output, 'robots.txt'), 'utf8'), 'User-agent: *\nDisallow: /\n');
});

test('V2 serves selected originals on loopback, supports video ranges and rejects uploads/cross-site access', async t => {
  const server = await createV2Server({ port: 0 });
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  await page.text();
  assert.ok(page.headers.get('content-security-policy').includes("form-action 'none'"));
  const index = await fetch(`${base}/media-review.html`);
  assert.equal(index.status, 200);
  const reviewHtml = await index.text();
  assert.match(reviewHtml, /IMG-02/);
  assert.match(reviewHtml, /IMG-09/);
  assert.match(reviewHtml, /rejected/);
  for (const file of v2MediaPaths) {
    const response = await fetch(`${base}/media/${file}`, { method: 'HEAD' });
    assert.equal(response.status, 200, file);
    assert.ok(Number(response.headers.get('content-length')) > 0);
  }
  for (const route of ['/content/media-manifest.json', '/.git/config', '/docs/handoff-v2/README.md', '/media/../package.json', '/missing.png']) {
    assert.equal((await fetch(base + route)).status, 404, route);
  }
  assert.equal((await fetch(base, { headers: { Origin: 'https://example.org' } })).status, 403);
  assert.equal((await fetch(base, { method: 'POST', body: 'synthetic enquiry' })).status, 405);
  const hostStatus = await new Promise((resolve, reject) => {
    http.get(base, { headers: { Host: 'example.org' } }, response => { response.resume(); resolve(response.statusCode); }).on('error', reject);
  });
  assert.equal(hostStatus, 403);
  const range = await fetch(`${base}/media/video/outdoor-event-vid-04.mp4`, { headers: { Range: 'bytes=0-63' } });
  assert.equal(range.status, 206);
  assert.equal((await range.arrayBuffer()).byteLength, 64);
});

test('V2 home page reads as a lead page: offer first, owner-confirmed free demo and same-day callback, no stale copy', async () => {
  const html = await readFile(path.join(v2Source, 'index.html'), 'utf8');
  const popup = await readFile(path.join(v2Source, 'popup.js'), 'utf8');
  const concept = await readFile(path.join(v2Source, 'concept.js'), 'utf8');
  const styles = await readFile(path.join(v2Source, 'v2.css'), 'utf8');
  // Hero states the offer and place before the emotional line.
  assert.match(html, /<h1>Small-batch tuition for <span class="h1-short">Classes 1–10\.<\/span><span class="h1-place">Classes 1–10 in Bansilal Nagar\.<\/span> <em>/);
  assert.match(html, /<span class="badge-phone">5,000\+ students taught<!-- proof-chip-result --><\/span>/);
  assert.match(html, /CBSE, SSC and ICSE, taught in English and Marathi/);
  // One call to action wording everywhere; the old wording and weak/unbacked phrases are gone.
  assert.doesNotMatch(html, /Book a demo class|affordable|Together they are experts|I can do it/);
  assert.doesNotMatch(popup, /Request a call back|Book a demo class'/);
  assert.match(popup, /We call you back the same day/);
  assert.match(html, /demo class is free/);
  // The same three-field form renders inline in #enquiryForm and in the popup, with separate ids.
  assert.match(html, /id="enquiryForm"/);
  assert.match(popup, /formMarkup\('lead', true\)/);
  assert.match(popup, /formMarkup\('inline', false\)/);
  // The auto-popup never interrupts a parent at the inline form.
  assert.match(popup, /!inlineSeen/);
  // Build-time slots for the proof strip result and the phone Call/WhatsApp bar.
  assert.match(html, /<!-- proof-top-result -->/);
  assert.match(html, /<div class="mobile-bar"><!-- mobile-contact -->/);
  // DOM order in concept.js matches the CSS visual order.
  const domOrder = JSON.parse(concept.match(/\[('\.hero'[^\]]*)\]/)[0].replace(/'/g, '"'));
  const cssBlock = styles.slice(styles.lastIndexOf('Lead-page pass'));
  const cssOrder = [...cssBlock.matchAll(/main > ([.#][\w-]+) \{ order: (\d+); \}/g)].sort((a, b) => a[2] - b[2]).map(m => m[1]);
  assert.deepEqual(cssOrder, domOrder);
});

test('V2 home page copy follows the parent-research brief (2026-12-13) and makes no unconfirmed promises', async () => {
  const html = await readFile(path.join(v2Source, 'index.html'), 'utf8');
  // The cross-band fear (invisible in a crowd) and the money reassurance sit in the hero.
  assert.match(html, /<em>Your child won't sit unnoticed at the back here\.<\/em><\/h1>/);
  assert.match(html, /<p class="hero-note">Free demo class\. Fees only after we understand your child\.<\/p>/);
  // Scene-based worries, including not knowing what happens in class, and a no-blame close.
  assert.equal((html.match(/class="worry-item"/g) || []).length, 4);
  assert.match(html, /not a weak child/);
  assert.match(html, /goes blank in tests\. Can you help\?/);
  // Promises that need owner confirmation stay off the page.
  assert.doesNotMatch(html, /call you today|within (an|1) hour|guarantee|100% result|best tuition/i);
});

