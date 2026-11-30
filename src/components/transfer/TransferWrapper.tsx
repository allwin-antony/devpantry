"use client";

import dynamic from 'next/dynamic';

const TransferClient = dynamic(
  () => import('./TransferClient').then((mod) => mod.TransferClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex w-full h-full min-h-[420px] items-center justify-center text-[var(--text-muted)] font-mono text-xs animate-pulse">
        Loading encrypted P2P transfer…
      </div>
    ),
  }
);

export function TransferWrapper() {
  return <TransferClient />;
}
