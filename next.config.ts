import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  compress: true,
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        // OMDB / IMDb poster CDN
        protocol: 'https',
        hostname: 'm.media-amazon.com',
        pathname: '/images/**',
      },
      {
        // OMDB direct poster URLs
        protocol: 'https',
        hostname: 'img.omdbapi.com',
        pathname: '/**',
      },
      {
        // TMDB backdrops and posters
        protocol: 'https',
        hostname: 'image.tmdb.org',
        pathname: '/t/p/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/avatars/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/(grain\\.png|static\\.png|stamp\\.svg|favicon-.*\\.png|apple-touch-icon\\.png|android-chrome-.*\\.png|maskable-.*\\.png|icon\\.svg|site\\.webmanifest)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: https://m.media-amazon.com https://image.tmdb.org https://img.omdbapi.com",
              "frame-src 'self' https://vidsrc.to https://vidsrc.cc https://vidsrc.pm https://vidsrcme.ru https://vidlink.pro https://www.2embed.cc https://multiembed.mov https://www.youtube.com https://embed.su https://player.autoembed.cc https://autoembed.cc https://vidnest.fun https://*.vidsrc.to https://*.vidsrc.cc https://*.vidsrc.pm https://*.vidsrcme.ru https://*.vidlink.pro https://*.2embed.cc https://*.multiembed.mov https://*.youtube.com https://*.embed.su https://*.autoembed.cc https://*.vidnest.fun",
              "media-src 'self' blob: https://*.vidsrc.to https://*.vidsrc.cc https://*.vidsrc.pm https://*.vidsrcme.ru https://*.vidlink.pro https://*.2embed.cc https://*.multiembed.mov https://*.youtube.com https://*.embed.su https://*.autoembed.cc https://*.vidnest.fun",
              "connect-src 'self' https://*.supabase.co",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
