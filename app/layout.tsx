import type { Metadata, Viewport } from 'next';
import { Inter, Bebas_Neue, Playfair_Display } from 'next/font/google';
import NextTopLoader from 'nextjs-toploader';
import { HINT_SCRIPT } from '@/lib/visitorHints';
import './globals.css';
import { AuthProvider } from '@/components/layout/AuthProvider';
import StreamRail     from '@/components/layout/StreamRail';
import StarField        from '@/components/StarField';
import GlobalShortcuts  from '@/components/layout/GlobalShortcuts';
import AppUpdates       from '@/components/layout/AppUpdates';
import InstallTip       from '@/components/layout/InstallTip';
import FinishedNudge from '@/components/layout/FinishedNudge';
import PullToRefresh    from '@/components/layout/PullToRefresh';
import RowPlaces        from '@/components/layout/RowPlaces';
import MobileBottomNav  from '@/components/layout/MobileBottomNav';
import WatchProgressTracker from '@/components/stream/WatchProgressTracker';
import PageMotion       from '@/components/layout/PageMotion';
import TabAwayTitle     from '@/components/layout/TabAwayTitle';

// Variable font (no `weight`): Google can serve static Inter weights as
// `/l/font?kit=…&v=…` URLs, which Turbopack's next/font loader fails to resolve
// on Vercel ("next/font/google queries have exactly one entry").
const inter = Inter({
  subsets:  ['latin'],
  variable: '--font-inter',
  display:  'swap',
});

const bebasNeue = Bebas_Neue({
  subsets:  ['latin'],
  weight:   ['400'],
  variable: '--font-display-neue',
  display:  'swap',
});

const playfairDisplay = Playfair_Display({
  subsets:  ['latin'],
  weight:   ['400'],
  style:    ['italic'],
  variable: '--font-serif-playfair',
  display:  'swap',
});

export const metadata: Metadata = {
  title:       'Phantasm — Horror Film Tracker',
  description: 'My horror movie tracker. It started as a Google Sheet; now my friends and I log everything we watch here.',
  // ?v= busts the day-long cache on these files (next.config.ts) after an icon change.
  icons: {
    icon: [
      { url: '/icon.svg?v=4', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png?v=4', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png?v=4', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png?v=4', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/site.webmanifest?v=4',
};

export const viewport: Viewport = {
  width:       'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${bebasNeue.variable} ${playfairDisplay.variable}`} suppressHydrationWarning style={{ background: '#080808' }}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HINT_SCRIPT }} />
        {/* Posters and backdrops. The hero image is fetched with CORS, so it needs its own connection. */}
        <link rel="preconnect" href="https://image.tmdb.org" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://m.media-amazon.com" />
        {/* PWA / mobile theme — prevents white flash and colours OS chrome */}
        <meta name="theme-color" content="#080808" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#080808" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#080808" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Phantasm" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="background-color" content="#080808" />
      </head>
      <body suppressHydrationWarning style={{ background: '#080808' }}>
        <NextTopLoader showSpinner={false} color="#e63232" height={3} />
        <AuthProvider>
          <StreamRail />
          <StarField />
          <main>{children}</main>
          <MobileBottomNav />
          <GlobalShortcuts />
          <WatchProgressTracker />
          <TabAwayTitle />
          <PageMotion />
          <PullToRefresh />
          <RowPlaces />
          <AppUpdates />
          <FinishedNudge />
          <InstallTip />
        </AuthProvider>
      </body>
    </html>
  );
}
