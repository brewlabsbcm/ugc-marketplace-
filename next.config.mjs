// Enforced Content Security Policy (audit M-7; it was report-only before).
// What it stops: scripts, frames and connections to any site not listed
// here, plugins, <base> tricks, forms posting elsewhere, and the site being
// framed by another (clickjacking, audit L-6). So even if a bad link or
// script got onto a page, it couldn't load code from elsewhere or send
// data anywhere but this site and Supabase.
// 'unsafe-inline' scripts are allowed because Next.js writes its page data
// as inline scripts; locking those down needs a nonce on every request,
// which would make every page dynamic. 'unsafe-eval' is development only
// (fast refresh). vercel.live is Vercel's toolbar on preview deployments.
// `next/font/google` self-hosts fonts at build time, and the landing page
// loads only its own files, so Supabase is the only outside connection.
const isDev = process.env.NODE_ENV !== 'production';
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseSocket = supabaseOrigin.replace(/^http/, 'ws');
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://vercel.live https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://vercel.live https://vercel.com",
  // Admin's creator preview plays sample work in place (CreatorPreview.tsx):
  // video files from anywhere, and the hosts lib/sampleLinks.ts embeds.
  "media-src 'self' blob: https:",
  // Plus agreement PDFs shown in place (FilePreview): our own route, which
  // redirects to Supabase Storage, and a picked file before it's uploaded;
  // and scripts shown in place (DocPreview).
  `frame-src 'self' blob:${supabaseOrigin ? ` ${supabaseOrigin}` : ''} https://www.youtube-nocookie.com https://www.instagram.com https://drive.google.com https://docs.google.com https://player.vimeo.com https://vercel.live https://challenges.cloudflare.com`,
  "font-src 'self' data:",
  `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin} ${supabaseSocket}` : ''} https://vercel.live${isDev ? ' ws:' : ''}`,
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Don't announce the framework (audit L-6).
  poweredByHeader: false,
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
        // Every response, the landing page included (audit L-6).
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          // Browsers only ever use https for this site (audit M-9). No preload flag: that is the owner's call.
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          // Browsers only use https for this site from now on (audit M-9).
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Nothing here uses the camera, microphone, location or payments.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
