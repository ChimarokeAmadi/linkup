import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as connectClient } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Message } from '../src/models/Message.js';
import { User } from '../src/models/User.js';
import { createSocketServer } from '../src/socket.js';

// Runs against a real MongoDB started in memory, so no database setup is needed.
let mongo, server, io, baseUrl;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri('linkup-test'));
  await Promise.all([User.init(), Message.init()]); // build the indexes (unique email/username)
  server = http.createServer(createApp({ clientOrigin: 'http://localhost:5173' }));
  io = createSocketServer(server, { clientOrigin: 'http://localhost:5173' });
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  io.close();
  await disconnectDB();
  await mongo.stop();
});

describe('server', () => {
  test('health check reports the database as connected', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', database: 'connected' });
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await fetch(`${baseUrl}/api/nope`);
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Not found' });
  });

  test('security headers and CORS are set', async () => {
    const res = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });

  test('a Socket.IO client can connect', async () => {
    const client = connectClient(baseUrl, { transports: ['websocket'] });
    await new Promise((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });
    assert.ok(client.id);
    client.close();
  });
});

describe('models', () => {
  test('a user is saved with defaults and the password is never returned', async () => {
    const user = await User.create({ username: 'ada', email: 'Ada@Example.com', password: 'hash' });
    assert.equal(user.email, 'ada@example.com');
    assert.equal(user.isOnline, false);
    assert.equal(user.toJSON().password, undefined);
    const found = await User.findById(user._id);
    assert.equal(found.password, undefined); // select: false
  });

  test('email and username must be unique', async () => {
    await assert.rejects(User.create({ username: 'ada2', email: 'ada@example.com', password: 'x' }), { code: 11000 });
    await assert.rejects(User.create({ username: 'ada', email: 'other@example.com', password: 'x' }), { code: 11000 });
  });

  test('invalid user data is rejected with readable messages', async () => {
    await assert.rejects(User.create({ username: 'a', email: 'not-an-email', password: 'x' }), (err) => {
      assert.ok(err instanceof mongoose.Error.ValidationError);
      assert.match(err.errors.username.message, /at least 3/);
      assert.match(err.errors.email.message, /not valid/);
      return true;
    });
  });

  test('a message needs a room, a sender and some text', async () => {
    const sender = await User.findOne({ username: 'ada' });
    const room = new mongoose.Types.ObjectId();
    const msg = await Message.create({ room, sender: sender._id, text: '  Hello!  ' });
    assert.equal(msg.text, 'Hello!');
    assert.ok(msg.createdAt);
    await assert.rejects(Message.create({ room, sender: sender._id, text: '   ' }), mongoose.Error.ValidationError);
    await assert.rejects(Message.create({ text: 'hi' }), mongoose.Error.ValidationError);
  });
});
