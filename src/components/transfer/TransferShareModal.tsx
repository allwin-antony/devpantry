"use client";

import React, { useState, useEffect } from 'react';
import { Copy, Check, X, Shield, Lock, Share2, Users, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { triggerFeedbackNudge } from '@/lib/feedbackNudge';

interface TransferShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  password: string;
  onRotateRoom: () => void;
  lockToOnePeer: boolean;
  onToggleLockToOnePeer: (locked: boolean) => void;
}

export function TransferShareModal({
  isOpen,
  onClose,
  roomId,
  password,
  onRotateRoom,
  lockToOnePeer,
  onToggleLockToOnePeer,
}: TransferShareModalProps) {
  const [includePassword, setIncludePassword] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const basePath = `/tools/transfer?room=${roomId}`;
  const fullUrl =
    includePassword && password
      ? `${origin}${basePath}#pwd=${encodeURIComponent(password)}`
      : `${origin}${basePath}`;

  const handleCopy = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      triggerFeedbackNudge('transfer-copy-invite');
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard API may be blocked in non-secure contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-share-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--border-dev)] bg-[var(--bg-panel)] shadow-2xl p-6 z-10 text-left animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-dev)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Share2 size={16} />
            </div>
            <div>
              <h3 id="transfer-share-modal-title" className="text-sm font-semibold text-[var(--text-primary)]">
                Share Encrypted Transfer Link
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Direct peer-to-peer stream — zero server storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)] transition-colors"
            aria-label="Close share modal"
          >
            <X size={16} />
          </button>
        </div>

        <div className="py-4 space-y-4">
          {/* Room ID */}
          <div>
            <label htmlFor="share-modal-room-id" className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
              Room ID
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-modal-room-id"
                type="text"
                readOnly
                value={roomId}
                className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-sm tracking-widest text-center select-all"
              />
              <button
                type="button"
                onClick={() => handleCopy(roomId, 'room-id')}
                className="h-9 px-3 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-sidebar)] hover:bg-[var(--bg-app)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 transition-colors"
              >
                {copiedType === 'room-id' ? (
                  <>
                    <Check size={14} className="text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Decryption Password (Fixed per room; rotate creates a new room) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="share-modal-password" className="text-xs font-medium text-[var(--text-secondary)]">
                Room Password (Fixed)
              </label>
              <button
                type="button"
                onClick={onRotateRoom}
                className="text-[11px] font-medium text-emerald-500 hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw size={11} />
                <span>Rotate Key (New Room)</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="share-modal-password"
                  type={showPassword ? 'text' : 'password'}
                  readOnly
                  value={password}
                  className="w-full h-9 pl-3 pr-9 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-xs select-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button
                type="button"
                disabled={!password}
                onClick={() => handleCopy(password, 'password')}
                className="h-9 px-3 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-sidebar)] hover:bg-[var(--bg-app)] disabled:opacity-50 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 transition-colors"
              >
                {copiedType === 'password' ? (
                  <>
                    <Check size={14} className="text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Passwords stay fixed per room. Rotating the key ends current downloads and replaces the share link.
            </p>
          </div>

          {/* 1-Click Share Link */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="share-modal-link" className="text-xs font-medium text-[var(--text-secondary)]">
                Share Link
              </label>
              {password && (
                <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includePassword}
                    onChange={(e) => setIncludePassword(e.target.checked)}
                    className="rounded border-[var(--border-dev)] text-emerald-500 focus:ring-emerald-500"
                  />
                  <span>Include key in URL hash</span>
                </label>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                id="share-modal-link"
                type="text"
                readOnly
                value={fullUrl}
                className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-xs truncate select-all"
              />
              <button
                type="button"
                onClick={() => handleCopy(fullUrl, 'link')}
                className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                {copiedType === 'link' ? (
                  <>
                    <Check size={14} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 1-to-1 Lock Option */}
          <div className="rounded-xl border border-[var(--border-dev)] bg-[var(--bg-sidebar)] p-3 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Users size={16} className="text-cyan-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  1-to-1 Private Lock
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {lockToOnePeer
                    ? 'Only one verified receiver can download at a time.'
                    : 'Broadcast mode: up to 5 receivers can download from this link.'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Changing this setting creates a new room and ends current downloads.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Private lock (change by creating a new room)"
              aria-checked={lockToOnePeer}
              onClick={() => onToggleLockToOnePeer(!lockToOnePeer)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                lockToOnePeer ? 'bg-emerald-500' : 'bg-[var(--border-dev)]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                  lockToOnePeer ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Zero-Knowledge Notice */}
          <div className="rounded-xl border border-[var(--border-dev)] bg-[var(--bg-app)] p-3 flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)]">
            <Shield size={15} className="text-emerald-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium text-[var(--text-primary)] flex items-center gap-1">
                <Lock size={11} /> Zero-Knowledge End-to-End Encryption
              </p>
              <p>
                The <code className="font-mono text-[var(--text-primary)]">#pwd=...</code> hash stays in the browser and is never sent to the server. Keep this tab open until downloads finish.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
