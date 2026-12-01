import React, { useState, useEffect } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { isValidRoomId } from '@/lib/collaboration/room';
import { triggerFeedbackNudge } from '@/lib/feedbackNudge';

interface RoomJoinProps {
  onJoin: (roomId: string, password: string) => void;
  onSwitchToCreate: () => void;
  error?: string;
  initialRoomId?: string;
}

export function RoomJoin({ onJoin, onSwitchToCreate, error, initialRoomId = '' }: RoomJoinProps) {
  const [roomId, setRoomId] = useState(initialRoomId);
  const [password, setPassword] = useState('');
  const [autoFilled, setAutoFilled] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const match = window.location.hash.match(/#pwd=([^&]+)/);
      if (match && match[1]) {
        try {
          const decoded = decodeURIComponent(match[1]);
          setPassword(decoded);
          setAutoFilled(true);
        } catch {
          setPassword(match[1]);
          setAutoFilled(true);
        }
      }
    }
  }, []);

  const handleJoin = () => {
    const upperRoomId = roomId.toUpperCase();
    if (!isValidRoomId(upperRoomId)) {
      setLocalError('Invalid Room ID format. It should be 6 characters.');
      return;
    }
    if (password.trim() === '') {
      setLocalError('Password is required.');
      return;
    }
    setLocalError('');
    triggerFeedbackNudge('collab-join-room');
    onJoin(upperRoomId, password);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleJoin();
  };

  const displayError = localError || error;

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md mx-auto border border-[var(--border-dev)] rounded-lg shadow-sm bg-[var(--bg-panel)] text-[var(--text-primary)]">
      <div className="flex flex-col space-y-1.5 p-6">
        <h2 className="text-lg font-semibold leading-none tracking-tight">Join Collaboration Room</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Enter the Room ID and Password provided by your colleague.
        </p>
      </div>
      <div className="p-6 pt-0 space-y-4">
        {displayError && (
          <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 p-3 rounded-md text-xs font-mono">
            {displayError}
          </div>
        )}
        <div className="space-y-2">
          <label htmlFor="join-room-id" className="text-sm font-medium block">Room ID</label>
          <input
            id="join-room-id"
            placeholder="e.g. K7P4X9"
            value={roomId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setRoomId(e.target.value.toUpperCase());
              if (localError) setLocalError('');
            }}
            maxLength={6}
            className="flex h-10 w-full rounded-md border border-[var(--border-dev)] bg-[var(--bg-input)] px-3 py-1 shadow-xs transition-colors placeholder:text-[var(--text-muted)] font-mono tracking-widest text-lg text-[var(--text-primary)]"
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="join-room-password" className="text-sm font-medium block">Password</label>
          <input
            id="join-room-password"
            type="password"
            placeholder="••••••••••"
            value={password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setPassword(e.target.value);
              setAutoFilled(false);
              if (localError) setLocalError('');
            }}
            className="flex h-10 w-full rounded-md border border-[var(--border-dev)] bg-[var(--bg-input)] px-3 py-1 text-sm text-[var(--text-primary)] shadow-xs transition-colors placeholder:text-[var(--text-muted)]"
          />
          {autoFilled && (
            <p className="text-[11px] text-emerald-500 flex items-center gap-1 font-medium">
              <ShieldCheck size={13} />
              Password loaded securely from invite link
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 p-6 pt-0">
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-[var(--accent-rose)] text-white shadow hover:opacity-90 h-10 px-4 py-2 w-full cursor-pointer"
        >
          Join Room <ArrowRight className="ml-2" size={16} />
        </button>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium underline-offset-4 hover:underline h-10 px-4 py-2 w-full text-[var(--text-secondary)] cursor-pointer"
          onClick={onSwitchToCreate}
        >
          Create a new room instead
        </button>
      </div>
    </form>
  );
}
