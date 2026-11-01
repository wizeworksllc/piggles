# syntax=docker/dockerfile:1.7
#
# @piggles/account — getpiggles.com. Sign-up, sign-in, onboarding, provisioning,
# and the money a customer pays WizeWorks. Standalone Next.js on Node 24 alpine,
# built from the repository root:
#
#   docker build -f apps/account/Dockerfile \
#     --secret id=github_packages_token,env=GITHUB_PACKAGES_TOKEN \
#     --secret id=fontawesome_npm_token,env=FONTAWESOME_NPM_TOKEN \
#     -t piggles-account:tag .
#
# Sign-in, sign-up and onboarding run through api-rest (sparx docs/154): this app
# proxies /api/auth to it and mounts no auth server of its own, so it installs no
# database layer. The platform packages it reads (the browser auth client, the
# module roster, the capacity meters, the address table) install from GitHub
# Packages, so only Piggles' own workspace packages are copied in.

ARG NODE_VERSION=24-alpine

FROM node:${NODE_VERSION} AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /repo

# ----- Install + build -----
FROM base AS builder

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json .npmrc ./
COPY apps/account/package.json apps/account/

# Piggles' own: the handoff (both halves), the tokens, the app registry, the art.
# Every workspace member the app DECLARES, directly or through another, must be
# here: the filtered install resolves declarations, and a member left out leaves
# a dangling link the build cannot resolve.
COPY packages/auth-handoff/package.json packages/auth-handoff/
COPY packages/brand/package.json packages/brand/
COPY packages/config/package.json packages/config/
COPY packages/mascot/package.json packages/mascot/
COPY packages/ui/package.json packages/ui/

# Both tokens reach pnpm as env vars for this one command, read from BuildKit
# secret mounts, so neither is COPYed or lands in a layer. GitHub Packages is
# required (the platform packages live there). Font Awesome falls back to empty,
# which pnpm still counts as set: an UNSET variable makes pnpm drop the whole
# .npmrc, registry lines included.
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    --mount=type=secret,id=fontawesome_npm_token \
    --mount=type=secret,id=github_packages_token,required=true \
    FONTAWESOME_NPM_TOKEN="$(cat /run/secrets/fontawesome_npm_token 2>/dev/null || true)" \
    GITHUB_PACKAGES_TOKEN="$(cat /run/secrets/github_packages_token)" \
    pnpm install --frozen-lockfile --filter @piggles/account...

COPY packages/auth-handoff packages/auth-handoff
COPY packages/brand packages/brand
COPY packages/config packages/config
COPY packages/mascot packages/mascot
COPY packages/ui packages/ui
COPY apps/account apps/account

ARG APP_VERSION=dev
ENV NEXT_PUBLIC_APP_VERSION=$APP_VERSION

ARG NEXT_PUBLIC_POSTHOG_KEY
ENV NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST

# Sized when the type program spanned @wizeworksllc/auth and the whole schema
# family. It no longer does, so this is a candidate to lower once a release
# shows the build's real peak.
# Stable server-action ids across builds (SI-2). No secret = Next picks a random key.
RUN --mount=type=secret,id=next_actions_key \
    key="$(cat /run/secrets/next_actions_key 2>/dev/null || true)"; \
    if [ -n "$key" ]; then export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$key"; fi; \
    NODE_OPTIONS=--max-old-space-size=6144 pnpm --filter @piggles/account build

# ----- Production runner -----
FROM node:${NODE_VERSION} AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1

ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /repo/apps/account/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/account/.next/static ./apps/account/.next/static
COPY --from=builder --chown=nextjs:nodejs /repo/apps/account/public ./apps/account/public

USER nextjs

EXPOSE 3000

# The commit this image was built from; WizeLens reports it as the release (SI-2).
ARG WIZELENS_RELEASE=local
ENV WIZELENS_RELEASE=$WIZELENS_RELEASE

CMD ["node", "apps/account/server.js"]
