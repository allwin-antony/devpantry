"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Upload,
  Download,
  Lock,
  Copy,
  Check,
  Share2,
  Users,
  File as FileIcon,
  X,
  AlertCircle,
  Loader2,
  HardDriveDownload,
  ArrowRight,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { deriveKey } from '@/lib/collaboration/crypto';
import {
  P2PFileSender,
  P2PFileReceiver,
  type TransferFileMeta,
  type PeerProgress,
  type PeerTransferStatus,
} from '@/lib/transfer/p2pTransfer';
import { TransferShareModal } from './TransferShareModal';
import { triggerFeedbackNudge } from '@/lib/feedbackNudge';

function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function generatePassword(): string {
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
}

function formatSpeed(bps: number): string {
  if (!bps || bps <= 0) return '0 KB/s';
  return `${formatBytes(bps)}/s`;
}

function parseShareInput(raw: string): { room: string; pwd?: string } {
  const trimmed = raw.trim();
  if (trimmed.includes('room=') || trimmed.startsWith('http')) {
    try {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://devpantry.com${trimmed.startsWith('/') ? '' : '/'}${trimmed}`);
      const room = url.searchParams.get('room')?.trim().toUpperCase() || '';
      const pwd = new URLSearchParams(url.hash.slice(1)).get('pwd') || undefined;
      if (room) return { room, pwd };
    } catch {
      // Fall back to plain room ID
    }
  }
  return { room: trimmed.toUpperCase() };
}

export function TransferClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlRoom = searchParams.get('room');

  const [mode, setMode] = useState<'idle' | 'send' | 'receive'>(urlRoom ? 'receive' : 'idle');
  const [roomId, setRoomId] = useState<string>(urlRoom || '');
  const [password, setPassword] = useState<string>('');

  // Sender state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [lockToOnePeer, setLockToOnePeer] = useState(false);
  const [peers, setPeers] = useState<PeerProgress[]>([]);
  const [signalingState, setSignalingState] = useState<'connecting' | 'connected' | 'reconnecting' | 'disconnected'>('disconnected');
  const [isStartingSender, setIsStartingSender] = useState(false);
  const [senderError, setSenderError] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const senderRef = useRef<P2PFileSender | null>(null);
  const sendAttemptRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Receiver state
  const [joinRoomInput, setJoinRoomInput] = useState(urlRoom || '');
  const [joinPasswordInput, setJoinPasswordInput] = useState('');
  const [showJoinPassword, setShowJoinPassword] = useState(false);
  const [receiverStatus, setReceiverStatus] = useState<PeerTransferStatus>('connecting');
  const [receiverError, setReceiverError] = useState<string | null>(null);
  const [manifestFiles, setManifestFiles] = useState<TransferFileMeta[]>([]);
  const [activeDownload, setActiveDownload] = useState<{
    fileId: number;
    bytesReceived: number;
    totalBytes: number;
    speedBps: number;
  } | null>(null);
  const [pendingFileId, setPendingFileId] = useState<number | null>(null);
  const [failedFileId, setFailedFileId] = useState<number | null>(null);
  const [completedDownloads, setCompletedDownloads] = useState<
    Record<number, { savedToDisk: boolean }>
  >({});
  const receiverRef = useRef<P2PFileReceiver | null>(null);
  const receiveAttemptRef = useRef<number>(0);
  const pendingDownloadRef = useRef<{ receiver: P2PFileReceiver; fileId: number } | null>(null);

  const supportsFileSystemAccess =
    typeof window !== 'undefined' && 'showSaveFilePicker' in window;

  const stopSender = useCallback(() => {
    sendAttemptRef.current++;
    const sender = senderRef.current;
    senderRef.current = null;
    sender?.destroy();
  }, []);

  const stopReceiver = useCallback(() => {
    receiveAttemptRef.current++;
    pendingDownloadRef.current = null;
    const receiver = receiverRef.current;
    receiverRef.current = null;
    receiver?.destroy();
  }, []);

  const finishDownload = useCallback((receiver: P2PFileReceiver, failed = false) => {
    const pending = pendingDownloadRef.current;
    if (pending?.receiver !== receiver) return;
    pendingDownloadRef.current = null;
    setPendingFileId(null);
    if (failed) setFailedFileId(pending.fileId);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSender();
      stopReceiver();
    };
  }, [stopSender, stopReceiver]);

  const startReceiving = useCallback(
    async (targetRoom: string, targetPassword: string) => {
      if (!targetRoom.trim() || !targetPassword) return;

      stopSender();
      stopReceiver();
      const attemptId = receiveAttemptRef.current;
      setMode('receive');
      setRoomId(targetRoom.trim());
      setPassword(targetPassword);
      setReceiverStatus('connecting');
      setReceiverError(null);
      setManifestFiles([]);
      setActiveDownload(null);
      setPendingFileId(null);
      setFailedFileId(null);
      setCompletedDownloads({});

      try {
        const salt = new TextEncoder().encode(targetRoom.trim());
        const key = await deriveKey(targetPassword, salt);

        // Abort if unmounted or superseded by a newer attempt while deriving key
        if (attemptId !== receiveAttemptRef.current) return;

        const sessionPeerId =
          typeof crypto !== 'undefined' ? crypto.randomUUID() : Math.random().toString(36).slice(2);
        const receiver = new P2PFileReceiver(targetRoom.trim(), sessionPeerId, key);
        receiver.onStatusChange = (status, error) => {
          if (receiverRef.current !== receiver) return;
          setReceiverStatus(status);
          if (error) setReceiverError(error);
          else if (status === 'connected') setReceiverError(null);
          if (status !== 'connected' && status !== 'transferring' && status !== 'completed') {
            finishDownload(receiver, true);
          }
        };
        receiver.onManifest = (files) => {
          if (receiverRef.current === receiver) setManifestFiles(files);
        };
        receiver.onProgress = (progress) => {
          if (receiverRef.current === receiver) setActiveDownload(progress);
        };
        receiver.onFileCompleted = (fileMeta, blobUrl) => {
          if (receiverRef.current !== receiver) {
            if (blobUrl) URL.revokeObjectURL(blobUrl);
            return;
          }
          finishDownload(receiver);
          setActiveDownload(null);
          setFailedFileId(null);
          setCompletedDownloads((prev) => ({
            ...prev,
            [fileMeta.fileId]: {
              savedToDisk: !blobUrl,
            },
          }));
          triggerFeedbackNudge('transfer-file-completed');
          if (blobUrl) {
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = fileMeta.name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
          }
        };

        receiverRef.current = receiver;
        receiver.connect();
      } catch (err) {
        if (attemptId !== receiveAttemptRef.current) return;
        stopReceiver();
        setReceiverStatus('disconnected');
        setReceiverError(err instanceof Error ? err.message : 'Failed to initialize decryption');
      }
    },
    [finishDownload, stopSender, stopReceiver]
  );

  // Auto-join if URL has ?room=...#pwd=...
  useEffect(() => {
    if (!urlRoom) return;
    setJoinRoomInput(urlRoom);

    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const decodedPwd = new URLSearchParams(hash.slice(1)).get('pwd');
    if (decodedPwd) {
      setJoinPasswordInput(decodedPwd);
      void startReceiving(urlRoom, decodedPwd);
    } else {
      stopSender();
      setMode('receive');
      setPassword('');
    }

    return stopReceiver;
  }, [urlRoom, startReceiving, stopSender, stopReceiver]);

  const startSending = async (filesToSend: File[], locked: boolean) => {
    if (filesToSend.length === 0) return;

    stopSender();
    const attemptId = sendAttemptRef.current;
    setRoomId('');
    setPassword('');
    setPeers([]);
    setCopiedLink(false);
    setLockToOnePeer(locked);
    setSelectedFiles(filesToSend);
    setMode('send');
    setSignalingState('connecting');
    setSenderError(null);
    setIsStartingSender(true);

    try {
      const newRoomId = generateRoomId();
      const newPassword = generatePassword();
      const salt = new TextEncoder().encode(newRoomId);
      const key = await deriveKey(newPassword, salt);
      if (attemptId !== sendAttemptRef.current) return;

      const sender = new P2PFileSender(newRoomId, crypto.randomUUID(), key, filesToSend, {
        lockToOnePeer: locked,
      });
      sender.onPeersChange = (list) => {
        if (senderRef.current === sender) setPeers(list);
      };
      sender.onSignalingState = (state) => {
        if (senderRef.current === sender) setSignalingState(state);
      };
      senderRef.current = sender;
      sender.start();
      setRoomId(newRoomId);
      setPassword(newPassword);
    } catch (err) {
      if (attemptId !== sendAttemptRef.current) return;
      stopSender();
      setIsStartingSender(false);
      setSignalingState('disconnected');
      setSenderError(err instanceof Error ? err.message : 'Failed to start the room.');
    } finally {
      if (attemptId === sendAttemptRef.current) setIsStartingSender(false);
    }
  };

  const handleFilePick = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || (mode === 'send' && isStartingSender)) return;
    const filesArray = Array.from(fileList);
    if (mode === 'send' && senderRef.current) {
      const merged = [...selectedFiles, ...filesArray];
      setSelectedFiles(merged);
      senderRef.current.setFiles(merged);
    } else {
      void startSending(mode === 'send' ? [...selectedFiles, ...filesArray] : filesArray, lockToOnePeer);
    }
  };

  const handleRemoveFile = (indexToRemove: number) => {
    if (isStartingSender) return;
    const next = selectedFiles.filter((_, idx) => idx !== indexToRemove);
    if (next.length === 0) {
      handleReset();
      return;
    }
    setSelectedFiles(next);
    senderRef.current?.setFiles(next);
  };

  const handleReset = () => {
    stopSender();
    stopReceiver();
    setIsStartingSender(false);
    setIsShareModalOpen(false);
    setSenderError(null);
    setSelectedFiles([]);
    setPeers([]);
    setManifestFiles([]);
    setCompletedDownloads({});
    setActiveDownload(null);
    setPendingFileId(null);
    setFailedFileId(null);
    setReceiverError(null);
    setRoomId('');
    setPassword('');
    setMode('idle');
    router.replace('/tools/transfer');
  };

  const handleCopyShareLink = async () => {
    if (typeof window === 'undefined' || !roomId || signalingState !== 'connected') return;
    const url = `${window.location.origin}/tools/transfer?room=${roomId}#pwd=${encodeURIComponent(password)}`;
    try {
      await navigator.clipboard.writeText(url);
      triggerFeedbackNudge('transfer-copy-invite');
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API may be blocked in non-secure contexts
    }
  };

  const handleDownloadFile = async (fileMeta: TransferFileMeta) => {
    const receiver = receiverRef.current;
    if (!receiver?.isReady || pendingDownloadRef.current) return;
    const download = { receiver, fileId: fileMeta.fileId };
    pendingDownloadRef.current = download;
    setPendingFileId(fileMeta.fileId);
    setReceiverError(null);
    setFailedFileId(null);

    let writableStream: FileSystemWritableFileStream | null = null;
    let requested = false;
    try {
      if (supportsFileSystemAccess) {
        try {
          const handle = await (window as unknown as {
            showSaveFilePicker: (opts: { suggestedName: string }) => Promise<FileSystemFileHandle>;
          }).showSaveFilePicker({ suggestedName: fileMeta.name });
          writableStream = await handle.createWritable();
        } catch (err: unknown) {
          // User cancelled the save dialog
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          // Fallback to in-memory Blob if picker fails
          writableStream = null;
        }
      }

      if (pendingDownloadRef.current !== download) return;
      const destination = writableStream;
      writableStream = null;
      await receiver.requestFile(fileMeta, destination);
      requested = true;
    } catch (err) {
      if (pendingDownloadRef.current === download) {
        setReceiverError(err instanceof Error ? err.message : 'Failed to start download');
        finishDownload(receiver, true);
      }
    } finally {
      if (writableStream) void writableStream.abort().catch(() => {});
      if (!requested && pendingDownloadRef.current === download) finishDownload(receiver);
    }
  };

  const shareUrl =
    typeof window !== 'undefined' && roomId
      ? `${window.location.origin}/tools/transfer?room=${roomId}#pwd=${encodeURIComponent(password)}`
      : '';
  const canDownload = receiverStatus === 'connected' || receiverStatus === 'completed' || receiverStatus === 'error';
  const totalSelectedBytes = selectedFiles.reduce((sum, f) => sum + f.size, 0);

  return (
    <div>
      {/* Transfer actions */}
      {mode !== 'idle' && (
        <div className="mb-4 flex sm:justify-end">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-panel)] hover:bg-[var(--bg-sidebar)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <RefreshCw size={14} />
            <span>New Transfer</span>
          </button>
        </div>
      )}

      {/* IDLE MODE: Choose Send or Receive */}
      {mode === 'idle' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Send Card */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Send files directly: drop files or press Enter to browse"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilePick(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center transition-all min-h-[300px] ${
              isDragging
                ? 'border-emerald-500 bg-emerald-500/5'
                : 'border-[var(--border-dev)] bg-[var(--bg-panel)] hover:border-emerald-500/60 hover:bg-[var(--bg-sidebar)]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              tabIndex={-1}
              className="sr-only"
              onChange={(e) => {
                handleFilePick(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 mb-4">
              <Upload size={26} />
            </div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Send Files Directly
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-xs">
              Drop any file or click to browse. Generates an encrypted share link immediately.
            </p>
            <span className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors">
              Select Files
            </span>
          </div>

          {/* Receive Card */}
          <div className="rounded-2xl border border-[var(--border-dev)] bg-[var(--bg-panel)] p-8 flex flex-col justify-between min-h-[300px]">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-500 mb-4">
                <Download size={22} />
              </div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Receive from a Room
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Have a Room ID and decryption key? Enter them below to connect directly to the sender.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void startReceiving(joinRoomInput, joinPasswordInput);
              }}
              className="space-y-3 mt-6"
            >
              <div>
                <label htmlFor="transfer-room-input" className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                  Room ID or Share Link
                </label>
                <input
                  id="transfer-room-input"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="e.g. X7K9P2M4 or paste full share link"
                  value={joinRoomInput}
                  onChange={(e) => {
                    const parsed = parseShareInput(e.target.value);
                    setJoinRoomInput(parsed.room);
                    if (parsed.pwd) setJoinPasswordInput(parsed.pwd);
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
              <div>
                <label htmlFor="transfer-pwd-input" className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                  Decryption Password
                </label>
                <div className="relative">
                  <input
                    id="transfer-pwd-input"
                    type={showJoinPassword ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    placeholder="Enter room password"
                    value={joinPasswordInput}
                    onChange={(e) => setJoinPasswordInput(e.target.value)}
                    className="w-full h-10 pl-3 pr-9 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowJoinPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    aria-label={showJoinPassword ? 'Hide password' : 'Show password'}
                  >
                    {showJoinPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>Connect &amp; Decrypt</span>
                <ArrowRight size={16} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SEND MODE */}
      {mode === 'send' && (
        <div className="space-y-6">
          {/* Share Link Banner */}
          <div className="rounded-2xl border border-[var(--border-dev)] bg-[var(--bg-panel)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    signalingState === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {roomId ? (
                    <>
                      Room <code className="font-mono text-emerald-500">{roomId}</code>{' '}
                      {signalingState === 'connected' ? 'is live' : `(${signalingState})`}
                    </>
                  ) : isStartingSender ? 'Starting room…' : 'Room not started'}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({lockToOnePeer ? '1-to-1 Lock' : 'Multi-peer Broadcast'})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                disabled={!roomId}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-sidebar)] hover:bg-[var(--bg-app)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] transition-colors"
              >
                <Share2 size={14} />
                <span>Password &amp; Share Options</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 h-10 px-3 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-xs truncate select-all"
              />
              <button
                type="button"
                onClick={handleCopyShareLink}
                disabled={!roomId || signalingState !== 'connected'}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? 'Link Copied!' : 'Copy Encrypted Link'}</span>
              </button>
            </div>

            {senderError && (
              <p role="alert" className="text-xs text-rose-500">
                {senderError}{' '}
                <button type="button" className="underline" onClick={() => void startSending(selectedFiles, lockToOnePeer)}>
                  Retry Room
                </button>
              </p>
            )}

            <p className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
              <Lock size={12} className="text-emerald-500 shrink-0" />
              Keep this tab open while receivers download. Files stream directly from your device.
            </p>
          </div>

          {/* Selected Files & Active Receivers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Files List */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFilePick(e.dataTransfer.files);
              }}
              className={`rounded-2xl border p-5 transition-colors ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-500/5'
                  : 'border-[var(--border-dev)] bg-[var(--bg-panel)]'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Shared Files ({selectedFiles.length})
                  </h2>
                  <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                    Total payload: {formatBytes(totalSelectedBytes)} • Drop more files anytime
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isStartingSender}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-medium text-emerald-500 hover:underline disabled:opacity-50"
                >
                  + Add more
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  tabIndex={-1}
                  className="sr-only"
                  onChange={(e) => {
                    handleFilePick(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {selectedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-dev)] bg-[var(--bg-app)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileIcon size={18} className="text-emerald-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] font-mono">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isStartingSender}
                      onClick={() => handleRemoveFile(idx)}
                      className="p-1 text-[var(--text-muted)] hover:text-rose-500 disabled:opacity-50 transition-colors"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Connected Receivers */}
            <div className="rounded-2xl border border-[var(--border-dev)] bg-[var(--bg-panel)] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Users size={15} className="text-cyan-500" />
                  <span>Connected Receivers ({peers.length})</span>
                </h2>
              </div>

              {peers.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
                  Waiting for someone to open your share link…
                </div>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {peers.map((peer) => {
                    const pct =
                      peer.totalBytes > 0
                        ? Math.min(100, Math.round((peer.bytesTransferred / peer.totalBytes) * 100))
                        : 0;
                    return (
                      <div
                        key={peer.peerId}
                        className="p-3 rounded-xl border border-[var(--border-dev)] bg-[var(--bg-app)] space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[var(--text-primary)]">
                            Peer {peer.peerId.slice(0, 8)}
                          </span>
                          <span className="capitalize font-medium text-[var(--text-secondary)]">
                            {peer.status}
                            {peer.status === 'transferring' && ` • ${formatSpeed(peer.speedBps)}`}
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`Transfer progress for peer ${peer.peerId.slice(0, 8)}`}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="w-full h-1.5 rounded-full bg-[var(--bg-sidebar)] overflow-hidden"
                        >
                          <div
                            className="h-full bg-emerald-500 transition-all duration-150"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {peer.error && (
                          <p className="text-[11px] text-rose-500">{peer.error}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <TransferShareModal
            isOpen={isShareModalOpen && Boolean(roomId)}
            onClose={() => setIsShareModalOpen(false)}
            roomId={roomId}
            password={password}
            onRotateRoom={() => void startSending(selectedFiles, lockToOnePeer)}
            lockToOnePeer={lockToOnePeer}
            onToggleLockToOnePeer={(locked) => void startSending(selectedFiles, locked)}
          />
        </div>
      )}

      {/* RECEIVE MODE */}
      {mode === 'receive' && (
        <div className="rounded-2xl border border-[var(--border-dev)] bg-[var(--bg-panel)] p-6 space-y-6">
          {/* Prompt for password if opened via ?room=... without #pwd=... */}
          {!password ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void startReceiving(joinRoomInput, joinPasswordInput);
              }}
              className="max-w-md mx-auto space-y-4 py-4"
            >
              <div className="text-center">
                <Lock size={28} className="mx-auto text-cyan-500 mb-2" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Enter Decryption Password
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Room <code className="font-mono">{joinRoomInput}</code> requires the sender&apos;s password to decrypt files.
                </p>
              </div>
              <div className="relative">
                <label htmlFor="transfer-unlock-pwd" className="sr-only">
                  Decryption Password
                </label>
                <input
                  id="transfer-unlock-pwd"
                  type={showJoinPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="off"
                  placeholder="Paste decryption password"
                  value={joinPasswordInput}
                  onChange={(e) => setJoinPasswordInput(e.target.value)}
                  className="w-full h-10 pl-3 pr-9 rounded-lg border border-[var(--border-dev)] bg-[var(--bg-app)] text-[var(--text-primary)] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
                <button
                  type="button"
                  onClick={() => setShowJoinPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={showJoinPassword ? 'Hide password' : 'Show password'}
                >
                  {showJoinPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold"
              >
                Unlock &amp; Connect
              </button>
            </form>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-[var(--border-dev)] pb-4">
                <div className="flex items-center gap-2.5">
                  {receiverStatus === 'connecting' && (
                    <Loader2 size={16} className="animate-spin text-cyan-500" />
                  )}
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Room <code className="font-mono text-cyan-500">{roomId}</code>
                  </span>
                  <span
                    aria-live="polite"
                    className="text-xs px-2 py-0.5 rounded-full bg-[var(--bg-sidebar)] border border-[var(--border-dev)] text-[var(--text-secondary)] capitalize"
                  >
                    {receiverStatus}
                  </span>
                </div>
                {supportsFileSystemAccess && (
                  <span className="text-[11px] text-emerald-500 hidden sm:inline-flex items-center gap-1">
                    <HardDriveDownload size={13} /> Direct-to-Disk Streaming Enabled
                  </span>
                )}
              </div>

              {receiverError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs flex items-center gap-2"
                >
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{receiverError}</span>
                </div>
              )}

              {(receiverStatus === 'disconnected' || receiverStatus === 'busy') && (
                <button
                  type="button"
                  onClick={() => void startReceiving(roomId, password)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-xs font-semibold text-white"
                >
                  <RefreshCw size={14} /> Reconnect to Sender
                </button>
              )}

              {manifestFiles.length === 0 && !receiverError ? (
                <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                  Waiting for sender handshake &amp; encrypted file list…
                </div>
              ) : (
                <div className="space-y-3">
                  {manifestFiles.map((file) => {
                    const isDownloading = activeDownload?.fileId === file.fileId;
                    const isPending = pendingFileId === file.fileId;
                    const completed = completedDownloads[file.fileId];
                    const pct = isDownloading && activeDownload.totalBytes > 0
                      ? Math.min(100, Math.round((activeDownload.bytesReceived / activeDownload.totalBytes) * 100))
                      : completed
                        ? 100
                        : 0;

                    return (
                      <div
                        key={file.fileId}
                        className="p-4 rounded-xl border border-[var(--border-dev)] bg-[var(--bg-app)] space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <FileIcon size={20} className="text-cyan-500 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {file.name}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)] font-mono">
                                {formatBytes(file.size)} • {file.totalChunks} encrypted chunks
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={pendingFileId !== null || !canDownload}
                            onClick={() => void handleDownloadFile(file)}
                            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
                          >
                            <Download size={14} />
                            <span>
                              {isDownloading
                                ? `Downloading ${pct}%`
                                : isPending
                                  ? 'Starting Download…'
                                  : failedFileId === file.fileId
                                    ? 'Retry Download'
                                    : completed
                                      ? 'Download Again'
                                      : supportsFileSystemAccess
                                        ? 'Save to Disk'
                                        : 'Download'}
                            </span>
                          </button>
                        </div>

                        {(isDownloading || completed) && (
                          <div className="space-y-1">
                            <div
                              role="progressbar"
                              aria-label={`Download progress for ${file.name}`}
                              aria-valuenow={pct}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="w-full h-2 rounded-full bg-[var(--bg-sidebar)] overflow-hidden"
                            >
                              <div
                                className={`h-full transition-all duration-150 ${
                                  completed ? 'bg-emerald-500' : 'bg-cyan-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[11px] font-mono text-[var(--text-secondary)]">
                              <span>
                                {isDownloading
                                  ? `${formatBytes(activeDownload.bytesReceived)} / ${formatBytes(activeDownload.totalBytes)}`
                                  : completed?.savedToDisk
                                    ? 'Saved directly to disk'
                                    : 'Decrypted & downloaded'}
                              </span>
                              <span>
                                {isDownloading ? formatSpeed(activeDownload.speedBps) : '100%'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
