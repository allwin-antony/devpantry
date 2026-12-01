'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Braces, Check, Copy, Share2, Trash2, RotateCcw, Code2 } from 'lucide-react';
import { generateJsonSchemas } from '@/lib/jsonSchema';
import { triggerFeedbackNudge } from '@/lib/feedbackNudge';

const EXAMPLE = JSON.stringify(
  {
    users: [
      { id: 1, name: 'Ada', active: true },
      { id: 2, active: false },
    ],
    nextPage: null,
  },
  null,
  2
);

type Output = 'typescript' | 'zod';

export function JsonToTsZodClient({
  children,
  initialOutput = 'typescript',
}: {
  children?: ReactNode;
  initialOutput?: Output;
}) {
  const [input, setInput] = useState(EXAMPLE);
  const [output, setOutput] = useState<Output>(initialOutput);
  const [copied, setCopied] = useState('');
  const [message, setMessage] = useState('');

  const result = useMemo(() => {
    if (!input.trim()) return { typescript: '', zod: '', error: '' };
    try {
      return { ...generateJsonSchemas(input), error: '' };
    } catch (error) {
      return {
        typescript: '',
        zod: '',
        error: error instanceof Error ? error.message : 'Enter valid JSON.',
      };
    }
  }, [input]);

  const inputStats = useMemo(() => {
    const lines = input ? input.split('\n').length : 0;
    return { lines, chars: input.length };
  }, [input]);

  useEffect(() => {
    if (!window.location.hash.startsWith('#state=')) return;
    try {
      setInput(decodeURIComponent(window.location.hash.slice(7)));
    } catch {
      setMessage('The shared link could not be decoded. Paste your JSON below.');
    }
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (value: string, action: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(action);
      setMessage(
        action === 'share'
          ? 'Share link copied to clipboard.'
          : `${action === 'zod' ? 'Zod schema' : 'TypeScript types'} copied to clipboard.`
      );
      triggerFeedbackNudge(action === 'share' ? 'json-payload-share' : `schema-copy-${action}`);
    } catch {
      setMessage('Clipboard access was unavailable. Select and copy the code manually.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--border-dev)]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center gap-3 text-[var(--text-primary)]">
            <Braces className="w-6 h-6 text-[var(--accent-rose)] shrink-0" aria-hidden="true" />
            <span>{initialOutput === 'zod' ? 'JSON to Zod Schema Generator' : 'JSON to TypeScript & Zod'}</span>
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-2 max-w-2xl">
            {initialOutput === 'zod'
              ? 'Infer a Zod validation schema from a JSON payload. Nested objects, mixed arrays, and optional fields run locally.'
              : 'Convert a JSON payload into strict TypeScript interfaces and a runtime Zod schema inside your browser.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInput(EXAMPLE)}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] border border-[var(--border-dev)] bg-[var(--bg-panel)] hover:border-[var(--text-muted)] text-xs font-mono text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Example</span>
          </button>
          <button
            type="button"
            onClick={() => setInput('')}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] border border-[var(--border-dev)] bg-[var(--bg-panel)] hover:border-[var(--text-muted)] text-xs font-mono text-[var(--text-secondary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={() => copy(`${window.location.origin}${window.location.pathname}#state=${encodeURIComponent(input)}`, 'share')}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] border border-[var(--border-dev)] bg-[var(--bg-panel)] hover:border-[var(--text-muted)] text-xs font-mono text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copied === 'share' ? 'Link copied' : 'Share'}</span>
          </button>
          <button
            type="button"
            disabled={!result[output]}
            onClick={() => copy(result[output], output)}
            className="min-h-[44px] sm:min-h-[36px] px-4 rounded-[4px] bg-[var(--accent-rose)] text-white text-xs font-mono font-medium disabled:opacity-40 inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
          >
            {copied === output ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied === output ? 'Copied' : `Copy ${output === 'zod' ? 'Zod' : 'TypeScript'}`}</span>
          </button>
        </div>
      </header>

      <div aria-live="polite" className="sr-only">
        {message}
      </div>

      {result.error && (
        <p role="alert" className="mt-4 p-3 rounded-[4px] border border-red-500/30 bg-red-500/10 text-xs font-mono text-red-600 dark:text-red-400">
          JSON syntax error: {result.error}
        </p>
      )}

      <div className="grid lg:grid-cols-2 gap-4 mt-5">
        <section className="rounded-[6px] border border-[var(--border-dev)] bg-[var(--bg-panel)] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 flex items-center justify-between gap-3 border-b border-[var(--border-dev)] bg-[var(--bg-sidebar)]">
            <label htmlFor="json-input" className="font-mono font-medium text-xs text-[var(--text-primary)]">
              INPUT · JSON
            </label>
            <button
              type="button"
              disabled={!input.trim() || !!result.error}
              onClick={() => setInput(JSON.stringify(JSON.parse(input), null, 2))}
              className="min-h-[32px] text-xs font-mono text-[var(--accent-rose)] disabled:opacity-40 px-2 hover:underline cursor-pointer"
            >
              Format JSON
            </button>
          </div>
          <textarea
            id="json-input"
            spellCheck={false}
            value={input}
            onChange={event => setInput(event.target.value)}
            placeholder="Paste your JSON here…"
            className="w-full h-72 lg:h-[32rem] resize-y p-4 bg-transparent font-mono text-[13px] leading-relaxed outline-none"
          />
          <div className="px-3.5 py-1.5 border-t border-[var(--border-dev)] bg-[var(--bg-sidebar)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span>{result.error ? 'Invalid syntax' : input.trim() ? 'Valid JSON' : 'Empty'}</span>
            <span>{inputStats.lines} lines · {inputStats.chars} chars</span>
          </div>
        </section>

        <section className="rounded-[6px] border border-[var(--border-dev)] bg-[var(--bg-panel)] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 flex items-center justify-between gap-3 border-b border-[var(--border-dev)] bg-[var(--bg-sidebar)]">
            <div role="tablist" aria-label="Generated code format" className="flex gap-1.5">
              {(initialOutput === 'zod' ? (['zod', 'typescript'] as const) : (['typescript', 'zod'] as const)).map(format => (
                <button
                  key={format}
                  type="button"
                  id={`output-${format}-tab`}
                  role="tab"
                  aria-selected={format === output}
                  aria-controls="generated-code"
                  onClick={() => setOutput(format)}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-mono font-medium transition-colors cursor-pointer ${
                    format === output
                      ? 'bg-[var(--accent-rose)]/15 text-[var(--accent-rose)] border border-[var(--accent-rose)]/40'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {format === 'zod' ? 'Zod schema' : 'TypeScript'}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)]">
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{output === 'zod' ? 'schema.ts' : 'types.ts'}</span>
            </span>
          </div>
          <pre
            id="generated-code"
            role="tabpanel"
            aria-labelledby={`output-${output}-tab`}
            tabIndex={0}
            className="h-72 lg:h-[32rem] overflow-auto p-4 text-[13px] leading-relaxed font-mono whitespace-pre bg-[var(--bg-codebox)] text-[var(--text-code)]"
          >
            <code>{result[output] || 'Paste valid JSON to generate code.'}</code>
          </pre>
          <div className="px-3.5 py-1.5 border-t border-[var(--border-dev)] bg-[var(--bg-sidebar)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span>{message || 'Ready'}</span>
            <span>{result[output] ? `${result[output].split('\n').length} lines` : '0 lines'}</span>
          </div>
        </section>
      </div>
      {children}
    </div>
  );
}
