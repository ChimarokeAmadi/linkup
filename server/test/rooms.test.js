import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startTestServer } from './helpers.js';

let app, ada, ben;
before(async () => {
  app = await startTestServer();
  ada = await app.register('ada');
  ben = await app.register('ben');
});
after(() => app.stop());

const json = async (res) => ({ status: res.status, body: await res.json() });
const create = (cookie, body) => app.request('/api/rooms', { method: 'POST', cookie, body }).then(json);
const names = (room) => room.members.map((m) => m.username).sort();

// Waits for the next event with this name (or fails after 2 s).
const nextEvent = (socket, name) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${name} event`)), 2000);
    socket.once(name, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

let general;

describe('creating rooms', () => {
  test('needs a logged-in user', async () => {
    assert.equal((await app.request('/api/rooms')).status, 401);
    assert.equal((await app.request('/api/rooms', { method: 'POST', body: { name: 'x' } })).status, 401);
  });

  test('creates a room; the creator is its first member; no emails are exposed', async () => {
    const { status, body } = await create(ada, { name: '  General  ', description: 'Say hello' });
    assert.equal(status, 201);
    general = body.room;
    assert.equal(general.name, 'General');
    assert.equal(general.createdBy.username, 'ada');
    assert.deepEqual(names(general), ['ada']);
    assert.equal(general.members[0].email, undefined);
  });

  test('room names are unique, ignoring case', async () => {
    const { status, body } = await create(ben, { name: 'general' });
    assert.equal(status, 409);
    assert.ok(body.fields.name);
  });

  test('invalid names give field errors', async () => {
    const { status, body } = await create(ada, { name: 'x' });
    assert.equal(status, 400);
    assert.match(body.fields.name, /at least 2/);
    assert.equal((await create(ada, {})).status, 400);
  });

  test('every logged-in user sees the list of rooms, newest first', async () => {
    await create(ben, { name: 'Random' });
    const { status, body } = await json(await app.request('/api/rooms', { cookie: ada }));
    assert.equal(status, 200);
    assert.deepEqual(body.rooms.map((r) => r.name), ['Random', 'General']);
  });
});

describe('joining and leaving', () => {
  test('joining adds the user once, even if they join twice', async () => {
    const path = `/api/rooms/${general._id}/join`;
    await app.request(path, { method: 'POST', cookie: ben });
    const { status, body } = await json(await app.request(path, { method: 'POST', cookie: ben }));
    assert.equal(status, 200);
    assert.deepEqual(names(body.room), ['ada', 'ben']);
  });

  test('leaving removes the user', async () => {
    const { body } = await json(await app.request(`/api/rooms/${general._id}/leave`, { method: 'POST', cookie: ben }));
    assert.deepEqual(names(body.room), ['ada']);
  });

  test('unknown or malformed room ids give 404', async () => {
    assert.equal((await app.request('/api/rooms/not-an-id', { cookie: ada })).status, 404);
    assert.equal((await app.request('/api/rooms/64b000000000000000000000/join', { method: 'POST', cookie: ada })).status, 404);
  });
});

describe('real-time updates (Socket.IO)', () => {
  test('connected users get the updated member list when someone joins or leaves', async () => {
    const watcher = await app.connectSocket(ada);
    try {
      const joined = nextEvent(watcher, 'room:updated');
      await app.request(`/api/rooms/${general._id}/join`, { method: 'POST', cookie: ben });
      const room = await joined;
      assert.equal(room._id, general._id);
      assert.deepEqual(names(room), ['ada', 'ben']);

      const left = nextEvent(watcher, 'room:updated');
      await app.request(`/api/rooms/${general._id}/leave`, { method: 'POST', cookie: ben });
      assert.deepEqual(names(await left), ['ada']);
    } finally {
      watcher.close();
    }
  });

  test('a new room appears for everyone straight away', async () => {
    const watcher = await app.connectSocket(ben);
    try {
      const created = nextEvent(watcher, 'room:updated');
      await create(ada, { name: 'Announcements' });
      assert.equal((await created).name, 'Announcements');
    } finally {
      watcher.close();
    }
  });
});
