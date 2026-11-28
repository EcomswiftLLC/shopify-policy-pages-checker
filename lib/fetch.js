'use strict';

const { POLICIES } = require('./rules');

function normaliseBase(input) {
  let u = input.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = 'https://' + u;
  const url = new URL(u);
  return url.origin;
}

async function get(url, timeout) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; shopify-policy-pages-checker)', accept: 'text/html,*/*;q=0.8', connection: 'close' },
      signal: AbortSignal.timeout(timeout),
    });
    const type = res.headers.get('content-type') || '';
    const html = !type || /html/i.test(type) ? await res.text() : '';
    return { status: res.status, url: res.url, requestedUrl: url, html };
  } catch (e) {
    return { error: (e && e.cause && e.cause.code) || (e && e.name === 'TimeoutError' ? 'timed out' : e && e.message) || 'request failed', requestedUrl: url };
  }
}

/** Fetches the home page and each /policies/<slug> page, one at a time. */
async function fetchStore(input, options = {}) {
  const origin = normaliseBase(input);
  const timeout = options.timeout || 15000;
  const delay = options.delay || 0;
  const home = await get(origin + '/', timeout);
  if (home.error) throw new Error('could not reach ' + origin + ' (' + home.error + ')');
  if (home.status >= 400) throw new Error(origin + '/ answered HTTP ' + home.status);
  const policies = {};
  for (const p of POLICIES) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    policies[p.slug] = await get(origin + '/policies/' + p.slug, timeout);
  }
  return { origin, home, policies };
}

module.exports = { fetchStore, normaliseBase };
