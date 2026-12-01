'use client';

import React from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import type { ToolItem } from '@/lib/loaders/toolLoader';

const componentMap: Record<string, React.ComponentType<any>> = {
  'jwt-decoder': dynamic(() => import('./components/JwtDecoder')),
  'image-compressor': dynamic(() => import('./components/ImageCompressor')),
  'png-to-webp': dynamic(() => import('./components/ImageCompressor')),
  'image-resizer': dynamic(() => import('./components/ImageResizer')),
  'image-to-pdf': dynamic(() => import('./components/PdfExamKit')),
  'merge-pdf': dynamic(() => import('./components/PdfExamKit')),
  'compress-pdf': dynamic(() => import('./components/PdfExamKit')),
  'passport-photo-maker': dynamic(() => import('./components/PdfExamKit')),
  'background-remover': dynamic(() => import('./components/BackgroundRemover')),
  'mock-data': dynamic(() => import('./components/MockDataGenerator')),
  'social-preview': dynamic(() => import('./components/SocialPreview')),
  'api-templates': dynamic(() => import('./components/ApiTemplates')),
  'collab': dynamic(() => import('./components/Collab')),
  'transfer': dynamic(() => import('./components/Transfer')),
  'public-apis': dynamic(() => import('./components/PublicApisRegistry')),
  'mcp-registry': dynamic(() => import('./components/McpToolsRegistry')),
  'heic-converter': dynamic(() => import('./components/HeicConverter')),
  'json-to-ts-zod': dynamic(() => import('./components/JsonToTsZod')),
  'json-to-zod': dynamic(() => import('./components/JsonToTsZod')),
  'exif-stripper': dynamic(() => import('./components/ExifStripper')),
  'strip-gps-from-photo': dynamic(() => import('./components/ExifStripper')),
};

export default function ToolsDetailView({ item }: { item: ToolItem }) {
  const Component = componentMap[item.slug];

  if (!Component) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-[var(--text-primary)]">
        <h1 className="text-2xl font-bold mb-4">Tool Not Found</h1>
        <p className="text-[var(--text-secondary)]">The tool component for &ldquo;{item.name}&rdquo; could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[var(--bg-app)]">
      {/* Shared Tool Workbench Bar */}
      <div className="w-full border-b border-[var(--border-dev)] bg-[var(--bg-sidebar)] px-4 sm:px-6 min-h-[40px] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[var(--text-muted)] min-w-0">
          <Link
            href="/tools"
            className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--text-primary)] transition-colors"
          >
            Tools
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
          <span className="hidden sm:inline text-[var(--text-secondary)]">{item.category}</span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60 hidden sm:inline" aria-hidden="true" />
          <span className="text-[var(--text-primary)] font-medium truncate">{item.name}</span>
        </nav>

        <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            <span>Local browser execution</span>
          </span>
          {item.badge && (
            <span className="hidden md:inline-flex px-2 py-0.5 rounded-[4px] border border-[var(--border-dev)] bg-[var(--bg-panel)] text-[var(--text-secondary)]">
              {item.badge}
            </span>
          )}
        </div>
      </div>

      {/* Interactive Tool Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <Component key={item.slug} slug={item.slug} />
      </div>
    </div>
  );
}
