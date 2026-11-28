#!/usr/bin/env node
'use strict';

// A tiny local "store" so you can try the checker without touching a real shop:
//   node samples/mock-store.js          store whose policies have planted problems (127.0.0.1:8787)
//   node samples/mock-store.js --good   store whose policies are in order
// then, in another terminal:  node bin/spp.js check http://127.0.0.1:8787

const http = require('http');
const { pageFor, homeFor } = require('./pages');

function createServer(variant = 'bad') {
  return http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    const send = (code, body) => {
      res.writeHead(code, { 'content-type': 'text/html' });
      res.end(body || '<p>not found</p>');
    };
    if (u === '/') return send(200, homeFor(variant));
    const m = /^\/policies\/([a-z-]+)$/.exec(u);
    if (m) {
      const html = pageFor(variant, m[1]);
      return html ? send(200, html) : send(404);
    }
    return send(404);
  });
}

module.exports = { createServer };

if (require.main === module) {
  const variant = process.argv.includes('--good') ? 'good' : 'bad';
  createServer(variant).listen(8787, '127.0.0.1', () => {
    console.log('mock store (' + variant + ' policies) on http://127.0.0.1:8787  -  Ctrl+C to stop');
  });
}
