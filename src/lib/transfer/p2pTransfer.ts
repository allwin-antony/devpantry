import { SignalingClient, type SignalingMessage } from '@/lib/collaboration/signaling';
import { encryptPayload, decryptPayload, PayloadDecryptionError } from '@/lib/collaboration/crypto';

// Binary chunk frame overhead:
// 1 byte frameType + 4 bytes fileId + 4 bytes chunkIndex + 12 bytes IV + 16 bytes AES-GCM tag = 37 bytes
const CHUNK_FRAME_OVERHEAD = 37;
const DEFAULT_MAX_SCTP_MESSAGE_SIZE = 65536;
export const TRANSFER_CHUNK_SIZE = DEFAULT_MAX_SCTP_MESSAGE_SIZE - CHUNK_FRAME_OVERHEAD; // 65,499 B -> 65,536 B max frame

const MAX_BUFFERED_AMOUNT = 4 * 1024 * 1024; // 4 MB backpressure ceiling
const LOW_BUFFER_THRESHOLD = 1 * 1024 * 1024; // 1 MB resume threshold
const MAX_CONCURRENT_RECEIVERS = 5;
const CONNECTION_TIMEOUT_MS = 30_000;
const TRANSFER_IDLE_TIMEOUT_MS = 60_000;

const FRAME_CONTROL = 0x01;
const FRAME_CHUNK = 0x02;
const FRAME_CONTROL_PART = 0x03;

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export interface TransferFileMeta {
  fileId: number;
  name: string;
  size: number;
  mimeType: string;
  chunkSize: number;
  totalChunks: number;
}

export type PeerTransferStatus =
  | 'connecting'
  | 'connected'
  | 'transferring'
  | 'completed'
  | 'busy'
  | 'auth-failed'
  | 'disconnected'
  | 'error';

export interface PeerProgress {
  peerId: string;
  status: PeerTransferStatus;
  bytesTransferred: number;
  totalBytes: number;
  speedBps: number;
  currentFileId: number;
  error?: string;
}

type ControlMessage =
  | { kind: 'MANIFEST'; files: TransferFileMeta[] }
  | { kind: 'REQUEST_FILE'; fileId: number }
  | { kind: 'FILE_COMPLETE'; fileId: number }
  | { kind: 'FILE_ERROR'; fileId: number; reason: string }
  | { kind: 'BUSY'; reason: string };

interface PeerConnectionEntry {
  peerId: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  status: PeerTransferStatus;
  authenticated: boolean;
  bytesTransferred: number;
  totalBytes: number;
  speedBps: number;
  currentFileId: number;
  cancelled: boolean;
  maxFrameSize: number;
  controlQueue: Promise<void>;
  error?: string;
}

/**
 * Sends an encrypted control JSON message in one or more frames:
 * [0x03] + ciphertext part, ending with [0x01] + the final ciphertext part.
 */
async function sendControlFrames(
  dc: RTCDataChannel,
  maxFrameSize: number,
  msg: ControlMessage,
  key: CryptoKey
) {
  if (maxFrameSize <= CHUNK_FRAME_OVERHEAD) {
    throw new Error('The negotiated data channel limit is too small for file transfer.');
  }

  const plain = new TextEncoder().encode(JSON.stringify(msg));
  const encrypted = await encryptPayload(plain, key);
  const partSize = maxFrameSize - 1;
  for (let offset = 0; offset < encrypted.length; offset += partSize) {
    const part = encrypted.subarray(offset, offset + partSize);
    const frame = new Uint8Array(1 + part.length);
    frame[0] = offset + part.length < encrypted.length ? FRAME_CONTROL_PART : FRAME_CONTROL;
    frame.set(part, 1);
    await waitForBufferLow(dc);
    sendFrame(dc, frame.buffer, maxFrameSize);
  }
}

async function decodeControlFrame(raw: Uint8Array, parts: Uint8Array[], key: CryptoKey) {
  const part = raw.subarray(1);
  if (raw[0] === FRAME_CONTROL_PART) {
    parts.push(part);
    return null;
  }

  let encrypted = part;
  if (parts.length) {
    parts.push(part);
    encrypted = new Uint8Array(parts.reduce((size, bytes) => size + bytes.length, 0));
    let offset = 0;
    for (const bytes of parts) {
      encrypted.set(bytes, offset);
      offset += bytes.length;
    }
    parts.length = 0;
  }
  const plain = await decryptPayload(encrypted, key);
  return JSON.parse(new TextDecoder().decode(plain)) as ControlMessage;
}

/**
 * Wraps an encrypted file chunk into a binary RTCDataChannel frame:
 * [0x02] + [4-byte uint32 fileId] + [4-byte uint32 chunkIndex] + encryptPayload(chunk)
 */
async function encodeChunkFrame(
  fileId: number,
  chunkIndex: number,
  chunkData: Uint8Array,
  key: CryptoKey
): Promise<ArrayBuffer> {
  const encrypted = await encryptPayload(chunkData, key);
  const frame = new Uint8Array(9 + encrypted.length);
  frame[0] = FRAME_CHUNK;
  const view = new DataView(frame.buffer);
  view.setUint32(1, fileId, false);
  view.setUint32(5, chunkIndex, false);
  frame.set(encrypted, 9);
  return frame.buffer;
}

function getMaxFrameSize(pc: RTCPeerConnection): number {
  const sctpMax = pc.sctp?.maxMessageSize;
  return sctpMax === undefined || sctpMax === Infinity
    ? DEFAULT_MAX_SCTP_MESSAGE_SIZE
    : Math.min(DEFAULT_MAX_SCTP_MESSAGE_SIZE, Math.floor(sctpMax));
}

function sendFrame(dc: RTCDataChannel, frame: ArrayBuffer, maxFrameSize: number) {
  if (dc.readyState !== 'open') throw new Error('Data channel closed during transfer.');
  if (frame.byteLength > maxFrameSize) throw new Error('Data channel frame exceeds the negotiated limit.');
  dc.send(frame);
}

function waitForBufferLow(dc: RTCDataChannel): Promise<void> {
  if (dc.readyState !== 'open') return Promise.reject(new Error('Data channel closed during transfer.'));
  if (dc.bufferedAmount <= MAX_BUFFERED_AMOUNT) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onLow = () => {
      cleanup();
      resolve();
    };
    const onClose = () => {
      cleanup();
      reject(new Error('Data channel closed during transfer'));
    };
    const cleanup = () => {
      dc.removeEventListener('bufferedamountlow', onLow);
      dc.removeEventListener('close', onClose);
    };
    dc.bufferedAmountLowThreshold = LOW_BUFFER_THRESHOLD;
    dc.addEventListener('bufferedamountlow', onLow);
    dc.addEventListener('close', onClose);
  });
}

/**
 * P2PFileSender
 *
 * Streams local files directly to one or more receivers over encrypted WebRTC DataChannels,
 * using the existing Cloudflare Durable Object WebSocket room strictly for signaling.
 */
export class P2PFileSender {
  private signaling: SignalingClient;
  private peers = new Map<string, PeerConnectionEntry>();
  private filesById = new Map<number, File>();
  private fileIdMap = new WeakMap<File, number>();
  private nextFileId = 1;
  private files: File[] = [];
  private destroyed = false;
  private readonly lockToOnePeer: boolean;
  private claimedPeerId: string | null = null;

  public onPeersChange?: (peers: PeerProgress[]) => void;
  public onSignalingState?: (state: 'connecting' | 'connected' | 'reconnecting' | 'disconnected') => void;

  constructor(
    private roomId: string,
    private localPeerId: string,
    private cryptoKey: CryptoKey,
    files: File[],
    options?: { lockToOnePeer?: boolean }
  ) {
    this.lockToOnePeer = options?.lockToOnePeer ?? false;
    this.setFiles(files);

    this.signaling = new SignalingClient(
      this.roomId,
      this.localPeerId,
      (msg) => this.handleSignalingMessage(msg),
      () => this.onSignalingState?.('disconnected')
    );

    this.signaling.onOpen = () => this.onSignalingState?.('connected');
    this.signaling.onReconnecting = () => this.onSignalingState?.('reconnecting');
    this.signaling.onReconnectFailed = () => this.onSignalingState?.('disconnected');
  }

  private buildManifestForChunkSize(chunkSize: number): TransferFileMeta[] {
    return this.files.map((file) => {
      const fileId = this.fileIdMap.get(file)!;
      const totalChunks = file.size === 0 ? 0 : Math.ceil(file.size / chunkSize);
      return {
        fileId,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        chunkSize,
        totalChunks,
      };
    });
  }

  public setFiles(files: File[]) {
    this.files = files;
    this.filesById.clear();

    for (const file of files) {
      let id = this.fileIdMap.get(file);
      if (!id) {
        id = this.nextFileId++;
        this.fileIdMap.set(file, id);
      }
      this.filesById.set(id, file);
    }

    // Notify any already-connected peers with updated manifest using their negotiated chunk size
    for (const entry of this.peers.values()) {
      if (entry.dc?.readyState === 'open' && entry.status !== 'connecting' && entry.status !== 'busy') {
        void this.sendManifest(entry).catch((error) => this.failPeer(entry, error));
      }
    }
  }

  public start() {
    this.destroyed = false;
    this.onSignalingState?.('connecting');
    this.signaling.connect();
  }

  public destroy() {
    this.destroyed = true;
    for (const entry of this.peers.values()) {
      this.closePeer(entry);
    }
    this.peers.clear();
    this.signaling.disconnect();
    this.emitPeers();
  }

  private closePeer(entry: PeerConnectionEntry) {
    if (entry.cancelled) return;
    entry.cancelled = true;
    if (this.claimedPeerId === entry.peerId) this.claimedPeerId = null;
    try {
      entry.dc?.close();
    } catch {
      // Ignore
    }
    try {
      entry.pc.close();
    } catch {
      // Ignore
    }
  }

  private failPeer(entry: PeerConnectionEntry, error: unknown) {
    if (entry.cancelled) return;
    entry.status = 'error';
    entry.error = error instanceof Error ? error.message : 'Transfer interrupted';
    this.closePeer(entry);
    this.emitPeers();
  }

  private emitPeers() {
    if (!this.onPeersChange) return;
    const list: PeerProgress[] = Array.from(this.peers.values()).map((p) => ({
      peerId: p.peerId,
      status: p.status,
      bytesTransferred: p.bytesTransferred,
      totalBytes: p.totalBytes,
      speedBps: p.speedBps,
      currentFileId: p.currentFileId,
      error: p.error,
    }));
    this.onPeersChange(list);
  }

  private async handleSignalingMessage(msg: SignalingMessage) {
    if (this.destroyed) return;

    if (msg.type === 'peer-joined') {
      if (msg.peerId === this.localPeerId) return;
      const existing = this.peers.get(msg.peerId);
      if (!existing || existing.status === 'disconnected' || existing.status === 'error') {
        await this.initiatePeerConnection(msg.peerId);
      }
      return;
    }

    if (msg.type === 'peer-left') {
      const entry = this.peers.get(msg.peerId);
      if (entry && !entry.cancelled) {
        entry.status = 'disconnected';
        this.closePeer(entry);
        this.emitPeers();
      }
      return;
    }

    if (msg.type === 'answer' && msg.targetPeerId === this.localPeerId) {
      const entry = this.peers.get(msg.peerId);
      if (entry && !entry.cancelled && entry.pc.signalingState !== 'stable') {
        try {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        } catch (error) {
          this.failPeer(entry, error);
        }
      }
      return;
    }

    if (msg.type === 'ice-candidate' && msg.targetPeerId === this.localPeerId) {
      const entry = this.peers.get(msg.peerId);
      if (entry && msg.candidate) {
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } catch (err) {
          console.warn('[Transfer] Failed to add ICE candidate:', err);
        }
      }
    }
  }

  private async initiatePeerConnection(remotePeerId: string) {
    const activeCount = Array.from(this.peers.values()).filter(
      (p) => !p.cancelled && p.status !== 'busy'
    ).length;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const dc = pc.createDataChannel('file-transfer', { ordered: true });
    dc.binaryType = 'arraybuffer';

    const totalBytes = this.files.reduce((sum, f) => sum + f.size, 0);
    const entry: PeerConnectionEntry = {
      peerId: remotePeerId,
      pc,
      dc,
      status: 'connecting',
      authenticated: false,
      bytesTransferred: 0,
      totalBytes,
      speedBps: 0,
      currentFileId: 0,
      cancelled: false,
      maxFrameSize: DEFAULT_MAX_SCTP_MESSAGE_SIZE,
      controlQueue: Promise.resolve(),
    };
    this.peers.set(remotePeerId, entry);
    this.emitPeers();

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.signaling.send({
          type: 'ice-candidate',
          targetPeerId: remotePeerId,
          candidate: event.candidate.toJSON(),
        } as unknown as Omit<SignalingMessage, 'peerId'>);
      }
    };

    const onPeerClosed = () => {
      if (entry.cancelled) return;
      entry.status = 'disconnected';
      this.closePeer(entry);
      this.emitPeers();
    };
    dc.onclose = onPeerClosed;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') onPeerClosed();
    };

    dc.onopen = async () => {
      if (entry.cancelled) return;
      entry.maxFrameSize = getMaxFrameSize(pc);
      try {
        if (this.lockToOnePeer && this.claimedPeerId && this.claimedPeerId !== remotePeerId) {
          entry.status = 'busy';
          entry.error = 'This transfer room is locked to a 1-to-1 session.';
        } else if (activeCount >= MAX_CONCURRENT_RECEIVERS) {
          entry.status = 'busy';
          entry.error = `Sender is already serving ${MAX_CONCURRENT_RECEIVERS} receivers. Try again shortly.`;
        } else {
          entry.status = 'connected';
        }
        this.emitPeers();
        if (entry.status === 'busy') {
          await this.sendControl(entry, { kind: 'BUSY', reason: entry.error! });
        } else {
          await this.sendManifest(entry);
        }
      } catch (error) {
        this.failPeer(entry, error);
      }
    };

    const controlParts: Uint8Array[] = [];
    dc.onmessage = async (event) => {
      if (!(event.data instanceof ArrayBuffer)) return;
      const bytes = new Uint8Array(event.data);
      if (bytes.length < 2 || (bytes[0] !== FRAME_CONTROL && bytes[0] !== FRAME_CONTROL_PART)) return;

      try {
        const msg = await decodeControlFrame(bytes, controlParts, this.cryptoKey);
        if (!msg || msg.kind !== 'REQUEST_FILE' || entry.cancelled || entry.status === 'transferring') return;

        // Password verified: decryption succeeded
        entry.authenticated = true;

        // Enforce 1-to-1 lock on every request, granting access only after password verification
        if (this.lockToOnePeer && this.claimedPeerId && this.claimedPeerId !== entry.peerId) {
          entry.status = 'busy';
          entry.error = 'This transfer room is locked to another verified receiver.';
        }
        if (entry.status === 'busy') {
          await this.sendControl(entry, { kind: 'BUSY', reason: entry.error! });
          this.emitPeers();
          return;
        }

        const file = this.filesById.get(msg.fileId);
        if (!file) {
          await this.sendControl(entry, {
            kind: 'FILE_ERROR',
            fileId: msg.fileId,
            reason: 'The sender removed this file. Choose a file from the updated list.',
          });
          return;
        }

        if (this.lockToOnePeer) this.claimedPeerId = entry.peerId;
        void this.streamFileToPeer(entry, msg.fileId, file);
      } catch (err) {
        if (entry.cancelled) return;
        if (err instanceof PayloadDecryptionError) {
          entry.authenticated = false;
          entry.status = 'auth-failed';
          entry.error = 'Peer used an incorrect decryption password';
          this.emitPeers();
        } else {
          this.failPeer(entry, err);
        }
      }
    };

    try {
      const offer = await pc.createOffer();
      if (entry.cancelled) return;
      await pc.setLocalDescription(offer);
      if (entry.cancelled) return;
      this.signaling.send({
        type: 'offer',
        targetPeerId: remotePeerId,
        sdp: pc.localDescription!.toJSON(),
      } as unknown as Omit<SignalingMessage, 'peerId'>);
    } catch (error) {
      this.failPeer(entry, error);
    }
  }

  private sendManifest(entry: PeerConnectionEntry) {
    return this.sendControl(entry, {
      kind: 'MANIFEST',
      files: this.buildManifestForChunkSize(entry.maxFrameSize - CHUNK_FRAME_OVERHEAD),
    });
  }

  private sendControl(entry: PeerConnectionEntry, msg: ControlMessage) {
    const send = entry.controlQueue.then(() => sendControlFrames(entry.dc!, entry.maxFrameSize, msg, this.cryptoKey));
    entry.controlQueue = send;
    return send;
  }

  private async streamFileToPeer(entry: PeerConnectionEntry, fileId: number, file: File) {
    const dc = entry.dc!;
    const chunkSize = entry.maxFrameSize - CHUNK_FRAME_OVERHEAD;
    const totalChunks = file.size === 0 ? 0 : Math.ceil(file.size / chunkSize);

    entry.status = 'transferring';
    entry.currentFileId = fileId;
    entry.bytesTransferred = 0;
    entry.totalBytes = file.size;
    entry.error = undefined;
    this.emitPeers();

    const startTime = performance.now();
    let lastEmit = startTime;

    try {
      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
        if (this.destroyed || entry.cancelled || dc.readyState !== 'open') {
          return;
        }

        await waitForBufferLow(dc);

        const start = chunkIndex * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        const sliceBuffer = await file.slice(start, end).arrayBuffer();
        const frame = await encodeChunkFrame(
          fileId,
          chunkIndex,
          new Uint8Array(sliceBuffer),
          this.cryptoKey
        );

        if (entry.cancelled) return;
        sendFrame(dc, frame, entry.maxFrameSize);
        entry.bytesTransferred = end;

        const now = performance.now();
        if (now - lastEmit > 120 || end === file.size) {
          const elapsedSec = Math.max(0.05, (now - startTime) / 1000);
          entry.speedBps = entry.bytesTransferred / elapsedSec;
          lastEmit = now;
          this.emitPeers();
        }
      }

      await this.sendControl(entry, { kind: 'FILE_COMPLETE', fileId });
      if (entry.cancelled) return;
      entry.status = 'completed';
      this.emitPeers();
    } catch (err: unknown) {
      if (entry.cancelled) return;
      entry.status = 'error';
      entry.error = err instanceof Error ? err.message : 'Transfer interrupted';
      this.emitPeers();
      try {
        await this.sendControl(entry, { kind: 'FILE_ERROR', fileId, reason: 'The sender could not read or send this file. Please retry.' });
      } catch (error) {
        this.failPeer(entry, error);
      }
    }
  }
}

interface ActiveFileTransfer {
  meta: TransferFileMeta;
  writable: FileSystemWritableFileStream | null;
  fallbackChunks: Uint8Array[];
  receivedBytes: number;
  receivedChunks: number;
  startedAt: number;
  lastEmitAt: number;
  idleTimeout?: ReturnType<typeof setTimeout>;
}

/**
 * P2PFileReceiver
 *
 * Connects to a Sender over WebRTC DataChannel, decrypts incoming chunks with AES-GCM,
 * and streams them either directly to disk (File System Access API) or to a Blob fallback.
 */
export class P2PFileReceiver {
  private signaling: SignalingClient;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private senderPeerId: string | null = null;
  private destroyed = false;
  private hasManifest = false;
  private connectionTimeout: ReturnType<typeof setTimeout> | undefined;
  private activeTransfer: ActiveFileTransfer | null = null;

  public onManifest?: (files: TransferFileMeta[]) => void;
  public onStatusChange?: (status: PeerTransferStatus, error?: string) => void;
  public onProgress?: (
    progress: {
      fileId: number;
      bytesReceived: number;
      totalBytes: number;
      speedBps: number;
    } | null
  ) => void;
  public onFileCompleted?: (file: TransferFileMeta, blobUrl?: string) => void;

  constructor(
    private roomId: string,
    private localPeerId: string,
    private cryptoKey: CryptoKey
  ) {
    this.signaling = new SignalingClient(
      this.roomId,
      this.localPeerId,
      (msg) => this.handleSignalingMessage(msg),
      () => { void this.disconnectWithError('Signaling disconnected. Reconnect to try again.'); }
    );
  }

  public get isReady() {
    return this.hasManifest && this.dc?.readyState === 'open';
  }

  public connect() {
    this.destroyed = false;
    this.onStatusChange?.('connecting');
    this.waitForManifest();
    this.signaling.connect();
  }

  public destroy() {
    this.destroyed = true;
    void this.disconnectWithError('Receiver closed.');
  }

  /**
   * Requests one file at a time and owns the supplied writable, even if the request fails.
   */
  public async requestFile(
    fileMeta: TransferFileMeta,
    writableStream: FileSystemWritableFileStream | null
  ) {
    const { dc, pc } = this;
    if (this.activeTransfer || !dc || !pc || !this.isReady) {
      await writableStream?.abort().catch(() => {});
      throw new Error(this.activeTransfer
        ? 'Another download is already in progress.'
        : 'The sender is not connected. Reconnect to retry.');
    }

    const startedAt = performance.now();
    const transfer: ActiveFileTransfer = {
      meta: fileMeta,
      writable: writableStream,
      fallbackChunks: [],
      receivedBytes: 0,
      receivedChunks: 0,
      startedAt,
      lastEmitAt: startedAt,
    };
    this.activeTransfer = transfer;
    this.waitForChunk(transfer);
    this.onStatusChange?.('transferring');

    try {
      await sendControlFrames(dc, getMaxFrameSize(pc), { kind: 'REQUEST_FILE', fileId: fileMeta.fileId }, this.cryptoKey);
    } catch (error) {
      if (this.activeTransfer === transfer) {
        await this.disconnectWithError('Could not send the file request. Reconnect to retry.');
      }
      throw error;
    }
  }

  private waitForManifest() {
    if (this.connectionTimeout !== undefined) return;
    this.connectionTimeout = setTimeout(() => {
      void this.disconnectWithError('No response from the sender. Check that the sender is online, then reconnect.');
    }, CONNECTION_TIMEOUT_MS);
  }

  private clearConnectionTimeout() {
    clearTimeout(this.connectionTimeout);
    this.connectionTimeout = undefined;
  }

  private waitForChunk(transfer: ActiveFileTransfer) {
    clearTimeout(transfer.idleTimeout);
    transfer.idleTimeout = setTimeout(() => {
      if (this.activeTransfer === transfer) {
        void this.disconnectWithError('The download stalled. Reconnect to retry.');
      }
    }, TRANSFER_IDLE_TIMEOUT_MS);
  }

  private async abortActiveTransfer(reason: string, status: PeerTransferStatus = 'error') {
    const transfer = this.activeTransfer;
    this.activeTransfer = null;
    clearTimeout(transfer?.idleTimeout);
    if (transfer) transfer.fallbackChunks.length = 0;
    const cleanup = transfer?.writable?.abort().catch(() => {});
    if (!this.destroyed) {
      this.onProgress?.(null);
      this.onStatusChange?.(status, reason);
    }
    await cleanup;
  }

  private closePeerConnection() {
    const { dc, pc } = this;
    this.dc = null;
    this.pc = null;
    this.senderPeerId = null;
    this.hasManifest = false;
    try { dc?.close(); } catch { /* ignore */ }
    try { pc?.close(); } catch { /* ignore */ }
  }

  private disconnectWithError(reason: string, status: PeerTransferStatus = 'disconnected') {
    this.clearConnectionTimeout();
    this.closePeerConnection();
    this.signaling.disconnect();
    return this.abortActiveTransfer(reason, status);
  }

  private async handleSignalingMessage(msg: SignalingMessage) {
    if (this.destroyed) return;

    if (msg.type === 'offer' && msg.targetPeerId === this.localPeerId) {
      await this.handleOffer(msg.peerId, msg.sdp);
      return;
    }

    if (msg.type === 'ice-candidate' && msg.targetPeerId === this.localPeerId) {
      if (this.pc && msg.peerId === this.senderPeerId && msg.candidate) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } catch (err) {
          console.warn('[Transfer] Failed to add ICE candidate:', err);
        }
      }
      return;
    }

    if (msg.type === 'peer-left' && msg.peerId === this.senderPeerId) {
      await this.disconnectWithError('The sender disconnected. Ask them to stay online, then reconnect.');
    }
  }

  private async handleOffer(remotePeerId: string, sdp: RTCSessionDescriptionInit) {
    this.closePeerConnection();
    if (this.activeTransfer) {
      void this.abortActiveTransfer('The connection reset. Wait for the sender before trying again.', 'connecting');
    } else {
      this.onStatusChange?.('connecting');
    }
    this.waitForManifest();

    this.senderPeerId = remotePeerId;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;

    pc.onconnectionstatechange = () => {
      if (this.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) {
        void this.disconnectWithError(`WebRTC connection ${pc.connectionState}. Reconnect to retry.`);
      }
    };

    pc.onicecandidate = (event) => {
      if (this.pc === pc && event.candidate) {
        this.signaling.send({
          type: 'ice-candidate',
          targetPeerId: remotePeerId,
          candidate: event.candidate.toJSON(),
        } as unknown as Omit<SignalingMessage, 'peerId'>);
      }
    };

    pc.ondatachannel = (event) => {
      const dc = event.channel;
      if (this.pc !== pc || this.dc) {
        dc.close();
        return;
      }
      dc.binaryType = 'arraybuffer';
      this.dc = dc;
      const controlParts: Uint8Array[] = [];
      let writeQueue = Promise.resolve();

      dc.onmessage = (msgEvent) => {
        if (!(msgEvent.data instanceof ArrayBuffer)) return;
        const raw = new Uint8Array(msgEvent.data);
        // Serialize chunk decryption & disk writes to preserve strict chunk order
        writeQueue = writeQueue.then(() => this.processIncomingFrame(dc, raw, controlParts));
      };

      dc.onclose = () => {
        if (this.dc === dc) {
          void this.disconnectWithError('The data channel closed. Reconnect to retry.');
        }
      };
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      if (this.pc !== pc) return;
      const answer = await pc.createAnswer();
      if (this.pc !== pc) return;
      await pc.setLocalDescription(answer);
      if (this.pc !== pc) return;
      this.signaling.send({
        type: 'answer',
        targetPeerId: remotePeerId,
        sdp: pc.localDescription!.toJSON(),
      } as unknown as Omit<SignalingMessage, 'peerId'>);
    } catch {
      if (this.pc === pc) await this.disconnectWithError('Could not connect to the sender. Reconnect to retry.');
    }
  }

  private async processIncomingFrame(dc: RTCDataChannel, raw: Uint8Array, controlParts: Uint8Array[]) {
    if (this.dc !== dc || raw.length < 2) return;
    const frameType = raw[0];

    try {
      if (frameType === FRAME_CONTROL || frameType === FRAME_CONTROL_PART) {
        const msg = await decodeControlFrame(raw, controlParts, this.cryptoKey);
        if (!msg || this.dc !== dc) return;

        if (msg.kind === 'MANIFEST') {
          const firstManifest = !this.hasManifest;
          this.hasManifest = true;
          this.clearConnectionTimeout();
          this.onManifest?.(msg.files);
          if (firstManifest) this.onStatusChange?.('connected');
        } else if (msg.kind === 'FILE_ERROR' && this.activeTransfer?.meta.fileId === msg.fileId) {
          await this.abortActiveTransfer(msg.reason);
        } else if (msg.kind === 'BUSY') {
          this.hasManifest = false;
          this.clearConnectionTimeout();
          await this.abortActiveTransfer(msg.reason, 'busy');
        } else if (msg.kind === 'FILE_COMPLETE') {
          await this.finalizeActiveFile(msg.fileId);
        }
        return;
      }

      if (frameType === FRAME_CHUNK && raw.length > 9) {
        const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        const fileId = view.getUint32(1, false);
        const chunkIndex = view.getUint32(5, false);
        const transfer = this.activeTransfer;
        if (!transfer || fileId !== transfer.meta.fileId) return;

        // Verify strict in-order chunk index
        if (chunkIndex !== transfer.receivedChunks) {
          throw new Error(`Out-of-order chunk received (expected ${transfer.receivedChunks}, got ${chunkIndex}).`);
        }

        const decrypted = await decryptPayload(raw.slice(9), this.cryptoKey);
        if (this.activeTransfer !== transfer) return;

        if (transfer.writable) {
          await transfer.writable.write(decrypted as unknown as BufferSource);
        } else {
          transfer.fallbackChunks.push(decrypted);
        }

        if (this.activeTransfer !== transfer) return;
        transfer.receivedChunks += 1;
        transfer.receivedBytes += decrypted.byteLength;
        this.waitForChunk(transfer);

        const now = performance.now();
        if (now - transfer.lastEmitAt > 100 || transfer.receivedBytes >= transfer.meta.size) {
          const elapsedSec = Math.max(0.05, (now - transfer.startedAt) / 1000);
          this.onProgress?.({
            fileId,
            bytesReceived: transfer.receivedBytes,
            totalBytes: transfer.meta.size,
            speedBps: transfer.receivedBytes / elapsedSec,
          });
          transfer.lastEmitAt = now;
        }
      }
    } catch (err) {
      if (this.dc !== dc) return;
      if (err instanceof PayloadDecryptionError) {
        await this.disconnectWithError('Incorrect decryption password for this room.', 'auth-failed');
      } else {
        const reason = err instanceof Error ? err.message : 'Failed to process the download.';
        await this.disconnectWithError(`${reason} Reconnect to retry.`);
      }
    }
  }

  private async finalizeActiveFile(fileId: number) {
    const transfer = this.activeTransfer;
    if (!transfer || fileId !== transfer.meta.fileId) return;
    const completedMeta = transfer.meta;

    // Verify chunk count and byte count before committing the download
    if (
      transfer.receivedChunks !== completedMeta.totalChunks ||
      transfer.receivedBytes !== completedMeta.size
    ) {
      throw new Error(
        `Integrity check failed (received ${transfer.receivedChunks}/${completedMeta.totalChunks} chunks, ${transfer.receivedBytes}/${completedMeta.size} bytes).`
      );
    }

    clearTimeout(transfer.idleTimeout);
    let blobUrl: string | undefined;
    if (transfer.writable) {
      await transfer.writable.close();
    } else {
      const blob = new Blob(transfer.fallbackChunks as unknown as BlobPart[], {
        type: completedMeta.mimeType,
      });
      blobUrl = URL.createObjectURL(blob);
    }

    if (this.activeTransfer !== transfer) return;
    this.activeTransfer = null;
    this.onProgress?.(null);
    this.onStatusChange?.('completed');
    this.onFileCompleted?.(completedMeta, blobUrl);
  }
}
