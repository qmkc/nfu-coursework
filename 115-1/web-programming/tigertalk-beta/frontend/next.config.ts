import type { NextConfig } from 'next';

// Static export is only turned on for the production deploy build
// (`npm run build:static`). Plain `next dev` / `next build` keep a normal
// server so that the dev-only API proxy (rewrites) can work — `rewrites`
// has no effect on a static export (Next.js warns and ignores it there).
const isStaticBuild = process.env.BUILD_TARGET === 'static';

// Where the PHP backend actually listens during local development.
// Override if XAMPP's Apache is on a different port, e.g. PHP_DEV_ORIGIN=http://localhost:8080
const phpDevOrigin = process.env.PHP_DEV_ORIGIN || 'http://localhost';

const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: ['10.0.20.15'],
  ...(isStaticBuild
    ? { output: 'export' as const }
    : {
        // Next's dev server gzips every response it serves, including
        // proxied ones — for the SSE chat stream that means buffering the
        // whole reply into one gzip burst instead of flushing it live, so
        // every delta appears to arrive at once. Production never hits
        // this (static export, no Next server), so it's dev-only.
        compress: false,
        async rewrites() {
          return [
            {
              source: '/api/:path*',
              destination: `${phpDevOrigin}/api/:path*`,
            },
            {
              source: '/uploads/:path*',
              destination: `${phpDevOrigin}/uploads/:path*`,
            },
          ];
        },
      }),
};

export default nextConfig;
