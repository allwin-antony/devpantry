import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '../components/ThemeProvider';
import { AppShell } from '../components/AppShell';
import { FeedbackNudge } from '../components/FeedbackNudge';
import { Analytics } from '../components/Analytics';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
    { media: '(prefers-color-scheme: light)', color: '#f4f4f5' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://devpantry.com'),
  title: {
    default: 'DevPantry — Free Browser-Based Developer Tools',
    template: '%s | DevPantry'
  },
  description: 'Inspect JWTs, generate test data, convert JSON to TypeScript and Zod, and prepare images in your browser. Free tools, fonts, and icons. No account required.',
  authors: [{ name: 'Allwin S Antony', url: 'https://github.com/allwin-antony' }],
  creator: 'DevPantry',
  publisher: 'DevPantry Studio',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://devpantry.com',
    siteName: 'DevPantry Studio',
    title: 'DevPantry — Free Browser-Based Developer Tools',
    description: 'Debug tokens, generate test data, and prepare web assets. Useful tools that process your inputs in your browser.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'DevPantry Developer Suite',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevPantry — Free Browser-Based Developer Tools',
    description: 'Debug tokens, generate test data, and prepare web assets in your browser. No account required.',
    creator: '@devpantry',
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="dark"
      data-type="software"
      data-radius="sharp"
      data-ground="sage"
      data-buttons="pill"
      data-motion=""
    >
      <head>
        <meta name="site-kind" content="software" />
        <meta name="page-type" content="software" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('m-enter','mo-js');setTimeout(function(){document.documentElement.classList.add('m-enter-done')},700);setTimeout(function(){document.documentElement.classList.add('mo-safe')},2500);",
          }}
        />
        <script src="/assets/backgrounds/backgrounds.js" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                '@context': 'https://schema.org',
                '@type': 'WebApplication',
                'name': 'DevPantry',
                'url': 'https://devpantry.com',
                'description': 'The ultimate developer pantry and utility suite: real-time WebRTC P2P collaborative editor, AI background remover, image studio, JWT inspector, 2,180+ typefaces, and 353,000+ vector icons.',
                'applicationCategory': 'DeveloperApplication',
                'operatingSystem': 'All',
                'browserRequirements': 'Requires JavaScript and HTML5',
                'offers': {
                  '@type': 'Offer',
                  'price': '0',
                  'priceCurrency': 'USD'
                },
                'author': {
                  '@type': 'Organization',
                  'name': 'DevPantry Studio',
                  'url': 'https://devpantry.com'
                }
              },
              {
                '@context': 'https://schema.org',
                '@type': 'Organization',
                'name': 'DevPantry',
                'url': 'https://devpantry.com',
                'logo': 'https://devpantry.com/favicon-32x32.png'
              }
            ])
          }}
        />
      </head>
      <body>
        <Analytics />
        <ThemeProvider>
          <AppShell>{children}</AppShell>
          {/* Non-intrusive feedback nudge — fires after tool success or 90s idle */}
          <FeedbackNudge />
        </ThemeProvider>
      </body>
    </html>
  );
}
