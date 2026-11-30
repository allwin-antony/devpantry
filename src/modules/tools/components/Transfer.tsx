import { Suspense } from 'react';
import { TransferWrapper } from '@/components/transfer/TransferWrapper';

export default function TransferPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'DevPantry Encrypted P2P File Transfer',
    description:
      'Stream large files directly browser-to-browser using WebRTC DataChannels and 256-bit AES-GCM client-side encryption with zero server storage.',
    url: 'https://devpantry.com/tools/transfer',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return (
    <div className="flex flex-col min-h-full bg-[var(--bg-app)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h1 className="sr-only">Encrypted P2P Large File Transfer</h1>
      <div className="min-h-[540px]">
        <Suspense fallback={<p className="p-6 text-sm text-[var(--text-secondary)]">Loading file transfer…</p>}>
          <TransferWrapper />
        </Suspense>
      </div>
      <article className="tool-seo-content prose prose-sm max-w-none dark:prose-invert">
        <h2>Transfer large files directly with zero-knowledge encryption</h2>
        <p>
          Select one or more files to generate a private share link. Your browser splits files into chunks and encrypts them with 256-bit AES-GCM before sending them over a direct WebRTC DataChannel.
        </p>
        <h3>How peer-to-peer signaling works</h3>
        <p>
          A lightweight WebSocket signaling room brokers the initial WebRTC handshake, while the URL hash carries the decryption key so the server never sees your password, filenames, or file contents.
        </p>
        <h3>Multi-peer broadcast or 1-to-1 lock</h3>
        <p>
          By default, multiple receivers can download from the same share link concurrently. Changing the 1-to-1 Private Lock in Share Options creates a new link and ends current downloads.
        </p>
      </article>
    </div>
  );
}
