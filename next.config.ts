import type { NextConfig } from 'next';

// Panel bir alt klasörde (örn. dijispark.com/gondak) yayınlanacaksa NEXT_PUBLIC_BASE_PATH=/gondak
// Alt alan adında (gondak.dijispark.com) yayınlanacaksa boş bırakın.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

const csp = [
  "default-src 'self'",
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
  "connect-src 'self'",
  "frame-src https://www.instagram.com",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
].join('; ');

// Her yayının kimliği: açık kalan eski sayfalar yeni sürümü fark edip kendini yeniler
const buildId = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`;

const config: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  basePath: basePath || undefined,
  poweredByHeader: false,
  agentRules: false,
  serverExternalPackages: ['exceljs', 'web-push'],
  experimental: { serverActions: { bodySizeLimit: '12mb' }, agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=()' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Service-Worker-Allowed', value: '/' }] },
    ];
  },
};

export default config;
