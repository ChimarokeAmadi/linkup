import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { Message } from '../src/models/Message.js';
import { User } from '../src/models/User.js';
import { startTestServer } from './helpers.js';

let app;
before(async () => {
  app = await startTestServer();
});
after(() => app.stop());

describe('server', () => {
  test('health check reports the database as connected', async () => {
    const res = await fetch(`${app.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', database: 'connected' });
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await fetch(`${app.baseUrl}/api/nope`);
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Not found' });
  });

  test('security headers and CORS are set', async () => {
    const res = await fetch(`${app.baseUrl}/api/health`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });

  test('Socket.IO accepts logged-in users and refuses everyone else', async () => {
    await assert.rejects(app.connectSocket(), /Unauthorized/);
    await assert.rejects(app.connectSocket('linkup_token=not-a-real-token'), /Unauthorized/);
    const client = await app.connectSocket(await app.register('socketuser'));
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
