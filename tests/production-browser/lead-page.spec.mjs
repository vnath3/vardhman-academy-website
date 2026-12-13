import { test, expect } from '@playwright/test';

// Lead-page pass (2026-12-13): offer-first hero, proof strip, inline form, phone contact bar.
// Every request to the lead backend, WhatsApp and Google is intercepted, so no real lead or visit is recorded.
const LEADS = 'https://vaadmin.netlify.app/api/**';

async function stub(page) {
  const leads = [];
  await page.route(LEADS, route => {
    const request = route.request();
    if (request.url().endsWith('/api/lead')) leads.push(JSON.parse(request.postData() || '{}'));
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await page.route('https://www.googletagmanager.com/**', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.route('https://wa.me/**', route => route.fulfill({ contentType: 'text/html', body: '<title>WhatsApp stub</title>' }));
  return leads;
}

for (const width of [1440, 390]) {
  test(`lead page states the offer, shows proof early and has no stale copy at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 500 ? 900 : 844 });
    await stub(page);
    await page.goto('/');
    const heading = () => page.locator('h1').evaluate(h => h.innerText.replace(/\s+/g, ' ').trim());
    if (width > 780) expect(await heading()).toMatch(/^Small-batch tuition for Classes 1–10\. Your child won.t sit unnoticed/);
    else {
      // Phone: offer + place in the headline, proof in the chip, one-line lead, all above the button.
      expect(await heading()).toMatch(/^Small-batch tuition for Classes 1–10 in Bansilal Nagar\. Your child won.t sit unnoticed/);
      await expect(page.locator('.hero-badge .badge-phone')).toHaveText('5,000+ students taught · 98.8% highest result');
      await expect(page.locator('.hero-parent .lead-short')).toBeVisible();
      await expect(page.locator('.hero-parent .lead-wide')).toBeHidden();
      const cta = await page.locator('.hero-actions .btn.primary').boundingBox();
      expect(cta.y + cta.height).toBeLessThan(844);
    }
    await expect(page.locator('.hero-actions .btn.primary')).toHaveText('Book a free demo class');
    await expect(page.locator('.trust-result strong')).toHaveText('98.8%');
    await expect(page.locator('body')).not.toContainText(/Book a demo class|affordable|legacy printed banner|Together they are experts/);
    // Visual order: proof strip right after the hero, the booking form last.
    const tops = await page.evaluate(() => ['.hero', '.trust-strip', '#parents', '#first-month', '#about', '#outcomes', '#life-at-vardhaman', '#faq', '#enquiry']
      .map(s => document.querySelector(s).getBoundingClientRect().top + scrollY));
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  });

  test(`inline form submits name, number and class, then thanks the parent at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 500 ? 900 : 844 });
    const leads = await stub(page);
    await page.goto('/');
    const form = page.locator('#enquiryForm');
    await form.scrollIntoViewIfNeeded();
    await expect(form.locator('.lead-submit')).toBeDisabled();
    await form.locator('#inlineName').fill('Test Parent');
    await expect(form.locator('.lead-phone')).toBeVisible();
    await form.locator('#inlinePhone').fill('+91 98765 43210');
    await expect(form.locator('#inlinePhone')).toHaveValue('9876543210');
    await form.locator('label:has(input[value="5-7"])').click();
    await expect(form.locator('.lead-submit')).toBeEnabled();
    await expect(form.locator('.lead-submit')).toHaveText('Book my free demo');
    await form.locator('.lead-submit').click();
    await expect(form.locator('.lead-thanks')).toBeVisible();
    await expect(form.locator('.lead-thanks')).toContainText('same day');
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({ name: 'Test Parent', phone: '9876543210', class_band: '5-7', trigger: 'inline' });
    await expect(page.locator('#enquiryAlt a[href="tel:+918830499339"]')).toBeVisible();
  });

  test(`every Book a free demo button still opens the popup at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 500 ? 900 : 844 });
    const leads = await stub(page);
    await page.goto('/');
    await page.locator('.hero-actions .btn.primary').click();
    const pop = page.locator('#leadPop');
    await expect(pop).toHaveClass(/open/);
    await expect(pop.locator('#leadTitle')).toHaveText('Book a free demo class');
    await pop.locator('#leadName').fill('Popup Parent');
    await pop.locator('#leadPhone').fill('9123456789');
    await pop.locator('label:has(input[value="8-10"])').click();
    await pop.locator('.lead-submit').click();
    await expect(pop.locator('.lead-thanks')).toBeVisible();
    expect(leads[0]).toMatchObject({ name: 'Popup Parent', class_band: '8-10', trigger: 'button' });
  });
}

test('phone bar offers Call, WhatsApp and the demo, and hides over the hero and the form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stub(page);
  await page.goto('/');
  const bar = page.locator('.mobile-bar');
  await expect(bar.locator('a[href="tel:+918830499339"]')).toHaveText(/Call/);
  await expect(bar.locator('a[href="https://wa.me/918830499339"]')).toHaveText(/WhatsApp/);
  await expect(bar).toHaveClass(/mb-hide/);
  // Hidden means not painted at all and fully below the screen (Edge on Android drew it under its toolbar).
  await expect(bar).toBeHidden();
  const box = await bar.boundingBox();
  expect(box === null || box.y >= 844).toBe(true);
  await page.locator('#about').scrollIntoViewIfNeeded();
  await expect(bar).not.toHaveClass(/mb-hide/);
  await page.locator('#enquiryForm').scrollIntoViewIfNeeded();
  await expect(bar).toHaveClass(/mb-hide/);
});

test('auto popup never interrupts a parent who is at the inline form', async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page);
  await page.goto('/');
  await page.locator('#enquiryForm').scrollIntoViewIfNeeded();
  await page.locator('#inlineName').fill('Typing');
  await page.clock.runFor(25000);
  await page.mouse.wheel(0, 10);
  await page.waitForTimeout(400);
  await expect(page.locator('#leadPop.open')).toHaveCount(0);
});

test('auto popup still appears once after real interest away from the form', async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page);
  await page.goto('/');
  await page.clock.runFor(21000);
  await page.locator('#life-at-vardhaman').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await expect(page.locator('#leadPop.open')).toHaveCount(1);
});

test('home page has no automated WCAG A/AA violations with the inline form', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.setViewportSize({ width: 390, height: 844 });
  await stub(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible', 'in')));
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).include('main').include('.mobile-bar').analyze();
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
