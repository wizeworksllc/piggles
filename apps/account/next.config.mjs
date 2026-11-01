import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // No `X-Powered-By: Next.js`: it tells a scanner which exploits to try.
  poweredByHeader: false,
  // An ENFORCED baseline CSP of rules no page here can trip. The edge already
  // refuses all framing (X-Frame-Options DENY),
  // and frame-ancestors says the same in CSP terms; base-uri and object-src close
  // the <base> and plugin tricks (WizeLens, 2026-10-29).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
  transpilePackages: [
    '@piggles/brand',
    '@piggles/config',
    '@piggles/mascot',
    '@wizeworksllc/app-kit',
    '@wizeworksllc/auth-client',
    '@wizeworks/silicaui-react',
    // Every platform package this app installs, so it still compiles once they
    // come from GitHub Packages as TypeScript source (docs/153, Phase 3).
    '@wizeworksllc/attribution',
    '@wizeworksllc/auth-client-server',
    '@wizeworksllc/brand-core',
    '@wizeworksllc/links',
    '@wizeworksllc/module-roster',
    '@wizeworksllc/usage-meters',
  ],
  typedRoutes: true,
  // WizeLens patches node:http and reads its own files: load it from node_modules, not a bundle.
  serverExternalPackages: ['@wizeworks/lens-node'],
  output: 'standalone',
  // Trace from the repository root, where pnpm installs every dependency, so the
  // standalone bundle carries `@piggles/*` and the published `@wizeworksllc/*` alike.
  outputFileTracingRoot: join(__dirname, '../../'),
};

export default config;
