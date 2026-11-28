'use strict';

// A small, forgiving HTML reader. Not a spec-compliant parser: it strips the
// parts of a page that are not content, and pulls out visible text, the first
// <h1>, and <a href> links, which is all the policy checks need.

function decode(s) {
  return s
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (m, n) => {
      const c = Number(n);
      return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m;
    });
}

function stripBlocks(html, tags) {
  let out = html;
  for (const t of tags) out = out.replace(new RegExp('<' + t + '\\b[\\s\\S]*?<\\/' + t + '>', 'gi'), ' ');
  return out;
}

function withoutNonContent(html) {
  return stripBlocks(html.replace(/<!--[\s\S]*?-->/g, ' '), ['script', 'style', 'template', 'noscript', 'svg']);
}

function toText(fragment) {
  return decode(fragment.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Visible text of a policy page's content (not the theme header, menu or footer). */
function policyText(html) {
  let h = withoutNonContent(html);
  const idx = h.search(/class\s*=\s*["'][^"']*shopify-policy__body/i);
  if (idx >= 0) {
    h = h.slice(Math.max(0, h.lastIndexOf('<', idx)));
    const end = h.search(/<\/main>/i);
    if (end >= 0) h = h.slice(0, end);
  } else {
    const main = /<main\b[\s\S]*?<\/main>/i.exec(h);
    h = main ? main[0] : h;
  }
  return toText(stripBlocks(h, ['header', 'footer', 'nav']));
}

function hasPolicyBody(html) {
  return /class\s*=\s*["'][^"']*shopify-policy__body/i.test(html);
}

function firstHeading(html) {
  const m = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(withoutNonContent(html));
  return m ? toText(m[1]) : '';
}

/** Every <a href> in the page (outside script/style/template/noscript) as { href, text }. */
function scanLinks(html) {
  const out = [];
  const h = withoutNonContent(html);
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(h))) {
    const attr = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(m[1]);
    if (!attr) continue;
    out.push({ href: decode(attr[1] !== undefined ? attr[1] : attr[2] !== undefined ? attr[2] : attr[3]), text: toText(m[2]) });
  }
  return out;
}

module.exports = { decode, toText, policyText, hasPolicyBody, firstHeading, scanLinks };
