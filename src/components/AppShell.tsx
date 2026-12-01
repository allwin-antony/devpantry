'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Header } from './Header';
import { Footer } from './Footer';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === '/' || pathname === '/index.html';

  useEffect(() => {
    if (isHome) return;
    document.querySelectorAll('link[data-home-taste="1"]').forEach((el) => el.remove());
  }, [isHome]);

  if (isHome) {
    return <>{children}</>;
  }

  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Epilogue:wght@400..700&family=JetBrains+Mono:wght@400;500&display=swap"
        precedence="default"
      />
      <div className="h-screen w-full overflow-x-hidden flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)] selection:bg-[#ff4a1f] selection:text-white transition-colors">
      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 min-h-0 overflow-y-auto min-w-0 flex flex-col relative overflow-x-hidden"
      >
        <div className="flex-1 shrink-0 flex flex-col min-w-0 w-full">
          {children}
        </div>
        <Footer />
      </main>
    </div>
    </>
  );
}
