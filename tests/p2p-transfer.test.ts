import assert from 'node:assert/strict';
import { it, type TestContext } from 'node:test';
import type { SignalingMessage } from '../src/lib/collaboration/signaling';
import {
  P2PFileReceiver,
  P2PFileSender,
  type PeerTransferStatus,
  type TransferFileMeta,
} from '../src/lib/transfer/p2pTransfer';

class MockChannel {
  readyState: RTCDataChannelState = 'open';
  bufferedAmount = 0;
  peer?: MockChannel;
  onopen?: () => Promise<void>;
  onmessage?: (event: { data: ArrayBuffer }) => void;
  onclose?: () => void;
  failSend?: (frame: ArrayBuffer) => boolean;
  sent: ArrayBuffer[] = [];

  constructor(private readonly limit: number) {}

  send(frame: ArrayBuffer) {
    assert.equal(this.readyState, 'open');
    assert.ok(frame.byteLength <= this.limit, `Frame exceeded ${this.limit} bytes`);
    if (this.failSend?.(frame)) throw new Error('Mock send failed');
    this.sent.push(frame);
    queueMicrotask(() => this.peer?.onmessage?.({ data: frame }));
  }

  close() {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    this.peer?.close();
    queueMicrotask(() => this.onclose?.());
  }
}

class MockWritable {
  readonly stream = this as unknown as FileSystemWritableFileStream;
  readonly chunks: Buffer[] = [];
  aborted = false;
  closed = false;

  async write(bytes: Uint8Array) { this.chunks.push(Buffer.from(bytes)); }
  async abort() { this.aborted = true; }
  async close() { this.closed = true; }
}

function signal(peer: P2PFileSender | P2PFileReceiver, message: SignalingMessage) {
  // Inject signaling locally without a WebSocket server or network access.
  const transport = peer as unknown as { handleSignalingMessage(msg: SignalingMessage): Promise<void> };
  return transport.handleSignalingMessage(message);
}

function nextManifest(receiver: P2PFileReceiver) {
  return new Promise<TransferFileMeta[]>((resolve) => { receiver.onManifest = resolve; });
}

function nextStatus(receiver: P2PFileReceiver, expected: PeerTransferStatus) {
  return new Promise<string | undefined>((resolve) => {
    receiver.onStatusChange = (status, error) => { if (status === expected) resolve(error); };
  });
}

async function save(receiver: P2PFileReceiver, file: TransferFileMeta) {
  const output = new MockWritable();
  const completed = new Promise<TransferFileMeta>((resolve) => { receiver.onFileCompleted = resolve; });
  await receiver.requestFile(file, output.stream);
  assert.equal((await completed).fileId, file.fileId);
  assert.equal(output.closed, true);
  assert.equal(output.aborted, false);
  return Buffer.concat(output.chunks);
}

async function setup(t: TestContext, files: File[], limit = 65_536, lockToOnePeer = false) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const connections: MockPeerConnection[] = [];
  class MockPeerConnection {
    sctp = { maxMessageSize: limit };
    outgoing?: MockChannel;
    localDescription?: { toJSON: () => RTCSessionDescriptionInit };
    ondatachannel?: (event: { channel: MockChannel }) => void;

    constructor() { connections.push(this); }
    createDataChannel() { return this.outgoing = new MockChannel(limit); }
    async createOffer() { return { type: 'offer' as const }; }
    async createAnswer() { return { type: 'answer' as const }; }
    async setRemoteDescription() {}
    async setLocalDescription(sdp: RTCSessionDescriptionInit) { this.localDescription = { toJSON: () => sdp }; }
    close() { this.outgoing?.close(); }
  }

  const { RTCPeerConnection, RTCSessionDescription } = globalThis;
  Object.assign(globalThis, { RTCPeerConnection: MockPeerConnection, RTCSessionDescription: class {} });
  t.after(() => { Object.assign(globalThis, { RTCPeerConnection, RTCSessionDescription }); });
  const sender = new P2PFileSender('TESTROOM', 'sender', key, files, { lockToOnePeer });
  t.after(() => sender.destroy());

  const join = async (peerId: string) => {
    const receiver = new P2PFileReceiver('TESTROOM', peerId, key);
    t.after(() => receiver.destroy());
    const manifest = nextManifest(receiver);
    await signal(sender, { type: 'peer-joined', peerId });
    const outgoing = connections.at(-1)!.outgoing!;
    await signal(receiver, { type: 'offer', peerId: 'sender', targetPeerId: peerId, sdp: { type: 'offer' } });
    const incoming = new MockChannel(limit);
    outgoing.peer = incoming;
    incoming.peer = outgoing;
    connections.at(-1)!.ondatachannel!({ channel: incoming });
    await outgoing.onopen?.();
    return { receiver, outgoing, incoming, files: await manifest };
  };

  return { sender, join };
}

it('rejects a stale file request and unlocks the receiver for the remaining file', { timeout: 3000 }, async (t) => {
  const removed = new File(['old contents'], 'removed.txt');
  const remaining = new File(['current contents'], 'remaining.txt');
  const { sender, join } = await setup(t, [removed, remaining]);
  const { receiver, files: [stale, kept] } = await join('receiver');

  const updated = nextManifest(receiver);
  sender.setFiles([remaining]);
  assert.deepEqual(await updated, [kept]);

  const output = new MockWritable();
  const error = nextStatus(receiver, 'error');
  await receiver.requestFile(stale, output.stream);
  assert.match(await error ?? '', /removed this file/);
  assert.equal(output.aborted, true);
  assert.equal(output.closed, false);
  assert.equal((await save(receiver, kept)).toString(), 'current contents');
});

for (const limit of [65_536, 1024, 48]) {
  it(`sends multipart manifests and files within a ${limit}-byte frame limit`, { timeout: 3000 }, async (t) => {
    const bytes = Uint8Array.from({ length: limit + 17 }, (_, index) => index % 251);
    const first = new File([bytes], 'first.bin');
    const additional = Array.from({ length: Math.ceil(limit / 200) + 2 }, (_, index) =>
      new File([], `${'é'.repeat(120)}-${index}.txt`));
    const { join } = await setup(t, [first, ...additional], limit);
    const { receiver, outgoing, incoming, files } = await join('receiver');

    assert.deepEqual(files.map((file) => file.name), [first, ...additional].map((file) => file.name));
    assert.ok(outgoing.sent.length > 1, 'the manifest spans multiple frames');
    assert.deepEqual(await save(receiver, files[0]), Buffer.from(bytes));
    assert.ok(outgoing.sent.some((frame) => frame.byteLength === limit));
    if (limit === 48) assert.ok(incoming.sent.length > 1, 'the request spans multiple frames');
  });
}

it('aborts a partial disk write when a sender fails to send a chunk', { timeout: 3000 }, async (t) => {
  const { join } = await setup(t, [new File([new Uint8Array(70_000)], 'file.bin')]);
  const { receiver, outgoing, files: [file] } = await join('receiver');
  let chunks = 0;
  outgoing.failSend = (frame) => new Uint8Array(frame)[0] === 0x02 && ++chunks === 2;

  const output = new MockWritable();
  const error = nextStatus(receiver, 'error');
  await receiver.requestFile(file, output.stream);
  assert.match(await error ?? '', /could not read or send/);
  assert.equal(output.chunks.length, 1);
  assert.equal(output.aborted, true);
  assert.equal(output.closed, false);
  assert.equal((await save(receiver, file)).length, 70_000);
});

it('aborts a failed request send and lets a fresh receiver rejoin', { timeout: 3000 }, async (t) => {
  const { join } = await setup(t, [new File(['contents'], 'file.txt')]);
  const { receiver, incoming, files: [file] } = await join('receiver');
  incoming.failSend = () => true;
  const output = new MockWritable();
  const disconnected = nextStatus(receiver, 'disconnected');

  await assert.rejects(receiver.requestFile(file, output.stream), /Mock send failed/);
  assert.match(await disconnected ?? '', /Reconnect to retry/);
  assert.equal(output.aborted, true);
  assert.equal(receiver.isReady, false);
  await assert.rejects(receiver.requestFile(file, null), /sender is not connected/);

  const rejoined = await join('reconnected-receiver');
  assert.equal((await save(rejoined.receiver, rejoined.files[0])).toString(), 'contents');
});

it('rejects overlapping downloads before any progress and aborts on channel close', { timeout: 3000 }, async (t) => {
  const { join } = await setup(t, [new File(['contents'], 'file.txt')]);
  const { receiver, incoming, files: [file] } = await join('receiver');
  incoming.peer!.onmessage = undefined;
  const output = new MockWritable();
  await receiver.requestFile(file, output.stream);

  const duplicate = new MockWritable();
  await assert.rejects(receiver.requestFile(file, duplicate.stream), /Another download/);
  assert.equal(duplicate.aborted, true);
  assert.equal(output.aborted, false);

  const disconnected = nextStatus(receiver, 'disconnected');
  incoming.close();
  assert.match(await disconnected ?? '', /Reconnect to retry/);
  assert.equal(output.aborted, true);
});

it('admits one verified receiver in private mode and releases the lock on disconnect', { timeout: 3000 }, async (t) => {
  const { sender, join } = await setup(t, [new File(['contents'], 'file.txt')], 65_536, true);
  const first = await join('first');
  const second = await join('second');

  assert.equal((await save(first.receiver, first.files[0])).toString(), 'contents');
  const busy = nextStatus(second.receiver, 'busy');
  const denied = new MockWritable();
  await second.receiver.requestFile(second.files[0], denied.stream);
  assert.match(await busy ?? '', /locked to another verified receiver/);
  assert.equal(denied.aborted, true);

  first.incoming.close();
  const third = await join('third');
  assert.equal((await save(third.receiver, third.files[0])).toString(), 'contents');
  sender.destroy();
  assert.equal(third.receiver.isReady, false);
});
