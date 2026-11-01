// The checks sparx runs over BOTH consoles, run here against this one.
//
// ── WHY THESE LIVE IN SPARX AND RUN FROM HERE ──────────────────────────────
//
// The Piggles console is the sparx workbench under another brand: the same
// screens, the same plumbing, mostly the same files. sparx guards that shape
// with checks that read both consoles side by side (console parity, the brand
// check, every layout and copy guard that lists `piggles/apps/workbench` beside
// `sparx/apps/workbench`). They were written when both lived in one repository,
// and each one joins `piggles/...` onto the sparx root.
//
// So CI rebuilds that layout instead of forking forty scripts: it checks sparx
// out, checks this repository out at `piggles/` INSIDE it, and runs sparx's own
// scripts unchanged. One copy of each check, and the console here is held to
// the same bar as the one there.
//
//   PLATFORM_DIR=<sparx checkout with this repository at piggles/> \
//     node scripts/platform-checks.mjs
//
// ── WHAT IS NOT IN THE LIST ────────────────────────────────────────────────
//
// sparx's checks about its own repository: which packages publish, Dockerfile paths and dependencies (relative to sparx's
// root, not this one), the database (Prisma selects, migrations, SQL), the
// service environment and the Kubernetes overlays. Those either do not apply
// to a repository that installs the platform as packages, or are proved here
// by other means (the image build proves the Dockerfiles).
//
// check-boundaries IS in the list, although it is mostly about sparx's own
// tree: its Piggles rules (no sparx app code, no `@sparx/*`, no other brand's
// name in Piggles' own words, held to a baseline that may only fall) run only
// when this repository sits at piggles/, which is here.
//
// A NEW cross-console check in sparx is not picked up by itself. Add its name
// below, or it guards only sparx's console.

import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { PIGGLES } from './lib/platform-dir.mjs';

const CHECKS = [
  'check-action-labels',
  'check-american-spelling',
  'check-api-hrefs',
  'check-boundaries',
  'check-app-names',
  'check-automation-health',
  'check-billing-plans',
  'check-brand-wordmark',
  'check-cms-routes',
  'check-color-names',
  'check-column-floor',
  'check-console-parity',
  'check-count-ink',
  'check-counted-in-words',
  'check-counts-before-known',
  'check-country-picker',
  'check-currency-picker',
  'check-date-conversions',
  'check-day-boxes',
  'check-destructive-confirm',
  'check-em-dash',
  'check-exposed-headers',
  'check-field-names',
  'check-host-cores',
  'check-load-error-reason',
  'check-load-failure-words',
  'check-open-targets',
  'check-orphan-surfaces',
  'check-pane-breakpoints',
  'check-pane-load',
  'check-platform-brand',
  'check-price-offers',
  'check-running-meta',
  'check-saved-view-targets',
  'check-scroll-squash',
  'check-select-name-width',
  'check-sellable-terms',
  'check-silica-color-utilities',
  'check-surface-routes',
  'check-table-stack',
  'check-toolbar-glyph',
  'check-toolbar-primary',
  'check-wrap-rows',
];

const named = process.env.PLATFORM_DIR;
if (!named) {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.error(
      '✗ platform-checks: PLATFORM_DIR is not set. CI must check the platform repository out and set it.'
    );
    process.exit(1);
  }
  console.warn(
    'platform-checks skipped: they need a platform checkout with this repository at piggles/ ' +
      'inside it, named by PLATFORM_DIR. CI builds that layout on every pull request.'
  );
  process.exit(0);
}

const PLATFORM = resolve(named);

// The layout is the whole point: checks that scan `piggles/...` under sparx's
// root must be scanning THIS repository, not a stale copy of it.
const inside = join(PLATFORM, 'piggles');
if (!existsSync(inside) || realpathSync(inside) !== realpathSync(PIGGLES)) {
  console.error(
    `✗ platform-checks: ${inside} is not this repository (${PIGGLES}). Check this ` +
      'repository out at piggles/ inside the platform checkout, or the checks read the wrong console.'
  );
  process.exit(1);
}

const failed = [];
for (const name of CHECKS) {
  const script = join(PLATFORM, 'scripts', `${name}.mjs`);
  if (!existsSync(script)) {
    // Renamed or deleted in sparx. Fail by name: skipping it would guard nothing in silence.
    failed.push(`${name} (missing from the platform)`);
    continue;
  }
  const run = spawnSync(process.execPath, [script], { cwd: PLATFORM, encoding: 'utf8' });
  if (run.status === 0) continue;
  failed.push(name);
  console.error(`\n── ${name} ──`);
  process.stdout.write(run.stdout);
  process.stderr.write(run.stderr);
}

if (failed.length > 0) {
  console.error(
    `\n✗ ${String(failed.length)} of ${String(CHECKS.length)} platform check(s) failed: ${failed.join(', ')}`
  );
  process.exit(1);
}
console.log(`✓ all ${String(CHECKS.length)} platform checks pass against this console`);
