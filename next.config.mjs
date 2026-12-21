// The Content-Security-Policy is built per request in middleware.ts
// (lib/csp.ts): its script nonce has to be new on every response.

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
