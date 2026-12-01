import { Metadata } from 'next';
import { HomeClient } from '@/components/clients/HomeClient';
import './home-taste.css';

export const metadata: Metadata = {
  title: 'DevPantry: browser tools for web developers',
  description: 'Decode JWTs, generate edge-case test data, convert JSON to TypeScript and Zod, and prepare images, fonts, and SVG icons in your browser.',
  openGraph: {
    title: 'DevPantry: browser tools for web developers',
    description: 'Decode JWTs, generate test data, and convert assets on your device. 20+ tools, 2,180+ fonts, no account.',
    url: 'https://devpantry.com',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevPantry: browser tools for web developers',
    description: 'Decode JWTs, generate test data, and convert assets on your device. 20+ tools, 2,180+ fonts, no account.',
  },
  alternates: {
    canonical: 'https://devpantry.com',
  },
};

export default function HomePage() {
  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Epilogue:wght@400..700&family=JetBrains+Mono:wght@400;500&display=swap"
        precedence="default"
      />
      <link rel="stylesheet" href="/assets/system.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/cards.css" precedence="default" />
      <link rel="stylesheet" href="/assets/motion/motion.css" precedence="default" />
      <link rel="stylesheet" href="/assets/backgrounds/backgrounds.css" precedence="default" />
      <link rel="stylesheet" href="/assets/layout/layout.css" precedence="default" />
      <link rel="stylesheet" href="/assets/icons/icon.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/base.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/window/fragment.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/code/fragment.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/diff-review/fragment.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/terminal-run/fragment.css" precedence="default" />
      <link rel="stylesheet" href="/assets/ui/files/fragment.css" precedence="default" />
      <link rel="stylesheet" href="/assets/diagrams/diagram.css" precedence="default" />
      <link rel="stylesheet" href="/assets/moments/iris-opens/moment.css" precedence="default" />

      <HomeClient />
    </>
  );
}
