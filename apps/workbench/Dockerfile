# syntax=docker/dockerfile:1.7
#
# @piggles/console — mypiggles.com, the operating console. Standalone Next.js on
# Node 24 alpine, built from the repository root:
#
#   docker build -f apps/workbench/Dockerfile \
#     --secret id=github_packages_token,env=GITHUB_PACKAGES_TOKEN \
#     --secret id=fontawesome_npm_token,env=FONTAWESOME_NPM_TOKEN \
#     -t piggles-console:tag .
#
# The image name is `piggles-console`, not `piggles-workbench`: the directory is
# `apps/workbench` because the console is a workbench-shaped app (it was forked
# from sparx's), but nothing a person or an ops runbook sees should use a word
# this product does not have (RULE #3: the lexicon calls it the console, and the
# package is `@piggles/console`).
#
# The platform libraries the forked surfaces sit on (api-client, cms-editor,
# query, the schema packages, the database-free auth client) install from GitHub
# Packages. None installs the database or an auth server; sparx's
# check-publishable refuses to publish one that would.

ARG NODE_VERSION=24-alpine

FROM node:${NODE_VERSION} AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /repo

# ----- Install + build -----
FROM base AS builder

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json .npmrc ./
COPY apps/workbench/package.json apps/workbench/

# Piggles' own. Every workspace member the app declares, directly or through
# another, must be here: the filtered install resolves declarations, and a
# member left out leaves a dangling link the build cannot resolve.
COPY packages/auth-handoff/package.json packages/auth-handoff/
COPY packages/brand/package.json packages/brand/
COPY packages/config/package.json packages/config/
COPY packages/mascot/package.json packages/mascot/
COPY packages/studio/package.json packages/studio/
COPY packages/ui/package.json packages/ui/

# Both tokens reach pnpm as env vars for this one command, read from BuildKit
# secret mounts, so neither is COPYed or lands in a layer. Font Awesome falls
# back to empty, which pnpm still counts as set: an UNSET variable makes pnpm
# drop the whole .npmrc, registry lines included.
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    --mount=type=secret,id=fontawesome_npm_token \
    --mount=type=secret,id=github_packages_token,required=true \
    FONTAWESOME_NPM_TOKEN="$(cat /run/secrets/fontawesome_npm_token 2>/dev/null || true)" \
    GITHUB_PACKAGES_TOKEN="$(cat /run/secrets/github_packages_token)" \
    pnpm install --frozen-lockfile --filter @piggles/console...

COPY packages/auth-handoff packages/auth-handoff
COPY packages/brand packages/brand
COPY packages/config packages/config
COPY packages/mascot packages/mascot
COPY packages/studio packages/studio
COPY packages/ui packages/ui
COPY apps/workbench apps/workbench

ARG APP_VERSION=dev
ENV NEXT_PUBLIC_APP_VERSION=$APP_VERSION

ARG NEXT_PUBLIC_POSTHOG_KEY
ENV NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST

# NODE_OPTIONS on the RUN line, NOT an ENV — the runner stage is a separate FROM
# and sets its own cap to match the pod's memory limit, which must never be
# shadowed by a build-time value.
#
# The console carries the same surface layer sparx's workbench does, so it hits
# the same wall: `next build` type-checks the whole thing and the program no
# longer fits V8's default ~4 GB. It does not fail as a type error — the worker
# dies with `Ineffective mark-compacts near heap limit` and SIGABRT, which reads
# as a broken build rather than a box that ran short.
# Stable server-action ids across builds (SI-2). No secret = Next picks a random key.
RUN --mount=type=secret,id=next_actions_key \
    key="$(cat /run/secrets/next_actions_key 2>/dev/null || true)"; \
    if [ -n "$key" ]; then export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$key"; fi; \
    NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter @piggles/console build

# ----- Production runner -----
FROM node:${NODE_VERSION} AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1

# Same value as the client bundle, exposed at runtime so /api/version can report
# what this pod serves. During a rolling deploy an old tab (built from A) polls a
# new pod (serving B) → mismatch → the reload prompt.
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /repo/apps/workbench/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/workbench/.next/static ./apps/workbench/.next/static
COPY --from=builder --chown=nextjs:nodejs /repo/apps/workbench/public ./apps/workbench/public

USER nextjs

EXPOSE 3000

# The commit this image was built from; WizeLens reports it as the release (SI-2).
ARG WIZELENS_RELEASE=local
ENV WIZELENS_RELEASE=$WIZELENS_RELEASE

CMD ["node", "apps/workbench/server.js"]
