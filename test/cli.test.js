'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawn } = require('child_process');
const { createServer } = require('../samples/mock-store');

const BIN = path.join(__dirname, '..', 'bin', 'spp.js');

function run(args) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [BIN, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => resolve({ code, out, err }));
  });
}

function listen(variant) {
  return new Promise((resolve) => {
    const s = createServer(variant);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

test('good store exits 0 and reports no findings', async () => {
  const s = await listen('good');
  try {
    const r = await run(['check', 'http://127.0.0.1:' + s.address().port]);
    assert.strictEqual(r.code, 0, r.err + r.out);
    assert.match(r.out, /5 of 5 policy pages published and read/);
    assert.match(r.out, /No findings\./);
  } finally {
    s.close();
  }
});

test('bad store exits 1 and prints errors, warnings and info', async () => {
  const s = await listen('bad');
  try {
    const r = await run(['check', '127.0.0.1:' + s.address().port.toString()].map((a, i) => (i ? 'http://' + a : a)));
    assert.strictEqual(r.code, 1);
    assert.match(r.out, /\[ERROR\] Refund policy: has only 19 words/);
    assert.match(r.out, /\[WARN \] Privacy policy: does not mention cookies/);
    assert.match(r.out, /\[INFO \] Contact information: is not published/);
    assert.match(r.out, /\d+ error\(s\), \d+ warning\(s\), \d+ info/);
  } finally {
    s.close();
  }
});

test('--json prints machine-readable findings', async () => {
  const s = await listen('bad');
  try {
    const r = await run(['check', 'http://127.0.0.1:' + s.address().port, '--json']);
    const data = JSON.parse(r.out);
    assert.ok(Array.isArray(data.findings) && data.findings.length > 5);
    assert.ok(data.counts.error > 0);
    assert.strictEqual(r.code, 1);
  } finally {
    s.close();
  }
});

test('--strict turns warnings into a failing exit', async () => {
  // the good store has none; an artificial 404 for shipping is a warning only
  const http = require('http');
  const { pageFor, homeFor } = require('../samples/pages');
  const server = http.createServer((req, res) => {
    const m = /^\/policies\/([a-z-]+)$/.exec(req.url);
    const home = homeFor('good').replace(/<li><a href="\/policies\/shipping-policy">[^<]*<\/a><\/li>/, '');
    const html = req.url === '/' ? home : m && m[1] !== 'shipping-policy' ? pageFor('good', m[1]) : null;
    res.writeHead(html ? 200 : 404, { 'content-type': 'text/html' });
    res.end(html || 'nope');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const plain = await run(['check', base]);
    assert.strictEqual(plain.code, 0, plain.out);
    assert.match(plain.out, /Shipping policy: is not published/);
    const strict = await run(['check', base, '--strict']);
    assert.strictEqual(strict.code, 1);
  } finally {
    server.close();
  }
});

test('usage errors and unreachable stores exit 2', async () => {
  assert.strictEqual((await run([])).code, 2);
  assert.strictEqual((await run(['--help'])).code, 0);
  const bad = await run(['check']);
  assert.strictEqual(bad.code, 2);
  assert.match(bad.err, /needs exactly one store/);
  const opt = await run(['check', 'x.test', '--nope']);
  assert.strictEqual(opt.code, 2);
  assert.match(opt.err, /unknown option/);
  const dead = await run(['check', 'http://127.0.0.1:1', '--timeout', '2000']);
  assert.strictEqual(dead.code, 2);
  assert.match(dead.err, /could not reach/);
});
