import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, readV2Manifest, readV2Settings, readV2Outcomes, readV2Results } from './contracts.mjs';
import { planMedia, planOutcomes, v2Source } from './build-v2.mjs';
import { planResults } from '../src/v2-results.mjs';
import { PAGES, mrPages, renderPage, renderGuidesIndex, renderClassesIndex, renderConsent } from '../src/v2-pages.mjs';
import { renderSiteHtml, renderConceptScript, siteRuntime, robotsFile, sitemapFile, verificationFile, productionHeaders } from '../src/v2-settings.mjs';

export async function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert.ok(!entry.isSymbolicLink(), `Symlink is not a deployment asset: ${entry.name}`);
    const relative = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(path.join(directory, entry.name), relative + '/'));
    else files.push(relative);
  }
  return files.sort();
}

export async function verifyProduction() {
  const output = path.join(root, 'dist');
  const manifest = await readV2Manifest();
  const settings = await readV2Settings();
  const outcomesDoc = await readV2Outcomes();
  const resultsRuntime = planResults(await readV2Results());
  const { runtime, files: mediaFiles, copies } = planMedia(manifest);
  const { runtime: outcomesRuntime, files: outcomesFiles, copies: outcomesCopies } = planOutcomes(outcomesDoc);
  const sourceFiles = ['index.html', 'base.css', 'v2.css', 'concept.js', 'v2.js', 'enquiry.js', 'popup.js', 'dialogs.js', 'analytics.js', 'fonts.css', 'favicon.ico', 'favicon.png', 'share-card.jpg', 'icon-192.png', 'apple-touch-icon.png',
    ...(await listFiles(path.join(v2Source, 'fonts'))).map(file => 'fonts/' + file)];
  const expected = [...sourceFiles, 'consent/index.html', ...[...PAGES, ...mrPages()].map(page => page.slug + '/index.html'), 'guides/index.html', 'classes/index.html', 'media-data.js', 'site-settings.js', 'robots.txt', ...(sitemapFile(settings) ? ['sitemap.xml'] : []), ...(verificationFile(settings) ? [verificationFile(settings).name] : []), '_headers',
    ...mediaFiles.map(file => 'media/' + file), ...outcomesFiles.map(file => 'media/' + file)].sort();
  const actual = await listFiles(output);
  assert.deepEqual(actual, expected, 'Artifact must contain only V2 code, fonts and approved media; rebuild to remove stale files.');
  for (const file of sourceFiles) {
    const source = await readFile(path.join(v2Source, file));
    const expectedBytes = file === 'index.html' ? Buffer.from(renderSiteHtml(source.toString('utf8'), settings, { media: runtime, outcomesMedia: outcomesRuntime, results: resultsRuntime }))
      : file === 'concept.js' ? Buffer.from(renderConceptScript(source.toString('utf8'))) : source;
    assert.deepEqual(await readFile(path.join(output, file)), expectedBytes, `Source mismatch: ${file}`);
  }
  assert.equal(await readFile(path.join(output, 'consent', 'index.html'), 'utf8'), renderConsent(await readFile(path.join(v2Source, 'consent.html'), 'utf8'), runtime), 'Source mismatch: consent page');
  assert.equal(await readFile(path.join(output, 'site-settings.js'), 'utf8'), `window.VARDHAMAN_SITE = ${JSON.stringify(siteRuntime(settings)).replaceAll('<', '\\u003c')};\n`);
  assert.equal(await readFile(path.join(output, 'robots.txt'), 'utf8'), robotsFile(settings));
  if (verificationFile(settings)) assert.equal(await readFile(path.join(output, verificationFile(settings).name), 'utf8'), verificationFile(settings).content);
  if (sitemapFile(settings)) assert.equal(await readFile(path.join(output, 'sitemap.xml'), 'utf8'), sitemapFile(settings));
  const data = await readFile(path.join(output, 'media-data.js'), 'utf8');
  assert.ok(data.startsWith('window.VARDHAMAN_MEDIA = ') && data.endsWith(';\n'));
  const generated = JSON.parse(data.slice('window.VARDHAMAN_MEDIA = '.length, -2));
  assert.deepEqual(generated, JSON.parse(JSON.stringify(runtime)), 'Browser media data must match the public allowlist.');
  assert.equal(generated.privateReview, false);
  for (const asset of [...copies, ...outcomesCopies]) {
    // Delivery bytes must be the approved original or its committed optimized derivative (media-optimized/).
    const optimized = path.join(root, 'media-optimized', asset.production_path);
    const expectedMedia = await readFile(await stat(optimized).then(() => optimized, () => path.join(root, asset.source_path)));
    assert.ok((await readFile(path.join(output, asset.production_path))).equals(expectedMedia), `Media mismatch: ${asset.id}`);
  }
  assert.equal(await readFile(path.join(output, '_headers'), 'utf8'), productionHeaders(await readFile(path.join(root, 'config', 'production-headers.txt'), 'utf8'), settings));
  for (const page of [...PAGES, ...mrPages()]) assert.equal(await readFile(path.join(output, page.slug, 'index.html'), 'utf8'), renderPage(page, settings, { media: runtime }), `Page mismatch: ${page.slug}`);
  assert.equal(await readFile(path.join(output, 'classes', 'index.html'), 'utf8'), renderClassesIndex(settings, { media: runtime }), 'Page mismatch: classes');
  assert.equal(await readFile(path.join(output, 'guides', 'index.html'), 'utf8'), renderGuidesIndex(settings, { media: runtime }), 'Page mismatch: guides');
  const checkUrl = async (url, from) => {
    if (url.startsWith('#')) return;
    if (from === 'index.html' && url === settings.site_url) return;
    if (url === 'https://www.googletagmanager.com/gtag/js?id=G-4F7P27EQSF') return;
    // Contact links (not dependencies): only the owner-approved number, only on the home page's phone bar.
    const approved = settings.enquiry?.number_approved ? settings.enquiry.whatsapp_number : null;
    if (from === 'index.html' && approved && (url === `tel:+${approved}` || url === `https://wa.me/${approved}` || url.startsWith(`https://wa.me/${approved}?text=`))) return;
    assert.doesNotMatch(url, /^(?:[a-z]+:|\/\/)/i, `Unexpected external dependency: ${url}`);
    const target = path.resolve(output, path.dirname(from), url.split(/[?#]/)[0]);
    assert.ok(target.startsWith(output + path.sep), `Asset escaped dist: ${url}`);
    const found = await stat(target);
    assert.ok(found.isFile() || (found.isDirectory() && (await stat(path.join(target, 'index.html'))).isFile()), `Missing asset: ${from} -> ${url}`);
  };
  const html = await readFile(path.join(output, 'index.html'), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) await checkUrl(match[1], 'index.html');
  for (const file of [...[...PAGES, ...mrPages()].map(page => page.slug + '/index.html'), 'guides/index.html', 'classes/index.html']) {
    const pageHtml = await readFile(path.join(output, file), 'utf8');
    for (const match of pageHtml.matchAll(/(?:src|href)="([^"]+)"/g)) if (!match[1].startsWith(settings.site_url)) await checkUrl(match[1], file);
  }
  const consentHtml = await readFile(path.join(output, 'consent', 'index.html'), 'utf8');
  for (const match of consentHtml.matchAll(/(?:src|href)="([^"]+)"/g)) await checkUrl(match[1], 'consent/index.html');
  for (const file of ['base.css', 'v2.css', 'fonts.css']) {
    const css = await readFile(path.join(output, file), 'utf8');
    for (const match of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) await checkUrl(match[1], file);
  }
  for (const file of mediaFiles) await checkUrl('./media/' + file, 'index.html');
  for (const file of outcomesFiles) await checkUrl('./media/' + file, 'index.html');
  const sizes = await Promise.all(actual.map(async file => (await stat(path.join(output, file))).size));
  return {
    fileCount: actual.length, mediaFileCount: mediaFiles.length, galleryCount: generated.gallery.length,
    outcomesMediaFileCount: outcomesFiles.length, outcomesCount: outcomesRuntime.length,
    bytes: sizes.reduce((a, b) => a + b, 0)
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('V2 production verification passed:', await verifyProduction());
}
