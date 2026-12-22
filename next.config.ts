import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")',
  },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Custom loader: Cloudinary resizes and converts images itself, so Vercel's image-optimisation
    // quota is never used.
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    // Fewer sizes = fewer distinct Cloudinary transformations per photo (Cloudinary bills per
    // transformation and per byte served).
    deviceSizes: [480, 640, 828, 1080, 1200, 1440, 1920],
    imageSizes: [96, 192, 256, 384],
  },
  serverExternalPackages: ['bcryptjs'],
  async headers() {
    // Fixed photos and icons change rarely: let browsers and the CDN keep them for a day.
    const keep = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
    return [
      { source: '/images/:path*', headers: keep },
      { source: '/:path*', headers: securityHeaders },
    ];
  },
};

export default nextConfig;
