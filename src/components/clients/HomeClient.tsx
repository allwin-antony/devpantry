'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Braces,
  Code2,
  Cpu,
  Database,
  Globe,
  Layers,
  Moon,
  ShieldCheck,
  Sun,
  Terminal,
} from 'lucide-react';
import { DevPantryLogo } from '../DevPantryLogo';
import { useTheme } from '../ThemeProvider';
import { getAllTools } from '@/lib/loaders/toolLoader';

const workflowDiagramSpec = JSON.stringify({
  layout: 'hub',
  alt: 'DevPantry browser tools connected to local JWT, TypeScript, WebP, and PDF outputs',
  ground: 'rings',
  motion: { cycle: 3.2 },
  center: { label: 'DevPantry' },
  spokes: [
    { label: 'JWT', icon: 'json' },
    { label: 'TypeScript', icon: 'typescript' },
    { label: 'WebP', icon: 'nextjs' },
    { label: 'PDF', icon: 'pdf2' },
  ],
});

const allTools = getAllTools();

const CATEGORY_TABS = [
  { id: 'All', label: 'All tools', count: allTools.length },
  { id: 'Developer', label: 'Developer', count: allTools.filter(t => t.category === 'Developer').length },
  { id: 'Media', label: 'Media', count: allTools.filter(t => t.category === 'Media').length },
  { id: 'Mocking', label: 'Mocking', count: allTools.filter(t => t.category === 'Mocking').length },
  { id: 'Collaboration', label: 'Collab', count: allTools.filter(t => t.category === 'Collaboration').length },
] as const;

type WorkspaceTab = (typeof CATEGORY_TABS)[number]['id'];

export function HomeClient() {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('All');

  const visibleWorkspaceTools = useMemo(() => {
    if (activeTab === 'All') return allTools.slice(0, 10);
    return allTools.filter(t => t.category === activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (document.documentElement.dataset.tasteBooted) return;
    document.documentElement.dataset.tasteBooted = '1';
    const loadScript = (src: string) =>
      new Promise<void>(resolve => {
        const s = document.createElement('script');
        s.type = 'module';
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.body.appendChild(s);
      });
    (async () => {
      await loadScript('/assets/system.js');
      await loadScript('/assets/motion/motion.js');
      await loadScript('/assets/layout/layout.js');
      await loadScript('/assets/diagrams/mount.js');
    })();
  }, []);

  return (
    <>
      <header className="nav nav--tone">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">Skip to content</a>
          <a className="nav__logo" href="#top">
            <DevPantryLogo size={24} />
            DevPantry
          </a>

          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <a className="nav__link" href="#features">
                Tools{' '}
                <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
              <div className="nav__menu">
                <div className="wrap grid">
                  <div className="menu-col span-3">
                    <p className="t-label">Code &amp; Data</p>
                    <Link prefetch={false} href="/tools/jwt-decoder">JWT Decoder<span>Inspect headers and claims</span></Link>
                    <Link prefetch={false} href="/tools/json-to-ts-zod">JSON to TS &amp; Zod<span>Generate interfaces and schemas</span></Link>
                    <Link prefetch={false} href="/tools/mock-data">Chaos Mock Data<span>Build edge-case test records</span></Link>
                    <Link prefetch={false} href="/tools/api-templates">API Templates<span>Copy realistic JSON fixtures</span></Link>
                  </div>
                  <div className="menu-col span-3">
                    <p className="t-label">Media &amp; PDFs</p>
                    <Link prefetch={false} href="/tools/image-compressor">Image Compressor<span>Target a KB budget in WebP</span></Link>
                    <Link prefetch={false} href="/tools/background-remover">Background Remover<span>Cut subjects with local AI</span></Link>
                    <Link prefetch={false} href="/tools/heic-converter">HEIC Converter<span>Convert iPhone photos to JPG</span></Link>
                    <Link prefetch={false} href="/tools/image-to-pdf">Image to PDF<span>Combine frames in one file</span></Link>
                  </div>
                  <div className="menu-col span-3">
                    <p className="t-label">P2P &amp; Sharing</p>
                    <Link prefetch={false} href="/tools/collab">Collaborative Editor<span>E2EE WebRTC CRDT room</span></Link>
                    <Link prefetch={false} href="/tools/transfer">P2P File Transfer<span>Encrypted direct file send</span></Link>
                    <Link prefetch={false} href="/tools/social-preview">Social Preview<span>Check OG tags across 6 apps</span></Link>
                    <Link prefetch={false} href="/tools/exif-stripper">EXIF Stripper<span>Remove GPS &amp; camera tags</span></Link>
                  </div>
                  <Link prefetch={false} className="menu-card span-3 start-10" href="/tools/json-to-ts-zod">
                    <div className="panel" data-fx="painterly-landscape" data-fx-seed="11" data-fx-palette='{"bg":"#d9ccb7","surface":"#e9e0d2","ink":"#2a2622","accent":"#a8794a"}' data-fx-params='{"blur":1,"brush":0.35,"slope":0,"hillY":0.3,"horizon":0.62,"drift":0}'>
                      <div className="stage stage--fade-br">
                        <div className="at-corner" style={{ '--ax': '24px', '--ay': '24px' } as React.CSSProperties}>
                          <div className="ui ui-panel ui-code" data-ui="code">
                            <div className="ui-code__tabs">
                              <span className="ui-code__tab is-on"><i className="ui-code__lang">TS</i>schema.ts</span>
                            </div>
                            <pre className="ui-code__pre"><code><span className="ui-code__ln" data-n="1"><span className="k">export const</span> User = z.<span className="f">object</span>({'{'}</span><span className="ui-code__ln is-mark" data-n="2">  id: z.<span className="f">string</span>().<span className="f">uuid</span>(),</span><span className="ui-code__ln" data-n="3">  role: z.<span className="f">enum</span>([<span className="s">&quot;admin&quot;</span>])</span></code></pre>
                          </div>
                        </div>
                      </div>
                    </div>
                    <strong>JSON to TS &amp; Zod</strong>
                    <span className="muted">Paste JSON, copy typed schemas</span>
                  </Link>
                </div>
              </div>
            </div>

            <div className="nav__item">
              <a className="nav__link" href="#assets">
                Assets{' '}
                <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
              <div className="nav__menu">
                <div className="wrap grid">
                  <div className="menu-col span-3">
                    <p className="t-label">Design Assets</p>
                    <Link prefetch={false} href="/fonts">Font Studio<span>Preview 2,180+ font families</span></Link>
                    <Link prefetch={false} href="/icons">SVG Icons<span>Copy 353,000+ vector icons</span></Link>
                  </div>
                  <div className="menu-col span-3">
                    <p className="t-label">Directories</p>
                    <Link prefetch={false} href="/tools/public-apis">Public APIs<span>Browse curated REST endpoints</span></Link>
                    <Link prefetch={false} href="/tools/mcp-registry">AI MCP Registry<span>Discover MCP server tools</span></Link>
                  </div>
                </div>
              </div>
            </div>

            <div className="nav__item"><a className="nav__link" href="#workflows">Workflows</a></div>
            <div className="nav__item"><a className="nav__link" href="#faq">Questions</a></div>
          </nav>

          <div className="nav__actions">
            <button
              type="button"
              onClick={toggleTheme}
              className="dp-theme-btn"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link prefetch={false} className="nav__link" href="/tools">All tools</Link>
            <Link prefetch={false} className="btn btn--primary" href="/icons">Browse SVG icons</Link>
          </div>

          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">
        {/* 1. Hero (triptych) */}
        <section className="hero hero--triptych" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero__grid">
              <div className="span-3">
                <h1 id="hero-h">353,000+ SVG icons and dev tools</h1>
                <p className="hero__lead">
                  Search and copy open-source SVG icons, preview 2,180+ fonts, compress images, and inspect JWTs on your device.
                </p>
              </div>

              <div
                className="ly-collage span-6 start-4"
                role="img"
                data-visual=""
                aria-label="SVG icon search and copy workflow, font preview, and local image compression"
              >
                <div className="ly-collage__set is-on">
                  <div className="ly-piece dp-pc-jwt" style={{ left: '3%', top: '4%', width: '58%' }}>
                    <div className="dp-pc-jwt__head">
                      <span>SVG Icon Library · 238 packs</span>
                      <span className="dp-pc-jwt__tag">Copy SVG</span>
                    </div>
                    <div className="dp-pc-icon-grid" aria-hidden="true">
                      <div className="dp-pc-icon-tile is-selected"><Terminal size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><Braces size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><Code2 size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><ShieldCheck size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><Database size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><Layers size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><Cpu size={18} strokeWidth={1.75} /></div>
                      <div className="dp-pc-icon-tile"><Globe size={18} strokeWidth={1.75} /></div>
                    </div>
                    <div className="dp-pc-jwt__row"><b>Output</b><span>Clean SVG · React JSX · MIT</span></div>
                  </div>

                  <div className="ly-piece dp-pc-font" style={{ left: '48%', top: '38%', width: '48%' }}>
                    <span className="dp-pc-font__meta">Font Studio · 2,180+ families</span>
                    <span className="dp-pc-font__sample">Aa Bb 0123</span>
                    <span className="dp-pc-font__meta">Copy CSS @import &amp; weights</span>
                  </div>

                  <div className="ly-piece dp-pc-img" style={{ left: '32%', top: '72%', width: '64%', height: '24%' }}>
                    <div className="dp-pc-img__row">
                      <span>hero-banner.png → .webp</span>
                      <span className="dp-pc-img__save">−68% (84 KB)</span>
                    </div>
                    <span style={{ color: '#9c9ea3' }}>Processed locally · 0 uploads</span>
                  </div>
                </div>

                <div className="ly-collage__set" aria-hidden="true">
                  <div className="ly-piece dp-pc-zod" style={{ left: '6%', top: '8%', width: '54%' }}>
                    <span className="dp-pc-zod__lbl">TypeScript &amp; Zod output</span>
                    <div className="dp-pc-zod__line">id: z.string().uuid()</div>
                    <div className="dp-pc-zod__line">email: z.string().email()</div>
                    <div className="dp-pc-zod__line">retries: z.number().int()</div>
                  </div>

                  <div className="ly-piece dp-pc-mock" style={{ left: '42%', top: '42%', width: '54%', height: '54%' }}>
                    <span className="dp-pc-jwt__head">JWT Decoder · Local</span>
                    <div className="dp-pc-mock__item"><span>alg</span><span>HS256</span></div>
                    <div className="dp-pc-mock__item"><span>sub</span><span>usr_94812a</span></div>
                    <div className="dp-pc-mock__item"><span>role</span><span>frontend_lead</span></div>
                    <div className="dp-pc-mock__item"><span>exp</span><span>Valid · 2h 14m</span></div>
                  </div>
                </div>
              </div>

              <div className="hero__cta span-3 start-10">
                <Link prefetch={false} className="btn btn--primary" href="/icons">Browse SVG icons</Link>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Workspace (app-frame) */}
        <section className="section" id="workspace">
          <div className="wrap">
            <div className="grid">
              <h2 className="span-5">All 21 browser tools in DevPantry</h2>
              <div className="span-6 start-7">
                <p>
                  PDFs, mock data, API registries, and encrypted P2P collaboration live one click away in the directory.
                </p>
                <Link prefetch={false} className="link" href="/tools">Browse all tools</Link>
              </div>
            </div>

            <div
              className="ui app fill"
              role="img"
              aria-label="DevPantry workspace showing the tool directory beside a live TypeScript and Zod schema inspector"
              data-ui-pause-host=""
            >
              <div className="app__pane app__pane--list">
                <div className="ui ui-panel ui-win" data-ui="window" data-open="Active" data-work="WebGPU" data-done="Ready">
                  <div className="ui-win__bar">
                    <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
                    <span className="ui-win__crumb">DevPantry <i>/</i> <b>Tools</b></span>
                    <span className="ui-spacer" />
                    <span className="ui-win__search" aria-hidden="true">
                      <svg className="ui-icon" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
                      <span className="ui-win__ph">Search</span>
                      <span className="ui-kbd">⌘K</span>
                    </span>
                  </div>
                  <div className="ui-win__body">
                    <nav className="ui-win__side" aria-label="Tool categories">
                      {CATEGORY_TABS.map(tab => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          aria-pressed={activeTab === tab.id}
                          className={`ui-win__nav ${activeTab === tab.id ? 'is-on' : ''}`}
                          style={{ width: '100%', background: 'none', border: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
                        >
                          {tab.label}<em>{tab.count}</em>
                        </button>
                      ))}
                      <span className="ui-win__label">Catalogs</span>
                      <Link prefetch={false} href="/fonts" className="ui-win__nav"><span className="ui-win__hash">#</span>Fonts</Link>
                      <Link prefetch={false} href="/icons" className="ui-win__nav"><span className="ui-win__hash">#</span>Icons</Link>
                    </nav>
                    <div className="ui-win__main">
                      <div className="ui-win__cols" aria-hidden="true">
                        <span>Tool</span><span>Capability</span><span>Category</span><span>Mode</span>
                      </div>
                      <ul className="ui-win__rows">
                        {visibleWorkspaceTools.map((tool, idx) => (
                          <li key={tool.slug} className="ui-win__row" data-row="">
                            <span className="ui-avatar" data-tone={String((idx % 5) + 1)}>{tool.name.slice(0, 2).toUpperCase()}</span>
                            <Link prefetch={false} href={`/tools/${tool.slug}`} className="ui-win__who hover:underline" style={{ color: 'inherit' }}>{tool.name}</Link>
                            <span className="ui-win__sub">{tool.heroTagline || tool.description}</span>
                            <span className="ui-win__st" data-st="">{tool.badge || tool.category}</span>
                            <span className="ui-win__age">Local</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div className="app__pane app__pane--open" data-ui-loop="">
                <div className="ui ui-panel ui-code" data-ui="code">
                  <div className="ui-code__tabs">
                    <span className="ui-code__tab is-on"><i className="ui-code__lang">TS</i>schema.ts</span>
                    <span className="ui-spacer" />
                    <span className="ui-chip ui-chip--plain ui-code__chip" data-code-chip="">Zod v4</span>
                  </div>
                  <pre className="ui-code__pre"><code>
                    <span className="ui-code__ln" data-n="1"><span className="k">import</span> {'{'} z {'}'} <span className="k">from</span> <span className="s">&quot;zod&quot;</span>;</span>
                    <span className="ui-code__ln" data-n="2" data-note="Generated from JSON."><span className="k">export const</span> User = z.<span className="f">object</span>({'{'}</span>
                    <span className="ui-code__ln" data-n="3">  id: z.<span className="f">string</span>().<span className="f">uuid</span>(),</span>
                    <span className="ui-code__ln is-mark" data-n="4">  email: z.<span className="f">string</span>().<span className="f">email</span>(),</span>
                    <span className="ui-code__ln" data-n="5">  role: z.<span className="f">enum</span>([<span className="s">&quot;admin&quot;</span>]),</span>
                    <span className="ui-code__ln" data-n="6">  exp: z.<span className="f">number</span>().<span className="f">int</span>(),</span>
                    <span className="ui-code__ln" data-n="7">{'}'});</span>
                    <span className="ui-code__ln" data-n="8"><span className="k">type</span> U = z.<span className="f">infer</span>&lt;<span className="k">typeof</span> User&gt;;</span>
                    <span className="ui-code__ln" data-n="9"><span className="c">// Local · 0 uploads</span></span>
                    <span className="ui-code__ln" data-n="10"><span className="k">const</span> ok = User.<span className="f">safeParse</span>;</span>
                  </code></pre>
                  <div className="ui-code__hint" data-code-hint="">
                    <span className="ui-dot" />
                    <span data-code-text="">Ready: TypeScript interface and Zod validator matched.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Features 2x2: 4 core companion tools */}
        <section className="section bg-mist" id="features" style={{ '--h': 2 } as React.CSSProperties}>
          <div className="wrap">
            <div className="section-head">
              <h2>
                Fonts, image compression, JSON types, and JWTs.{' '}
                <span className="muted">Four tools one click away.</span>
              </h2>
            </div>

            <div className="grid">
              <Link prefetch={false} href="/fonts" className="card card--row span-6">
                <h3>Preview 2,180+ web fonts</h3>
                <p>Type your own preview text, compare weights, and copy CSS imports for your interface.</p>
                <div
                  className="panel panel--flush"
                  data-fx="painterly-landscape"
                  data-fx-seed="21"
                  data-fx-palette='{"bg":"#d9ccb7","surface":"#e9e0d2","ink":"#2a2622","accent":"#a8794a"}'
                  data-fx-params='{"blur":1,"brush":0.35,"slope":0,"hillY":0.3,"horizon":0.62,"drift":0}'
                >
                  <div className="stage stage--fade-b">
                    <div
                      className="at-rise fit"
                      style={{ '--fit-max': '440px', '--ax': 'max(24px, 50% - 220px)', '--ay': '36px' } as React.CSSProperties}
                    >
                      <div className="ui ui-panel ui-code" data-ui="code">
                        <div className="ui-code__tabs">
                          <span className="ui-code__tab is-on"><i className="ui-code__lang">CSS</i>fonts.css</span>
                          <span className="ui-spacer" />
                          <span className="ui-chip ui-chip--plain ui-code__chip">OFL</span>
                        </div>
                        <pre className="ui-code__pre"><code>
                          <span className="ui-code__ln" data-n="1"><span className="k">@import</span> <span className="s">&quot;epilogue/500.css&quot;</span>;</span>
                          <span className="ui-code__ln" data-n="2"><span className="k">font-family</span>: <span className="s">&quot;Epilogue&quot;</span>, sans-serif;</span>
                          <span className="ui-code__ln is-mark" data-n="3"><span className="k">font-weight</span>: <span className="n">400</span>; <span className="c">/* 2,180+ */</span></span>
                        </code></pre>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>

              <Link prefetch={false} href="/tools/image-compressor" className="card card--row span-6">
                <h3>Compress images in your browser</h3>
                <p>Ship smaller WebP, PNG, or JPEG assets with a target KB budget and zero uploads.</p>
                <div
                  className="panel panel--flush"
                  data-fx="painterly-landscape"
                  data-fx-seed="24"
                  data-fx-palette='{"bg":"#a3b0b6","accent":"#c49a6c"}'
                  data-fx-params='{"blur":1,"brush":0.35,"slope":0,"hillY":0.3,"horizon":0.62,"drift":0}'
                >
                  <div className="stage stage--fade-br">
                    <div
                      className="at-corner wide"
                      style={{ '--w': '580px', '--ax': '28px', '--ay': '32px' } as React.CSSProperties}
                    >
                      <div className="ui ui-files" data-ui="files">
                        <div className="ui-files__status"><span className="ui-dot" /><span>Target KB · 0 uploads</span></div>
                        <ul className="ui-files__grid">
                          <li className="ui-file is-done">
                            <span className="ui-file__icon"><img data-icon="react" src="/assets/icons/react.svg" alt="" width={24} height={22} loading="lazy" /></span>
                            <span className="ui-file__name">hero.webp</span>
                            <span className="ui-file__kind">84 KB (−68%)</span>
                            <span className="ui-file__bar"><i /></span>
                          </li>
                          <li className="ui-file is-done">
                            <span className="ui-file__icon"><img data-icon="json" src="/assets/icons/json.svg" alt="" width={24} height={24} loading="lazy" /></span>
                            <span className="ui-file__name">og-card.png</span>
                            <span className="ui-file__kind">112 KB</span>
                            <span className="ui-file__bar"><i /></span>
                          </li>
                          <li className="ui-file is-done">
                            <span className="ui-file__icon"><img data-icon="file:typescript" src="/assets/icons/file-typescript.svg" alt="" width={24} height={24} loading="lazy" /></span>
                            <span className="ui-file__name">avatar.webp</span>
                            <span className="ui-file__kind">18 KB</span>
                            <span className="ui-file__bar"><i /></span>
                          </li>
                          <li className="ui-file is-done">
                            <span className="ui-file__icon"><img data-icon="pdf2" src="/assets/icons/pdf2.svg" alt="" width={24} height={24} loading="lazy" /></span>
                            <span className="ui-file__name">sheet.pdf</span>
                            <span className="ui-file__kind">Local PDF</span>
                            <span className="ui-file__bar"><i /></span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>

              <Link prefetch={false} href="/tools/json-to-ts-zod" className="card card--row span-6">
                <h3>Turn JSON into TypeScript and Zod</h3>
                <p>Generate strict interfaces and runtime Zod schemas from any API response fixture.</p>
                <div
                  className="panel panel--flush"
                  data-fx="painterly-landscape"
                  data-fx-seed="22"
                  data-fx-palette='{"bg":"#c6d3df","surface":"#d6e0e9","ink":"#25303a","accent":"#3f6a92"}'
                  data-fx-params='{"blur":1,"brush":0.35,"slope":0,"hillY":0.3,"horizon":0.62,"drift":0}'
                >
                  <div className="stage stage--fade-b">
                    <div
                      className="at-corner fit"
                      style={{ '--fit-max': '480px', '--ax': '28px', '--ay': '32px' } as React.CSSProperties}
                      data-ui-loop=""
                    >
                      <div className="ui ui-panel ui-diff" data-ui="diff-review">
                        <div className="ui-diff__head">
                          <span className="ui-diff__tool" aria-hidden="true">
                            <img data-icon="typescript" src="/assets/icons/typescript.svg" alt="" width={20} height={20} loading="lazy" />
                          </span>
                          <span className="ui-diff__repo">devpantry</span>
                          <i className="ui-diff__slash" aria-hidden="true">/</i>
                          <span className="ui-diff__path"><b>order.schema.ts</b></span>
                        </div>
                        <div className="ui-diff__lines">
                          <div className="ui-diff__ln is-del"><i>1</i><i /><span className="ui-diff__code"><span className="k">type</span> Order = <span className="k">any</span>;</span></div>
                          <div className="ui-diff__ln is-target" data-diff-target=""><i>2</i><i>1</i><span className="ui-diff__code"><span className="k">const</span> Order = z.<span className="f">object</span>({'{'} total: z.<span className="f">number</span>() {'}'});</span></div>
                          <div className="ui-diff__sug" data-diff-sug="">
                            <div className="ui-diff__ln is-add"><i /><i>2</i><span className="ui-diff__code"><span className="k">export type</span> Order = z.<span className="f">infer</span>&lt;<span className="k">typeof</span> Order&gt;;</span></div>
                          </div>
                          <div className="ui-diff__thread">
                            <div className="ui-diff__by">
                              <span className="ui-diff__name">Strict schema ready</span>
                              <span className="ui-spacer" />
                              <span className="ui-diff__act" data-diff-act="">
                                <span className="ui-btn ui-btn--sm ui-diff__apply" data-diff-apply=""><span className="ui-diff__lbl">Copy Zod</span><i className="ui-diff__spin" aria-hidden="true" /></span>
                                <span className="ui-chip ui-diff__done">Copied</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>

              <Link prefetch={false} href="/tools/jwt-decoder" className="card card--row span-6">
                <h3>Decode JWTs on your device</h3>
                <p>Inspect token headers, claims, and expiry timestamps without sending secrets to a server.</p>
                <div
                  className="panel panel--flush"
                  data-fx="painterly-landscape"
                  data-fx-seed="23"
                  data-fx-palette='{"bg":"#cdd6c6","surface":"#dce3d6","ink":"#262d24","accent":"#6c8e63"}'
                  data-fx-params='{"blur":1,"brush":0.35,"slope":0,"hillY":0.3,"horizon":0.62,"drift":0}'
                >
                  <div className="stage">
                    <div
                      className="at-rise fit"
                      style={{ '--fit-max': '440px', '--ax': 'max(24px, 50% - 220px)', '--ay': '32px' } as React.CSSProperties}
                    >
                      <div className="ui ui-panel ui-term" data-ui="terminal-run">
                        <div className="ui-term__head">
                          <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
                          <span className="ui-term__title">jwt-decoder</span>
                          <span className="ui-meta">HS256</span>
                        </div>
                        <div className="ui-term__screen" data-term-screen="">
                          <div className="ui-term__track" data-term-track="">
                            <div className="ui-term__ln ui-term__cmd"><span className="ui-term__sig">$</span><span className="ui-term__typed" data-term-cmd="">inspect --verify-local</span></div>
                            <div className="ui-term__ln ui-term__log" data-term-out=""><span className="ui-term__path">sub</span><span className="ui-term__n">usr_94812a</span></div>
                            <div className="ui-term__ln ui-term__log" data-term-out=""><span className="ui-term__path">role</span><span className="ui-term__n">admin</span></div>
                            <div className="ui-term__ln ui-term__log" data-term-out=""><span className="ui-term__path">exp</span><span className="ui-term__n">Valid · 2h</span></div>
                            <div className="ui-term__ln ui-term__done" data-term-out="" data-term-done="">
                              <span className="ui-term__ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 8.3 2.4 2.4 4.6-5" /></svg></span>
                              <b>Verified</b>
                              <span className="ui-term__dim">0 network calls</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Assets & Registries (dark-band) */}
        <section
          className="section ground-inverse"
          id="assets"
        >
          <div className="wrap">
            <div className="section-head">
              <h2>Web fonts, SVG icons, and API registries</h2>
              <p className="t-lead measure">
                Search 2,180+ open-source font families, copy 353,000+ SVG icons, and query public APIs or MCP servers.
              </p>
            </div>

            <div className="grid">
              <Link prefetch={false} href="/fonts" className="card card--row span-4">
                <h3>Preview 2,180+ font families</h3>
                <p>Type your own preview text, compare weights, and copy CSS imports in one click.</p>
                <div className="panel panel--inset" style={{ background: 'var(--p-inv-surface)', padding: 'var(--s-4)', display: 'grid', alignContent: 'space-between' }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', color: 'var(--p-inv-muted)' }}>Urbanist · DM Mono · Playfair</span>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 500, letterSpacing: '-0.03em', color: 'var(--p-inv-ink)' }}>Aa Bb Cc 0123</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', color: 'var(--p-inv-accent)' }}>@import url(...)</span>
                </div>
              </Link>

              <Link prefetch={false} href="/icons" className="card card--row span-4">
                <h3>Copy 353,000+ SVG icons</h3>
                <p>Filter open-source icon sets by name, adjust stroke or size, and copy SVG markup.</p>
                <div className="panel panel--inset" style={{ background: 'var(--p-inv-surface)', padding: 'var(--s-4)', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 'var(--s-3)' }}>
                  <div style={{ display: 'flex', gap: 'var(--s-3)', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className="ic-tile"><img className="ic ic-32" src="/assets/icons/typescript.svg" alt="" width={32} height={32} loading="lazy" /></span>
                    <span className="ic-tile"><img className="ic ic-32" src="/assets/icons/react.svg" alt="" width={32} height={29} loading="lazy" /></span>
                    <span className="ic-tile"><img className="ic ic-32" src="/assets/icons/nextjs.svg" alt="" width={32} height={32} loading="lazy" /></span>
                    <span className="ic-tile"><img className="ic ic-32" src="/assets/icons/nodejs.svg" alt="" width={28} height={32} loading="lazy" /></span>
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', color: 'var(--p-inv-muted)' }}>Lucide · Tabler · Simple Icons</span>
                </div>
              </Link>

              <div className="card card--row span-4">
                <h3>Search APIs and MCP servers</h3>
                <p>Browse 3,000+ public REST endpoints, 4,000+ AI MCP servers, and 17 API response fixtures.</p>
                <div className="panel panel--inset" style={{ background: 'var(--p-inv-surface)', padding: 'var(--s-4)', display: 'grid', alignContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '13px', color: 'var(--p-inv-ink)' }}>
                  <Link prefetch={false} href="/tools/public-apis" style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(24,25,27,0.12)', paddingBottom: '8px', color: 'inherit', textDecoration: 'none' }}>
                    <span>Public APIs →</span><span style={{ color: 'var(--p-inv-muted)' }}>3,000+ APIs</span>
                  </Link>
                  <Link prefetch={false} href="/tools/mcp-registry" style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(24,25,27,0.12)', paddingBottom: '8px', color: 'inherit', textDecoration: 'none' }}>
                    <span>MCP Registry →</span><span style={{ color: 'var(--p-inv-muted)' }}>4,000+ servers</span>
                  </Link>
                  <Link prefetch={false} href="/tools/api-templates" style={{ display: 'flex', justifyContent: 'space-between', color: 'inherit', textDecoration: 'none' }}>
                    <span>API Fixtures →</span><span style={{ color: 'var(--p-inv-muted)' }}>17 standards</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Workflows (split-text-left + diagram) */}
        <section className="section" id="workflows">
          <div className="wrap grid">
            <div className="span-5">
              <h2>Browser tools from input to output</h2>
              <p className="t-lead">
                Every utility runs inside your browser tab using JavaScript, WebGPU, or WebAssembly. Your files and tokens stay on your machine.
              </p>
              <ul className="rows" style={{ marginTop: 'var(--s-5)' }}>
                <li>
                  <Link prefetch={false} className="link" href="/tools/collab">Encrypted P2P code room</Link>
                  <span className="rows__value muted">Yjs · E2EE</span>
                </li>
                <li>
                  <Link prefetch={false} className="link" href="/tools/transfer">Encrypted P2P file transfer</Link>
                  <span className="rows__value muted">WebRTC · AES</span>
                </li>
                <li>
                  <Link prefetch={false} className="link" href="/tools/background-remover">Remove image backgrounds</Link>
                  <span className="rows__value muted">WebGPU AI</span>
                </li>
                <li>
                  <Link prefetch={false} className="link" href="/tools/image-to-pdf">Combine images into a PDF</Link>
                  <span className="rows__value muted">0 uploads</span>
                </li>
                <li>
                  <Link prefetch={false} className="link" href="/guides">Read engineering guides</Link>
                  <span className="rows__value muted">6 deep dives</span>
                </li>
              </ul>
            </div>

            <div className="frame frame--split span-6 start-7">
              <div className="dg" data-diagram={workflowDiagramSpec} />
            </div>
          </div>
        </section>

        {/* 6. FAQ */}
        <section className="section bg-band bg-bleed" id="faq">
          <div className="wrap grid">
            <div className="span-5">
              <h2>Questions about privacy and browser limits</h2>
              <p>
                How local processing works and which tools use a network request.
              </p>
              <Link prefetch={false} className="link" href="/privacy">Read privacy details</Link>
            </div>

            <dl className="faq span-6 start-7">
              <div className="faq__item">
                <dt><h3>Do any tools upload my files or tokens?</h3></dt>
                <dd><p>No. JWT decoding, JSON conversion, mock generation, image compression, background removal, and PDF tools run locally in your browser.</p></dd>
              </div>
              <div className="faq__item">
                <dt><h3>Do I need an account or API key?</h3></dt>
                <dd><p>No. Every tool, font preview, and icon search opens directly with no login or rate limit.</p></dd>
              </div>
              <div className="faq__item">
                <dt><h3>Which features make network requests?</h3></dt>
                <dd><p>Loading Google Font previews, fetching icon packs, and optional peer signaling for the collaborative editor use the network.</p></dd>
              </div>
              <div className="faq__item">
                <dt><h3>Where is the DevPantry tool source?</h3></dt>
                <dd><p>DevPantry is open source under the MIT license on GitHub.</p></dd>
              </div>
              <div className="faq__item">
                <dt><h3>Which browsers run DevPantry tools?</h3></dt>
                <dd><p>Any modern Chromium, Firefox, or Safari browser with WebAssembly and WebCrypto enabled.</p></dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      {/* 7. Close + Footer */}
      <footer className="closing footer--dark ground-inverse" id="contact">
        <div className="wrap">
          <div className="closing__cta close--type">
            <h2>Copy SVG icons or open any tool</h2>
            <p className="t-small muted">No account, no file uploads, and no rate limits on local utilities.</p>
            <Link prefetch={false} className="btn btn--primary btn--xl" href="/icons">Browse SVG icons</Link>
          </div>

          <div className="footer__body">
            <div className="footer__grid grid">
              <div className="span-4">
                <a className="footer__logo" href="#top">
                  <DevPantryLogo size={32} />
                  DevPantry
                </a>
                <p className="muted" style={{ marginTop: 'var(--s-3)', maxWidth: '30ch' }}>
                  Browser-based developer tools, font previews, and SVG icon libraries.
                </p>
              </div>

              <div className="footer__col span-2">
                <h3>Tools</h3>
                <ul>
                  <li><Link prefetch={false} href="/tools">All Tools</Link></li>
                  <li><Link prefetch={false} href="/tools/jwt-decoder">JWT Decoder</Link></li>
                  <li><Link prefetch={false} href="/tools/json-to-ts-zod">JSON to TS &amp; Zod</Link></li>
                  <li><Link prefetch={false} href="/tools/mock-data">Chaos Mock Data</Link></li>
                </ul>
              </div>

              <div className="footer__col span-2">
                <h3>Media</h3>
                <ul>
                  <li><Link prefetch={false} href="/tools/image-compressor">Image Compressor</Link></li>
                  <li><Link prefetch={false} href="/tools/background-remover">Background Remover</Link></li>
                  <li><Link prefetch={false} href="/tools/image-to-pdf">Image to PDF</Link></li>
                  <li><Link prefetch={false} href="/tools/merge-pdf">Merge PDF</Link></li>
                </ul>
              </div>

              <div className="footer__col span-2">
                <h3>Assets</h3>
                <ul>
                  <li><Link prefetch={false} href="/fonts">Font Studio</Link></li>
                  <li><Link prefetch={false} href="/icons">SVG Icons</Link></li>
                  <li><Link prefetch={false} href="/tools/public-apis">Public APIs</Link></li>
                  <li><Link prefetch={false} href="/tools/mcp-registry">AI MCP Registry</Link></li>
                </ul>
              </div>

              <div className="footer__col span-2">
                <h3>Project</h3>
                <ul>
                  <li><Link prefetch={false} href="/guides">Guides</Link></li>
                  <li><Link prefetch={false} href="/about">About</Link></li>
                  <li><Link prefetch={false} href="/privacy">Privacy</Link></li>
                  <li><Link prefetch={false} href="/security">Security</Link></li>
                </ul>
              </div>
            </div>

            <div className="footer__legal">
              <span>DevPantry · 2026</span>
              <Link prefetch={false} href="/privacy">Privacy</Link>
              <Link prefetch={false} href="/security">Security</Link>
              <a href="https://github.com/allwin-antony/devpantry" target="_blank" rel="noopener noreferrer">GitHub</a>
              <button type="button" className="link" onClick={toggleTheme} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }}>
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              <span className="muted">Product names and logos are trademarks of their owners.</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
