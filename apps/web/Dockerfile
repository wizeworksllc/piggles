# syntax=docker/dockerfile:1.7
#
# @piggles/web — meetpiggles.com, the marketing site. Standalone Next.js on
# Node 24 alpine, built from the repository root:
#
#   docker build -f apps/web/Dockerfile \
#     --secret id=github_packages_token,env=GITHUB_PACKAGES_TOKEN \
#     --secret id=fontawesome_npm_token,env=FONTAWESOME_NPM_TOKEN \
#     -t piggles-web:tag .
#
# THE SMALLEST IMAGE HERE, and deliberately so. Its one server-side call is the
# header notice, an unauthenticated GET to api-rest that fails closed. No
# database, no auth, which is also why it is the one Piggles surface that can
# ship on its own. A new platform dependency is worth a second look: it would
# mean the marketing site had grown a call it did not have.

ARG NODE_VERSION=24-alpine

FROM node:${NODE_VERSION} AS base
RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /repo

# ----- Install + build -----
FROM base AS builder

# Workspace metadata first — maximises layer cache reuse across source changes.
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json .npmrc ./
COPY apps/web/package.json apps/web/
# Piggles' own workspace members. The platform packages (app-kit, attribution,
# brand-registry, legal) install from GitHub Packages.
COPY packages/brand/package.json packages/brand/
COPY packages/config/package.json packages/config/
COPY packages/mascot/package.json packages/mascot/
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
    pnpm install --frozen-lockfile --filter @piggles/web...

# Every package, ours and the platform's, ships TypeScript source (`exports`
# points at `./src/…`) and the app's `transpilePackages` compiles it, so the
# workspace members' SOURCE has to be here, not just the manifest.
COPY packages/brand packages/brand
COPY packages/config packages/config
COPY packages/mascot packages/mascot
COPY packages/ui packages/ui
COPY apps/web apps/web

# Stamped into the client bundle at build time (NEXT_PUBLIC_* is inlined), and
# exposed again at runtime below so a running pod can report what it is serving.
# Declared right before the build so bumping it never busts the cached dependency
# and source layers above.
ARG APP_VERSION=dev
ENV NEXT_PUBLIC_APP_VERSION=$APP_VERSION

ARG NEXT_PUBLIC_POSTHOG_KEY
ENV NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST

# No NODE_OPTIONS bump here. 44 static routes over a few small packages is
# nowhere near the ceiling the console runs into; adding a cap this build does
# not need would only hide the day it starts to.
# Stable server-action ids across builds (SI-2). No secret = Next picks a random key.
RUN --mount=type=secret,id=next_actions_key \
    key="$(cat /run/secrets/next_actions_key 2>/dev/null || true)"; \
    if [ -n "$key" ]; then export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$key"; fi; \
    pnpm --filter @piggles/web build

# ----- Production runner -----
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1

ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs

# `outputFileTracingRoot` is the repo root, so the standalone tree reproduces the
# repo's own shape and the server entrypoint keeps its full path.
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/.next/static ./apps/web/.next/static
# public/ is NOT bundled into standalone output — and here it is 38 MB of video,
# photography and the mascot, which is most of what this site IS.
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/public ./apps/web/public

USER nextjs

EXPOSE 3000

# The commit this image was built from; WizeLens reports it as the release (SI-2).
ARG WIZELENS_RELEASE=local
ENV WIZELENS_RELEASE=$WIZELENS_RELEASE

CMD ["node", "apps/web/server.js"]
