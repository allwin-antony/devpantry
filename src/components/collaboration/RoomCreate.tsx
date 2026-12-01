import React, { useState } from 'react';
import { generateRoomId } from '@/lib/collaboration/room';
import { triggerFeedbackNudge } from '@/lib/feedbackNudge';
import { Copy, Plus, ArrowRight, Check } from 'lucide-react';

interface RoomCreateProps {
  onJoin: (roomId: string, password: string) => void;
  onSwitchToJoin: () => void;
}

export function RoomCreate({ onJoin, onSwitchToJoin }: RoomCreateProps) {
  const [roomId, setRoomId] = useState(generateRoomId());
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCreate = () => {
    if (password.trim() === '') {
      setErrorMsg('Password is required to secure the room.');
      return;
    }
    setErrorMsg('');
    triggerFeedbackNudge('collab-create-room');
    onJoin(roomId, password);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleCreate();
  };

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md mx-auto border border-[var(--border-dev)] rounded-lg shadow-sm bg-[var(--bg-panel)] text-[var(--text-primary)]">
      <div className="flex flex-col space-y-1.5 p-6">
        <h2 className="text-lg font-semibold leading-none tracking-tight">Create Collaboration Room</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Start a zero-knowledge P2P session. The document never touches our servers.
        </p>
      </div>
      <div className="p-6 pt-0 space-y-4">
        {errorMsg && (
          <p role="alert" className="bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 p-3 rounded-md text-xs font-mono">
            {errorMsg}
          </p>
        )}
        <div className="space-y-2">
          <label htmlFor="create-room-id" className="text-sm font-medium block">Room ID</label>
          <div className="flex items-center gap-2">
            <input
              id="create-room-id"
              value={roomId}
              readOnly
              className="flex h-10 w-full rounded-md border border-[var(--border-dev)] bg-[var(--bg-sidebar)] px-3 py-1 shadow-xs font-mono text-center tracking-widest text-lg text-[var(--text-primary)]"
            />
            <button
              type="button"
              aria-label="Generate new room ID"
              title="Generate new room ID"
              className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-[var(--border-dev)] bg-[var(--bg-sidebar)] hover:border-[var(--text-muted)] h-10 w-10 shrink-0 cursor-pointer"
              onClick={() => setRoomId(generateRoomId())}
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              aria-label="Copy room ID"
              title="Copy room ID"
              className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-[var(--border-dev)] bg-[var(--bg-sidebar)] hover:border-[var(--text-muted)] h-10 w-10 shrink-0 cursor-pointer"
              onClick={() => {
                navigator.clipboard.writeText(roomId);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
                triggerFeedbackNudge('collab-copy-room-id');
              }}
            >
              {copied ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="create-room-password" className="text-sm font-medium block">Password</label>
          <input
            id="create-room-password"
            type="password"
            placeholder="Choose a strong password"
            value={password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setPassword(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            className="flex h-10 w-full rounded-md border border-[var(--border-dev)] bg-[var(--bg-input)] px-3 py-1 text-sm text-[var(--text-primary)] shadow-xs transition-colors placeholder:text-[var(--text-muted)]"
          />
          <p className="text-xs text-[var(--text-secondary)]">
            Share this Room ID and Password with your collaborators.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3 p-6 pt-0">
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-[var(--accent-rose)] text-white shadow hover:opacity-90 h-10 px-4 py-2 w-full cursor-pointer"
        >
          Create Room <ArrowRight className="ml-2" size={16} />
        </button>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium underline-offset-4 hover:underline h-10 px-4 py-2 w-full text-[var(--text-secondary)] cursor-pointer"
          onClick={onSwitchToJoin}
        >
          Join an existing room instead
        </button>
      </div>
    </form>
  );
}
