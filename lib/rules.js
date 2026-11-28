'use strict';

const { policyText, hasPolicyBody, scanLinks } = require('./html');

// The five policy pages Shopify can publish at /policies/<slug>.
const POLICIES = [
  { slug: 'refund-policy', label: 'Refund policy', missing: 'error', minWords: 100 },
  { slug: 'privacy-policy', label: 'Privacy policy', missing: 'error', minWords: 250 },
  { slug: 'terms-of-service', label: 'Terms of service', missing: 'error', minWords: 200 },
  { slug: 'shipping-policy', label: 'Shipping policy', missing: 'warn', minWords: 50 },
  { slug: 'contact-information', label: 'Contact information', missing: 'info', minWords: 0 },
];

const STUB_WORDS = 40; // below this a policy page is a stub, whatever the policy

const PLACEHOLDERS = [
  [/lorem ipsum/i, '"lorem ipsum" filler text'],
  [/\[\s*(your|insert|company|store|business|shop|brand|date|email|name|address|phone|website)[^\]]{0,40}\]/i, 'a [bracketed placeholder]'],
  [/\{\{[^}]{0,60}\}\}/, 'an unrendered {{ template tag }}'],
  [/\b(insert|add|enter)\s+(your\s+)?(company|store|business|email|address|phone|date|name)\b[^.]{0,30}\bhere\b/i, 'an "insert ... here" instruction'],
  [/\byour[- ]?(company|store|business)[- ]?name\b/i, '"your company name"'],
  [/\b(tbd|to be determined)\b/i, '"TBD"'],
  [/\bexample\.(com|org|net)\b/i, 'an example.com address'],
  [/\byour-?email@|\bemail@(your|domain|example)/i, 'a placeholder email address'],
  [/\bxxx+\b/i, '"xxx"'],
];

const FREE_MAIL = /@(gmail|googlemail|yahoo|hotmail|outlook|live|icloud|aol|proton|protonmail)\./i;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const PHONE_RE = /(\+?\d[\d\s().-]{7,}\d)/;
const ADDRESS_RE = /\b\d{1,6}\s+[a-z0-9.' -]{2,40}\s+(street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|way|court|ct|suite|ste)\b/i;

const LEVEL_ORDER = { error: 0, warn: 1, info: 2 };

function norm(text) {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function words(text) {
  return text ? text.split(/\s+/).length : 0;
}

function lastUpdatedYear(text) {
  const m = /\b(last (?:updated|modified|revised)|effective(?: date)?|updated on|revised on)\b[^0-9A-Za-z]{0,6}([A-Za-z]{3,9}\.? \d{1,2}(?:st|nd|rd|th)?,? (\d{4})|(\d{4})-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.](\d{4}))/i.exec(text);
  if (!m) return null;
  return Number(m[3] || m[4] || m[5]);
}

// Each content check: [regex that means "this is covered", level if missing, message].
// These are keyword heuristics: a hit means the topic is mentioned, not that it is well written.
const CONTENT = {
  'refund-policy': [
    [/(\b\d{1,3}\s*[- ]?\s*(calendar |business |working )?days?\b|\b(thirty|sixty|fourteen|seven|ninety)\b[- ](day|days)|all sales are final|no returns|non-?refundable)/i, 'warn',
      'does not state a return window (for example "30 days from delivery") or say that sales are final. This is the first thing a hesitant buyer looks for.'],
    [/(e-?mail|contact (us|our)|reach out|get in touch|return (form|request|portal|label|authori[sz]ation)|start a return|initiate|rma\b|\bportal\b)/i, 'warn',
      'does not say how to start a return (an email address, a form or a returns portal).'],
    [/(return shipping|shipping (costs?|fees?|charges?)|at your (own )?(expense|cost)|pay for (the )?(return )?shipping|free returns?|prepaid (return )?label|return label)/i, 'info',
      'does not say who pays for return shipping.'],
    [/(unused|unworn|undamaged|original packaging|original condition|resalable|resellable|tags attached|final sale|non-?returnable|exceptions?)/i, 'info',
      'does not describe what condition items must be in, or which items cannot be returned.'],
    [/(original (form of )?payment|original payment method|store credit|refund(ed)? (will|to|within)|within \d+ (business )?days|processed within|credited)/i, 'info',
      'does not say how or when a refund is paid out.'],
  ],
  'shipping-policy': [
    [/(process(ed|ing)|handling|dispatch|ships? within|fulfil)/i, 'warn',
      'does not mention order processing or handling time, the days before an order ships.'],
    [/(business days|working days|\d+\s*(-|to|–)\s*\d+\s*days|delivery (time|estimate)|transit|arrive within|delivered within)/i, 'warn',
      'does not give delivery times (for example "3-5 business days").'],
    [/(international|worldwide|countries|domestic|united states|canada|europe|united kingdom|australia|we ship|ship to|shipping destinations?)/i, 'info',
      'does not say where you ship to.'],
    [/(shipping (rates?|costs?|fees?|charges?)|free shipping|flat[- ]rate|calculated at checkout|\$\s?\d|£\s?\d|€\s?\d)/i, 'info',
      'does not say what shipping costs or how it is calculated.'],
  ],
  'privacy-policy': [
    [/cookies?/i, 'warn', 'does not mention cookies. A Shopify storefront sets them, and several privacy laws expect them to be disclosed.'],
    [/(e-?mail|contact (us|our)|data protection officer|privacy (request|officer|team))/i, 'warn',
      'gives no way to contact you about privacy requests (an email address or contact route).'],
    [/(access|delete|deletion|erase|erasure|rectif|portab|opt[- ]?out|do not sell|gdpr|ccpa|cpra|your rights)/i, 'warn',
      'does not mention customer rights (access, deletion, opt-out). Check which privacy laws apply to the markets you sell into.'],
    [/(shopify|third[- ]part(y|ies)|payment (processor|provider)|service providers?|analytics)/i, 'info',
      'does not say who else receives customer data (Shopify, payment processors, analytics).'],
  ],
  'terms-of-service': [
    [/(governing law|governed by|jurisdiction|laws of|courts? of)/i, 'warn', 'does not name the governing law or jurisdiction.'],
    [/(liabilit|warrant|as is|indemnif)/i, 'info', 'does not mention limitation of liability or warranties.'],
    [/(e-?mail|contact (us|our)|questions)/i, 'info', 'does not say how to contact you with questions.'],
  ],
};

function add(findings, level, scope, message, url) {
  findings.push({ level, scope, message, url: url || null });
}

function pathOf(href, baseUrl) {
  try {
    return new URL(href, baseUrl || 'https://store.invalid/').pathname.replace(/\/+$/, '').toLowerCase();
  } catch (e) {
    return '';
  }
}

/**
 * home:     { status, url, html }       the storefront home page
 * policies: { <slug>: { status, url, requestedUrl, html } }   what was fetched at /policies/<slug>
 * options:  { now: Date }
 */
function analyse({ home, policies }, options = {}) {
  const now = options.now || new Date();
  const findings = [];
  const texts = {};
  const emails = new Set();

  const homePw = home && home.url && /\/password\/?$/i.test(pathOf(home.url, home.url));
  if (homePw) {
    add(findings, 'error', 'Store', 'the home page redirects to the storefront password page, so the policy pages cannot be read. Run this against the live, unprotected store.');
    return finish(findings, texts, policies);
  }

  // Which policies does the home page link to?
  const linked = new Set();
  if (home && home.html) {
    for (const l of scanLinks(home.html)) {
      const m = /^\/policies\/([a-z0-9-]+)$/.exec(pathOf(l.href, home.url));
      if (m) linked.add(m[1]);
    }
  }

  const published = [];
  for (const p of POLICIES) {
    const got = policies[p.slug];
    if (!got) continue;
    const url = got.requestedUrl || got.url || '/policies/' + p.slug;
    if (got.error) {
      add(findings, 'warn', p.label, 'could not be fetched (' + got.error + '). Re-run it before relying on this.', url);
      continue;
    }
    if (got.status === 404 || got.status === 410) {
      add(findings, p.missing, p.label, 'is not published (' + got.status + ' at /policies/' + p.slug + '). ' +
        (p.missing === 'info' ? 'Optional, but a visible way to contact you reassures first-time buyers.' : 'Publish it under Settings > Policies in the Shopify admin.'), url);
      if (linked.has(p.slug)) add(findings, 'error', p.label, 'is linked from the home page but the link leads to a ' + got.status + '. Visitors hit a dead end.', url);
      continue;
    }
    if (got.status === 401 || got.status === 403 || got.status === 429) {
      add(findings, 'warn', p.label, 'answered HTTP ' + got.status + ' to an automated request, so it could not be verified. Open it in a browser.', url);
      continue;
    }
    if (got.status >= 500 || got.status < 200) {
      add(findings, 'warn', p.label, 'answered HTTP ' + got.status + '. Re-run it before relying on this; it may be temporary.', url);
      continue;
    }
    if (got.url && /\/password\/?$/i.test(pathOf(got.url, got.url))) {
      add(findings, 'error', p.label, 'redirects to the storefront password page.', url);
      continue;
    }
    if (got.url && got.requestedUrl && pathOf(got.url, got.url) !== pathOf(got.requestedUrl, got.requestedUrl)) {
      add(findings, 'info', p.label, 'redirects to ' + pathOf(got.url, got.url) + '. Shopify itself links to /policies/' + p.slug + ', so the redirect target is what visitors read.', url);
    }

    const text = policyText(got.html || '');
    const n = words(text);
    if (n < STUB_WORDS && !hasPolicyBody(got.html || '') && (got.html || '').length > 3000) {
      add(findings, 'warn', p.label, 'is published, but its text is not in the HTML the server sends (a headless or JavaScript-rendered storefront?), so it could not be read. Open it in a browser.', url);
      continue;
    }
    texts[p.slug] = text;
    published.push(p);
    if (n === 0) {
      add(findings, p.missing === 'info' ? 'warn' : 'error', p.label, 'is published but has no text. Add the policy under Settings > Policies in the Shopify admin.', url);
      continue;
    }

    if (p.minWords && n < STUB_WORDS) {
      add(findings, 'error', p.label, 'has only ' + n + ' word' + (n === 1 ? '' : 's') + ' of content. A published policy this short is a stub; a buyer reads it as "no policy".', url);
    } else if (p.minWords && n < p.minWords) {
      add(findings, 'warn', p.label, 'is short (' + n + ' words, under the ' + p.minWords + ' this kind of page usually has). Short is fine if it is complete; see the notes for what may be missing.', url);
    }

    const seen = [];
    for (const [re, what] of PLACEHOLDERS) {
      const m = re.exec(text);
      if (m) seen.push(what + ' ("' + m[0].slice(0, 40) + '")');
    }
    if (seen.length) {
      add(findings, 'error', p.label, 'still contains template filler: ' + seen.join('; ') + '. Replace it with your real details.', url);
    }
    if (/\.myshopify\.com/i.test(text)) {
      add(findings, 'warn', p.label, 'mentions a .myshopify.com address. Use your primary domain, which is what customers know.', url);
    }

    const year = lastUpdatedYear(text);
    if (year && now.getUTCFullYear() - year >= 2) {
      add(findings, 'info', p.label, 'says it was last updated in ' + year + '. Check it still matches how you operate today.', url);
    }

    if (n >= STUB_WORDS || !p.minWords) {
      for (const [re, level, message] of CONTENT[p.slug] || []) {
        if (!re.test(text)) add(findings, level, p.label, message, url);
      }
    }

    if (p.slug === 'contact-information' && n >= 1) {
      const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
      if (!hasEmail && !PHONE_RE.test(text) && !ADDRESS_RE.test(text)) {
        add(findings, 'warn', p.label, 'has no email address, phone number or street address. A contact page with no way to contact you defeats the point.', url);
      }
    }

    for (const e of text.match(EMAIL_RE) || []) emails.add(e.toLowerCase());
  }

  // Cross-policy checks.
  const slugs = Object.keys(texts);
  for (let i = 0; i < slugs.length; i++) {
    for (let j = i + 1; j < slugs.length; j++) {
      const a = norm(texts[slugs[i]]);
      const b = norm(texts[slugs[j]]);
      if (a.length > 200 && a === b) {
        add(findings, 'warn', 'Policies', 'the ' + slugs[i] + ' and ' + slugs[j] + ' pages have identical text. One of them was probably pasted into both.');
      }
    }
  }
  const domains = new Set(Array.from(emails).filter((e) => !FREE_MAIL.test(e)).map((e) => e.split('@')[1]));
  if (domains.size > 1) {
    add(findings, 'info', 'Policies', 'the policies give email addresses on ' + domains.size + ' different domains (' + Array.from(domains).sort().slice(0, 4).join(', ') + '). Fine if intended; confusing if not.');
  }
  const free = Array.from(emails).filter((e) => FREE_MAIL.test(e));
  if (free.length) {
    add(findings, 'info', 'Policies', 'a free-mail address is published (' + free[0] + '). A mailbox on your own domain looks more established to a first-time buyer.');
  }

  // Linking, from the home page.
  if (home && home.html && published.length) {
    const core = published.filter((p) => p.missing !== 'info');
    const unlinked = core.filter((p) => !linked.has(p.slug));
    if (!linked.size) {
      add(findings, 'warn', 'Home page', 'has no link to any /policies/ page in the HTML the server sends. Shoppers and payment reviewers look for policy links in the footer. (A footer built by JavaScript after the page loads is not visible to this tool.)');
    } else if (unlinked.length) {
      add(findings, 'warn', 'Home page', 'does not link to ' + unlinked.map((p) => p.label.toLowerCase()).join(', ') + ', though ' + (unlinked.length === 1 ? 'it is' : 'they are') + ' published. Add ' + (unlinked.length === 1 ? 'it' : 'them') + ' to the footer menu.');
    }
  }

  return finish(findings, texts, policies);
}

function finish(findings, texts, policies) {
  findings.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  const counts = { error: 0, warn: 0, info: 0 };
  for (const f of findings) counts[f.level]++;
  const checked = Object.keys(texts).map((slug) => ({ slug, words: words(texts[slug]) }));
  return { findings, counts, checked, fetched: Object.keys(policies || {}).length };
}

module.exports = { analyse, POLICIES, STUB_WORDS };
