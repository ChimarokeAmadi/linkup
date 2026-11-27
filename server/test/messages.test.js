import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Message } from '../src/models/Message.js';
import { startTestServer } from './helpers.js';

let app, ada, ben, cat, room;
const sockets = [];

before(async () => {
  app = await startTestServer();
  [ada, ben, cat] = await Promise.all(['ada', 'ben', 'cat'].map((name) => app.register(name)));
  room = (await (await app.request('/api/rooms', { method: 'POST', cookie: ada, body: { name: 'general' } })).json()).room;
  await app.request(`/api/rooms/${room._id}/join`, { method: 'POST', cookie: ben });
  // cat is logged in but not a member
});
after(async () => {
  sockets.forEach((s) => s.close());
  await app.stop();
});

const connect = async (cookie) => {
  const socket = await app.connectSocket(cookie);
  sockets.push(socket);
  return socket;
};
const emit = (socket, event, payload) => socket.timeout(2000).emitWithAck(event, payload);
const nextEvent = (socket, name, ms = 2000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${name} event`)), ms);
    socket.once(name, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
const noEvent = (socket, name, ms = 300) =>
  new Promise((resolve, reject) => {
    const handler = () => reject(new Error(`unexpected ${name} event`));
    socket.once(name, handler);
    setTimeout(() => {
      socket.off(name, handler);
      resolve();
    }, ms);
  });

describe('sending and receiving in real time', () => {
  test('members can enter the room; non-members are refused', async () => {
    const adaSocket = await connect(ada);
    assert.deepEqual(await emit(adaSocket, 'room:enter', { roomId: room._id }), { ok: true });
    const catSocket = await connect(cat);
    assert.match((await emit(catSocket, 'room:enter', { roomId: room._id })).error, /Join the room/);
    assert.match((await emit(catSocket, 'room:enter', { roomId: 'nope' })).error, /not found/);
  });

  test('a message is saved and delivered to everyone in the room, with sender and timestamp', async () => {
    const [adaSocket, benSocket] = await Promise.all([connect(ada), connect(ben)]);
    await emit(adaSocket, 'room:enter', { roomId: room._id });
    await emit(benSocket, 'room:enter', { roomId: room._id });

    const received = nextEvent(benSocket, 'message:new');
    const echoed = nextEvent(adaSocket, 'message:new');
    const reply = await emit(adaSocket, 'message:send', { roomId: room._id, text: '  Hello ben!  ' });
    assert.equal(reply.ok, true);

    const message = await received;
    assert.equal(message.text, 'Hello ben!');
    assert.equal(message.sender.username, 'ada');
    assert.equal(message.sender.email, undefined);
    assert.ok(Date.parse(message.createdAt));
    assert.equal((await echoed)._id, message._id); // the sender gets it too (other tabs stay in sync)
    assert.equal(await Message.countDocuments({ room: room._id }), 1);
  });

  test('non-members and empty or oversized messages are rejected', async () => {
    const catSocket = await connect(cat);
    assert.match((await emit(catSocket, 'message:send', { roomId: room._id, text: 'hi' })).error, /Join the room/);
    const adaSocket = await connect(ada);
    assert.match((await emit(adaSocket, 'message:send', { roomId: room._id, text: '   ' })).error, /required/);
    assert.match((await emit(adaSocket, 'message:send', { roomId: room._id, text: 'x'.repeat(2001) })).error, /too long/);
    assert.equal(await Message.countDocuments({ room: room._id }), 1);
  });

  test('typing is passed on to the others in the room, not back to the typist', async () => {
    const [adaSocket, benSocket] = await Promise.all([connect(ada), connect(ben)]);
    await emit(adaSocket, 'room:enter', { roomId: room._id });
    await emit(benSocket, 'room:enter', { roomId: room._id });
    const seen = nextEvent(benSocket, 'typing');
    const notEchoed = noEvent(adaSocket, 'typing');
    adaSocket.emit('typing', { roomId: room._id });
    assert.equal((await seen).user.username, 'ada');
    await notEchoed;
  });

  test('after leaving the room, a user stops receiving its messages', async () => {
    const [adaSocket, benSocket] = await Promise.all([connect(ada), connect(ben)]);
    await emit(adaSocket, 'room:enter', { roomId: room._id });
    await emit(benSocket, 'room:enter', { roomId: room._id });
    await app.request(`/api/rooms/${room._id}/leave`, { method: 'POST', cookie: ben });
    const silent = noEvent(benSocket, 'message:new');
    await emit(adaSocket, 'message:send', { roomId: room._id, text: 'ben has gone' });
    await silent;
    await app.request(`/api/rooms/${room._id}/join`, { method: 'POST', cookie: ben }); // back for later tests
  });

  test('sending too fast is limited', async () => {
    const adaSocket = await connect(ada);
    const replies = [];
    for (let i = 0; i < 11; i++) replies.push(await emit(adaSocket, 'message:send', { roomId: room._id, text: `spam ${i}` }));
    assert.equal(replies.filter((r) => r.ok).length, 10);
    assert.match(replies.at(-1).error, /too fast/);
  });
});

describe('message history', () => {
  test('members get the latest messages, oldest first, 50 at a time', async () => {
    await Message.deleteMany({ room: room._id });
    const adaUser = (await (await app.request('/api/auth/me', { cookie: ada })).json()).user;
    const start = Date.now() - 60_000;
    await Message.insertMany(
      Array.from({ length: 55 }, (_, i) => ({ room: room._id, sender: adaUser._id, text: `m${i}`, createdAt: new Date(start + i * 1000) })),
    );

    const page1 = await (await app.request(`/api/rooms/${room._id}/messages`, { cookie: ben })).json();
    assert.equal(page1.messages.length, 50);
    assert.equal(page1.hasMore, true);
    assert.equal(page1.messages[0].text, 'm5');
    assert.equal(page1.messages.at(-1).text, 'm54');
    assert.equal(page1.messages[0].sender.username, 'ada');

    const before = encodeURIComponent(page1.messages[0].createdAt);
    const page2 = await (await app.request(`/api/rooms/${room._id}/messages?before=${before}`, { cookie: ben })).json();
    assert.deepEqual(page2.messages.map((m) => m.text), ['m0', 'm1', 'm2', 'm3', 'm4']);
    assert.equal(page2.hasMore, false);
  });

  test('non-members and logged-out users cannot read the history', async () => {
    assert.equal((await app.request(`/api/rooms/${room._id}/messages`, { cookie: cat })).status, 403);
    assert.equal((await app.request(`/api/rooms/${room._id}/messages`)).status, 401);
  });
});
