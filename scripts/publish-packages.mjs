#!/usr/bin/env node
/**
 * Publishes every package whose package.json version is not yet on npm.
 *
 * The check is against the registry rather than a git diff, which matters here:
 * a first publish has no version bump to detect (the five renamed packages have
 * no npm history at all), a re-run after a half-failed publish needs to skip
 * what already landed, and a squash merge flattens the bump out of the diff.
 * Asking the registry answers "does this version exist" directly, so the job is
 * idempotent and safe to re-run.
 *
 * Usage:
 *   scripts/publish-packages.mjs --dry-run           # what would publish
 *   scripts/publish-packages.mjs                      # publish
 *   scripts/publish-packages.mjs --only astro-better-refs [--only ...]
 *
 * Auth:
 *   In GitHub Actions, npm trusted publishing authenticates through OIDC and
 *   adds provenance, which needs `id-token: write` and npm 11.5.1 or later.
 *   Locally, the script uses whatever `npm login` configured.
 *
 * Exits non-zero if any publish fails, after attempting all the others.
 */
import { execFileSync } from 'child_process';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { listPackages } from './lib/packages.mjs';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const argv = process.argv.slice(2);
const DRY_RUN = argv.includes('--dry-run');
const only = argv.reduce((acc, arg, i) => (arg === '--only' ? [...acc, argv[i + 1]] : acc), []);

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`Usage: scripts/publish-packages.mjs [--dry-run] [--only <name>]...

Publishes any package whose version is not already on npm.
Uses trusted publishing in GitHub Actions, or your npm login locally.`);
  process.exit(0);
}

/** Versions already on the registry, or null when the package is brand new. */
async function publishedVersions(name) {
  const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`, {
    headers: { accept: 'application/vnd.npm.install-v1+json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`registry lookup for ${name} failed: ${res.status} ${res.statusText}`);
  const body = await res.json();
  return { all: Object.keys(body.versions ?? {}), latest: body['dist-tags']?.latest };
}

const packages = listPackages(REPO_ROOT)
  .filter(p => !only.length || only.includes(p.name));

if (only.length) {
  const missing = only.filter(n => !packages.some(p => p.name === n));
  if (missing.length) {
    console.error(`No such package: ${missing.join(', ')}`);
    process.exit(1);
  }
}

console.log(`Checking ${packages.length} package(s) against the registry\n`);

const toPublish = [];
for (const pkg of packages) {
  const registry = await publishedVersions(pkg.name);
  if (registry === null) {
    console.log(`  ${pkg.name}@${pkg.version}  new package, will publish`);
    toPublish.push(pkg);
  } else if (!registry.all.includes(pkg.version)) {
    console.log(`  ${pkg.name}@${pkg.version}  new version (registry latest ${registry.latest}), will publish`);
    toPublish.push(pkg);
  } else {
    console.log(`  ${pkg.name}@${pkg.version}  already published, skipping`);
  }
}

if (!toPublish.length) {
  console.log('\nNothing to publish.');
  process.exit(0);
}

console.log(`\n${DRY_RUN ? 'Would publish' : 'Publishing'} ${toPublish.length} package(s)`);

if (DRY_RUN) {
  for (const pkg of toPublish) console.log(`  ${pkg.name}@${pkg.version}`);
  console.log('\nDry run, nothing published.');
  process.exit(0);
}

const published = [];
const failed = [];

for (const pkg of toPublish) {
  // --access public is required for a first publish; a no-op afterwards.
  const args = ['publish', '--access', 'public'];

  console.log(`\n--- npm ${args.join(' ')}  (${pkg.name}@${pkg.version})`);
  try {
    execFileSync('npm', args, { cwd: pkg.dir, stdio: 'inherit' });
    published.push(`${pkg.name}@${pkg.version}`);
  } catch {
    failed.push(`${pkg.name}@${pkg.version}`);
  }
}

console.log('\n=== Publish summary ===');
for (const p of published) console.log(`  published: ${p}`);
for (const f of failed) console.error(`  FAILED:    ${f}`);
process.exit(failed.length ? 1 : 0);
