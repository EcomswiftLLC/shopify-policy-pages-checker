#!/usr/bin/env node
'use strict';

const { analyse } = require('../lib/rules');
const { fetchStore } = require('../lib/fetch');

const HELP = `spp - Shopify policy pages checker

Usage:
  spp check <store>    check the refund, privacy, terms, shipping and contact policies
                       <store> is a domain or URL, e.g. your-store.com

Options:
  --timeout <ms>   per-request timeout (default 15000)
  --delay <ms>     pause between requests (default 0)
  --json           machine-readable output
  --strict         exit 1 on warnings as well as errors
  -h, --help       show this help

It makes six read-only GET requests (the home page and five /policies/ pages).
Exit codes: 0 clean, 1 errors (or warnings with --strict), 2 the tool could not run.
`;

function whole(name, v, min) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min) throw new Error(name + ' needs a whole number of ' + min + ' or more');
  return n;
}

function parseArgs(argv) {
  const args = { _: [], json: false, strict: false, timeout: 15000, delay: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      if (i + 1 >= argv.length) throw new Error(a + ' needs a value');
      return argv[++i];
    };
    if (a === '--json') args.json = true;
    else if (a === '--strict') args.strict = true;
    else if (a === '--timeout') args.timeout = whole(a, val(), 1);
    else if (a === '--delay') args.delay = whole(a, val(), 0);
    else if (a === '-h' || a === '--help') args.help = true;
    else if (a.startsWith('--')) throw new Error('unknown option "' + a + '"');
    else args._.push(a);
  }
  return args;
}

const TAG = { error: '[ERROR]', warn: '[WARN ]', info: '[INFO ]' };

function render(origin, result) {
  const host = new URL(origin).host;
  const lines = [];
  const read = result.checked.map((c) => c.slug + ' (' + c.words + ' words)');
  lines.push(host + ': ' + result.checked.length + ' of ' + result.fetched + ' policy pages published and read' + (read.length ? ': ' + read.join(', ') : ''));
  lines.push('');
  lines.push('Policy check');
  lines.push('');
  if (!result.findings.length) lines.push('No findings.');
  for (const f of result.findings) lines.push(TAG[f.level] + ' ' + f.scope + ': ' + f.message);
  lines.push('');
  lines.push(result.counts.error + ' error(s), ' + result.counts.warn + ' warning(s), ' + result.counts.info + ' info');
  return lines.join('\n');
}

async function main(argv) {
  const args = parseArgs(argv);
  if (args.help || args._[0] !== 'check') {
    if (!args.help && args._[0]) throw new Error('unknown command "' + args._[0] + '"');
    console.log(HELP);
    return args.help ? 0 : 2;
  }
  if (args._.length !== 2) throw new Error('check needs exactly one store URL or domain');
  const store = await fetchStore(args._[1], { timeout: args.timeout, delay: args.delay });
  const result = analyse(store);
  if (args.json) {
    console.log(JSON.stringify({ store: store.origin, ...result }, null, 2));
  } else {
    console.log(render(store.origin, result));
  }
  if (result.counts.error) return 1;
  if (args.strict && result.counts.warn) return 1;
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code; // not process.exit(): on Windows it can crash Node while fetch sockets are still closing
  },
  (err) => {
    console.error('spp: ' + err.message);
    process.exitCode = 2;
  }
);
