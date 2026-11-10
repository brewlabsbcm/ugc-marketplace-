// Report-only, not enforced: a wrong enforcing CSP can break hydration
// outright (worse than having none), and there's no way to load this app
// in a browser from this environment to confirm one is correct before
// shipping it. Report-Only mode can't break anything — the browser only
// logs violations to devtools — so it's a safe way to actually gather real
// signal on what a future enforcing policy needs, rather than guessing.
// `next/font/google` self-hosts every font at build time (confirmed: no
// runtime request to fonts.googleapis.com/fonts.gstatic.com), so Supabase
// is the only real external connect-src this app needs.
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  // Admin's creator preview plays sample work in place (CreatorPreview.tsx):
  // video files from anywhere, and the hosts lib/sampleLinks.ts embeds.
  "media-src 'self' https:",
  // Plus agreement PDFs shown in place (FilePreview): our own route, which
  // redirects to Supabase Storage, and a picked file before it's uploaded.
  `frame-src 'self' blob:${supabaseOrigin ? ` ${supabaseOrigin}` : ''} https://www.youtube-nocookie.com https://www.instagram.com https://drive.google.com https://docs.google.com https://player.vimeo.com`,
  "font-src 'self'",
  `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin}` : ''}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Campaign agreements are uploaded through server actions (up to 10 MB,
    // lib/agreements.ts); the default limit is 1 MB.
    serverActions: { bodySizeLimit: '11mb' },
  },
  async redirects() {
    return [
      // The only one of the original three that still points at a route
      // that exists — /client/discover and /client/brief predate the
      // brand/admin rebuild and pointed at a /client/* tree that was never
      // built under that name (this app uses /brand/*), so they're dropped
      // rather than carried forward as dead config.
      { source: '/creator/register', destination: '/become-a-creator/apply', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Baseline hardening on every response, plus the report-only CSP —
        // deliberately not the enforcing `Content-Security-Policy` header,
        // see the comment on `csp` above for why.
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy-Report-Only', value: csp },
        ],
      },
      {
        // The three portals (admin/brand/creator) are the only pages with
        // anything worth protecting from being framed — the marketing
        // landing page has no reason to forbid embedding.
        source: '/(admin|brand|creator)/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none';" },
        ],
      },
    ];
  },
};

export default nextConfig;
