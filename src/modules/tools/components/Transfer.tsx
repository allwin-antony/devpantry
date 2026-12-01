import { Suspense } from 'react';
import Link from 'next/link';
import { TransferWrapper } from '@/components/transfer/TransferWrapper';

const title = 'Encrypted P2P File Transfer';
const url = 'https://devpantry.com/tools/transfer';

export default function TransferPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: title,
        description: 'Send large files directly between browsers with end-to-end encryption and no server file storage.',
        url,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript and WebRTC',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Tools', item: 'https://devpantry.com/tools' },
          { '@type': 'ListItem', position: 2, name: title, item: url },
        ],
      },
    ],
  };

  return (
    <div className="flex flex-col min-h-full bg-[var(--bg-app)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="min-h-[540px] w-full max-w-5xl mx-auto px-4 py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">{title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Send large files directly from your browser to another person. Free to use, with no account or server file storage.
          </p>
        </header>
        <Suspense fallback={<p className="p-6 text-sm text-[var(--text-secondary)]">Loading file transfer…</p>}>
          <TransferWrapper />
        </Suspense>
      </div>
      <article className="tool-seo-content prose prose-sm max-w-none dark:prose-invert">
        <h2>How to send a file</h2>
        <ol>
          <li>Choose the files you want to send. DevPantry creates a transfer room and a share link.</li>
          <li>Send the link to the recipient. They open it and choose a file to download.</li>
          <li>Keep your tab open and stay online until the recipient finishes downloading.</li>
        </ol>

        <h2>How the transfer protects files</h2>
        <p>
          Peer-to-peer (P2P) means the file goes from one browser to the other. DevPantry uses a signaling server to set up the WebRTC connection. Your browser encrypts the file with 256-bit AES-GCM before sending it. The signaling server does not relay or store the file.
        </p>
        <p>
          The full share link includes the room password. Send it only to the intended recipients. To share the password separately, uncheck <strong>Include key in URL hash</strong> in Share Options.
        </p>

        <h2>File transfer questions</h2>
        <h3>How large can a file be?</h3>
        <p>
          Large downloads work best when the receiving browser can save directly to disk. Otherwise, the browser holds the file in memory before saving it, so available memory limits the download size.
        </p>
        <h3>Can several people use one link?</h3>
        <p>
          Yes. Several recipients can download at the same time by default. The 1-to-1 Private Lock makes a new room for one verified receiver at a time and ends downloads in the old room.
        </p>
        <h3>What if the connection fails?</h3>
        <p>
          Check that both tabs are online, then select <strong>Reconnect to Sender</strong>. Some networks block direct WebRTC connections. If reconnecting does not help, try a different network.
        </p>

        <h2>Related tools and documentation</h2>
        <p>
          Use the <Link href="/tools/collab">encrypted collaborative editor</Link> to work on text together instead of sending copies. Read the <Link href="/security">security architecture</Link> to see how the two tools handle data.
        </p>
      </article>
    </div>
  );
}
