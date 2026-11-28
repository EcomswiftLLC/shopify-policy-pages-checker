'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { analyse, POLICIES } = require('../lib/rules');
const { policyText, scanLinks, toText } = require('../lib/html');
const { pageFor, homeFor } = require('../samples/pages');

const NOW = new Date('2026-11-28T00:00:00Z');

function store(variant, overrides = {}) {
  const policies = {};
  for (const p of POLICIES) {
    const html = pageFor(variant, p.slug);
    policies[p.slug] = html
      ? { status: 200, url: 'https://shop.test/policies/' + p.slug, requestedUrl: 'https://shop.test/policies/' + p.slug, html }
      : { status: 404, url: 'https://shop.test/policies/' + p.slug, requestedUrl: 'https://shop.test/policies/' + p.slug, html: '<p>Not found</p>' };
  }
  return { home: { status: 200, url: 'https://shop.test/', html: homeFor(variant) }, policies: { ...policies, ...overrides } };
}

const has = (res, level, text) => res.findings.some((f) => f.level === level && f.message.includes(text));

test('html: policyText keeps the policy body, drops theme chrome and scripts', () => {
  const text = policyText(pageFor('good', 'refund-policy'));
  assert.ok(text.includes('within 30 days of delivery'));
  assert.ok(!text.includes('Shop'), 'nav text excluded');
  assert.ok(!text.includes('99 days'), 'script content excluded');
  assert.ok(!text.includes('(c) Example Goods'), 'footer excluded');
});

test('html: policyText falls back to <main> when there is no policy container', () => {
  const html = '<header>Menu</header><main><h1>Returns</h1><p>Return it in 14 days.</p></main><footer>Foot</footer>';
  assert.strictEqual(policyText(html), 'Returns Return it in 14 days.');
});

test('html: scanLinks ignores links inside script and comments, decodes entities', () => {
  const links = scanLinks('<a href="/policies/refund-policy">Refund &amp; returns</a><!-- <a href="/x">no</a> --><script>"<a href=\'/y\'>no</a>"</script><a name="z">no href</a>');
  assert.deepStrictEqual(links, [{ href: '/policies/refund-policy', text: 'Refund & returns' }]);
  assert.strictEqual(toText('<b>a</b>  <i>b</i>'), 'a b');
});

test('a well-formed store has no findings', () => {
  const res = analyse(store('good'), { now: NOW });
  assert.deepStrictEqual(res.findings, []);
  assert.strictEqual(res.checked.length, 5);
});

test('unpublished required policy is an error, optional one is info', () => {
  const s = store('good', {
    'refund-policy': { status: 404, url: 'https://shop.test/policies/refund-policy', requestedUrl: 'https://shop.test/policies/refund-policy', html: '' },
    'contact-information': { status: 404, url: 'https://shop.test/policies/contact-information', requestedUrl: 'https://shop.test/policies/contact-information', html: '' },
  });
  const res = analyse(s, { now: NOW });
  assert.ok(has(res, 'error', 'is not published (404 at /policies/refund-policy)'));
  assert.ok(has(res, 'info', 'is not published (404 at /policies/contact-information)'));
  assert.ok(has(res, 'error', 'is linked from the home page but the link leads to a 404'));
});

test('shipping policy missing is a warning, not an error', () => {
  const s = store('good', { 'shipping-policy': { status: 404, url: 'u', requestedUrl: 'u', html: '' } });
  const res = analyse(s, { now: NOW });
  assert.ok(has(res, 'warn', 'is not published (404 at /policies/shipping-policy)'));
  assert.strictEqual(res.counts.error, 1); // only the dead footer link
});

test('placeholders and stubs on the bad store are errors, listed once per policy', () => {
  const res = analyse(store('bad'), { now: NOW });
  assert.ok(has(res, 'error', 'has only 19 words'));
  const filler = res.findings.filter((f) => f.scope === 'Refund policy' && f.message.includes('template filler'));
  assert.strictEqual(filler.length, 1);
  for (const what of ['lorem ipsum', '[bracketed placeholder]', 'example.com', 'placeholder email']) assert.ok(filler[0].message.includes(what), what);
});

test('bad store: content gaps, myshopify mention, stale date, duplicates, unlinked footer', () => {
  const res = analyse(store('bad'), { now: NOW });
  assert.ok(has(res, 'warn', 'does not mention cookies'));
  assert.ok(has(res, 'warn', 'does not mention customer rights'));
  assert.ok(has(res, 'warn', 'does not name the governing law'));
  assert.ok(has(res, 'warn', 'does not give delivery times'));
  assert.ok(has(res, 'warn', 'mentions a .myshopify.com address'));
  assert.ok(has(res, 'info', 'last updated in 2021'));
  assert.ok(has(res, 'warn', 'identical text'));
  assert.ok(has(res, 'warn', 'does not link to terms of service, shipping policy'));
  assert.ok(has(res, 'info', 'free-mail address'));
});

test('a recent date is not flagged as stale', () => {
  const res = analyse(store('good'), { now: NOW });
  assert.ok(!has(res, 'info', 'last updated'));
});

test('refund policy without a window, contact route or condition is flagged by severity', () => {
  const body = 'We know that buying online takes trust and we want you to be happy with what you order. If something is not right with your parcel, we will do our very best to put it right for you quickly and fairly. Our small team reads every message and cares about every customer who buys from us.';
  const html = '<div class="shopify-policy__body"><p>' + body + ' ' + body + '</p></div>';
  const s = store('good', { 'refund-policy': { status: 200, url: 'https://shop.test/policies/refund-policy', requestedUrl: 'https://shop.test/policies/refund-policy', html } });
  const res = analyse(s, { now: NOW });
  assert.ok(has(res, 'warn', 'does not state a return window'));
  assert.ok(has(res, 'warn', 'does not say how to start a return'));
  assert.ok(has(res, 'info', 'does not say who pays for return shipping'));
});

test('"all sales are final" counts as stating a return position', () => {
  const body = 'All sales are final. We do not accept returns or exchanges on any order, so please check sizes and details carefully before buying. If your parcel arrives damaged, email help@shop.test with photos within 7 days and we will make it right. Refunds for damaged goods go back to the original payment method.';
  const html = '<div class="shopify-policy__body"><p>' + body + ' ' + body + '</p></div>';
  const res = analyse(store('good', { 'refund-policy': { status: 200, url: 'https://shop.test/policies/refund-policy', requestedUrl: 'https://shop.test/policies/refund-policy', html } }), { now: NOW });
  assert.ok(!has(res, 'warn', 'does not state a return window'));
});

test('contact page with no way to contact is a warning', () => {
  const html = '<div class="shopify-policy__body"><p>We would love to hear from you, whatever is on your mind, so do get in touch through the form on the page.</p></div>';
  const res = analyse(store('good', { 'contact-information': { status: 200, url: 'https://shop.test/policies/contact-information', requestedUrl: 'https://shop.test/policies/contact-information', html } }), { now: NOW });
  assert.ok(has(res, 'warn', 'no email address, phone number or street address'));
});

test('password page redirect stops the run with one error', () => {
  const s = store('good');
  s.home.url = 'https://shop.test/password';
  const res = analyse(s, { now: NOW });
  assert.strictEqual(res.findings.length, 1);
  assert.ok(has(res, 'error', 'storefront password page'));
});

test('blocked and failed requests are warnings that say they were not verified', () => {
  const s = store('good', {
    'refund-policy': { status: 403, url: 'u', requestedUrl: 'u', html: '' },
    'shipping-policy': { error: 'timed out', requestedUrl: 'u' },
    'privacy-policy': { status: 503, url: 'u', requestedUrl: 'u', html: '' },
  });
  const res = analyse(s, { now: NOW });
  assert.ok(has(res, 'warn', 'answered HTTP 403'));
  assert.ok(has(res, 'warn', 'could not be fetched (timed out)'));
  assert.ok(has(res, 'warn', 'answered HTTP 503'));
  assert.strictEqual(res.counts.error, 0);
});

test('policy that redirects elsewhere is noted, one that ends at /password is an error', () => {
  const html = pageFor('good', 'refund-policy');
  const s = store('good', {
    'refund-policy': { status: 200, url: 'https://shop.test/pages/returns', requestedUrl: 'https://shop.test/policies/refund-policy', html },
    'shipping-policy': { status: 200, url: 'https://shop.test/password', requestedUrl: 'https://shop.test/policies/shipping-policy', html: '<p>pw</p>' },
  });
  const res = analyse(s, { now: NOW });
  assert.ok(has(res, 'info', 'redirects to /pages/returns'));
  assert.ok(has(res, 'error', 'redirects to the storefront password page'));
});

test('home page with no policy links at all is a warning', () => {
  const s = store('good');
  s.home.html = '<main><a href="/collections/all">Shop</a></main>';
  const res = analyse(s, { now: NOW });
  assert.ok(has(res, 'warn', 'has no link to any /policies/ page'));
});
