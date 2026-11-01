#!/usr/bin/env node
// THE AVAILABILITY RULES THE RENDERED MANIFESTS MUST KEEP.
//
// Renders k8s/ with `kubectl kustomize` (client side only, nothing is sent to a
// cluster) and checks each rule against the object it is about. Needs kubectl
// on PATH, as every CI runner has.
//
// These rules came from sparx's check-k8s-overlays.mjs, which held them while
// the three apps ran in sparx-prod. They moved here with the manifests (sparx
// docs/153, Phase 4): a rule left behind in sparx would guard nothing.
//
//   - getpiggles.com is the sign-in authority for all three apps, so the
//     account app runs two pods and a PodDisruptionBudget keeps one up while a
//     node drains. One pod is an outage of sign-in on every node upgrade.
//   - The account app and the console request at least 400Mi: measured at
//     351 MB and 365 MB resident. A request below that lets the scheduler pack
//     them onto a node that cannot hold them.

import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { PIGGLES } from './lib/platform-dir.mjs';

/** The rendered document for kind/name, or ''. */
function findDoc(rendered, kind, name) {
  return (
    rendered
      .split(/^---$/m)
      .find(
        (d) =>
          new RegExp(`^kind: ${kind}$`, 'm').test(d) && new RegExp(`^  name: ${name}$`, 'm').test(d)
      ) ?? ''
  );
}

/** Memory request of a Deployment's first container, in Mi (0 when absent). */
function memoryRequestMi(doc) {
  const m = /requests:\n(?:\s+cpu: \S+\n)?\s+memory: "?(\d+)(Mi|Gi)"?/.exec(doc);
  if (!m) return 0;
  return m[2] === 'Gi' ? Number(m[1]) * 1024 : Number(m[1]);
}

const rendered = execFileSync('kubectl', ['kustomize', join(PIGGLES, 'k8s')], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});

const account = findDoc(rendered, 'Deployment', 'piggles-account');
const console_ = findDoc(rendered, 'Deployment', 'piggles-console');
const accountPdb = findDoc(rendered, 'PodDisruptionBudget', 'piggles-account');

const problems = [];
if (!account) problems.push('the account app (Deployment piggles-account) is not rendered');
if (!console_) problems.push('the console (Deployment piggles-console) is not rendered');
if (account && !/^  replicas: ([2-9]|\d{2,})$/m.test(account)) {
  problems.push('piggles-account must run at least 2 replicas');
}
if (!/minAvailable: 1/.test(accountPdb)) {
  problems.push('piggles-account needs a PodDisruptionBudget with minAvailable: 1');
}
if (account && memoryRequestMi(account) < 400) {
  problems.push('piggles-account must request at least 400Mi (measured 351 MB)');
}
if (console_ && memoryRequestMi(console_) < 400) {
  problems.push('piggles-console must request at least 400Mi (measured 365 MB)');
}

if (problems.length > 0) {
  for (const p of problems) console.error(`✗ k8s: ${p}`);
  process.exit(1);
}
console.log('✓ k8s: the availability rules hold');
