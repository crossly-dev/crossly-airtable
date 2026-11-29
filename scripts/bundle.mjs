#!/usr/bin/env node
/**
 * Bundle the extension the way `block run` / `block release` do (one browser script from block.json's
 * frontendEntry), to prove every import resolves and the output parses, without an Airtable account.
 * The real upload is `block release` (see .github/workflows/release.yml).
 */
import { build } from 'esbuild';
import { readFileSync, statSync } from 'node:fs';

const { frontendEntry } = JSON.parse(readFileSync('block.json', 'utf8'));
const outfile = 'dist/bundle.js';
await build({
  entryPoints: [frontendEntry],
  bundle: true,
  outfile,
  platform: 'browser',
  target: 'es2019',
  format: 'iife',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});
console.log(`bundled ${frontendEntry} -> ${outfile} (${Math.round(statSync(outfile).size / 1024)} KB)`);
