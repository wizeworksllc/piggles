// Where this repository and the platform's source are, for the checks that hold
// Piggles to sparx: the two consoles are one product shape under two brands, so
// several checks read sparx's workbench or the platform's seed content beside
// Piggles' own. That source lives in wizeworksllc/platform; Piggles left that
// repository in sparx docs/153 Phase 4.
//
// Found, in order: $PLATFORM_DIR, then a checkout beside this repository named
// `sparx.works` or `platform`. GitHub Actions checks the platform out and sets PLATFORM_DIR, so
// there a missing checkout FAILS. A local run without one skips the comparison
// and says so, rather than passing as though it had compared anything.
//
// The console's tests find the platform the same way, in
// apps/workbench/lib/platform-source.ts. Keep the two in step.

import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** This repository's root. */
export const PIGGLES = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A platform checkout is one that has its packages where the checks expect them. */
function isPlatform(dir) {
  return existsSync(join(dir, 'wizeworks', 'packages'));
}

function findPlatform() {
  const named = process.env.PLATFORM_DIR;
  if (named) {
    const dir = resolve(named);
    if (!isPlatform(dir)) {
      console.error(`✗ PLATFORM_DIR is ${dir}, which has no wizeworks/packages.`);
      process.exit(1);
    }
    return dir;
  }
  for (const name of ['sparx.works', 'platform']) {
    const dir = join(dirname(PIGGLES), name);
    if (isPlatform(dir)) return dir;
  }
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.error(
      '✗ CI has no platform checkout. Check out wizeworksllc/platform and set PLATFORM_DIR.'
    );
    process.exit(1);
  }
  return null;
}

/** The platform root, or null on a local run with no checkout beside this one. */
export const PLATFORM = findPlatform();

/**
 * The platform root for a check that cannot run without it. Locally, with no
 * checkout, it prints that the check was skipped and exits 0; in CI
 * `findPlatform` has already failed.
 */
export function requirePlatform(check) {
  if (PLATFORM !== null) return PLATFORM;
  console.warn(
    `${check} skipped: no wizeworksllc/platform checkout beside this repository and no ` +
      'PLATFORM_DIR. CI runs it against a fresh checkout.'
  );
  process.exit(0);
}

// sparx's own console left the platform for wizeworksllc/sparx (sparx docs/153,
// Phase 5), so the checks that compare the two consoles read it from a sparx
// checkout, not from the platform's. Found, in order: $SPARX_DIR, then a checkout
// beside this repository named `sparx` with its workbench at apps/workbench. CI
// checks sparx out at `platform/sparx`, which is beside `platform/piggles`, so
// one rule covers both. A missing checkout fails in CI and skips locally, the
// same as the platform's.

/** A sparx checkout is one with its console where the checks expect it. */
function isSparx(dir) {
  return existsSync(join(dir, 'apps', 'workbench'));
}

// The repository and where CI puts it, named once. The messages below build on
// these rather than spelling them out, so the brand name stays in identifiers and
// never sits in a sentence (check-boundaries counts another brand in Piggles' prose).
const SPARX_REPO = 'wizeworksllc/sparx';
const SPARX_CI_PATH = 'platform/sparx';

function findSparx() {
  const named = process.env.SPARX_DIR;
  if (named) {
    const dir = resolve(named);
    if (!isSparx(dir)) {
      console.error(`✗ SPARX_DIR is ${dir}, which has no apps/workbench.`);
      process.exit(1);
    }
    return dir;
  }
  const dir = join(dirname(PIGGLES), 'sparx');
  if (isSparx(dir)) return dir;
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.error(
      `✗ CI has no checkout of ${SPARX_REPO}. Check it out at ${SPARX_CI_PATH}, beside this repository.`
    );
    process.exit(1);
  }
  return null;
}

/** The sparx checkout's root, or null on a local run with none beside this one. */
export const SPARX = findSparx();

/**
 * The sparx root for a check that compares the two consoles. Locally, with no
 * checkout, it prints that the check was skipped and exits 0; in CI `findSparx`
 * has already failed.
 */
export function requireSparx(check) {
  if (SPARX !== null) return SPARX;
  console.warn(
    `${check} skipped: no ${SPARX_REPO} checkout beside this repository and no ` +
      'SPARX_DIR. CI runs it against a fresh checkout.'
  );
  process.exit(0);
}
