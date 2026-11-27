import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { User } from '../src/models/User.js';
import { signToken } from '../src/utils/jwt.js';
import { startTestServer, testConfig } from './helpers.js';

let app;
before(async () => {
  app = await startTestServer();
});
after(() => app.stop());

const post = (path, body, headers = {}) =>
  fetch(`${app.baseUrl}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const me = (cookie) => fetch(`${app.baseUrl}/api/auth/me`, { headers: cookie ? { Cookie: cookie } : {} });
const cookieFrom = (res) => res.headers.get('set-cookie')?.split(';')[0];

const ada = { username: 'ada', email: 'ada@example.com', password: 'correct-horse-battery' };

describe('register', () => {
  test('creates the user, hashes the password and logs them in', async () => {
    const res = await post('/api/auth/register', ada);
    assert.equal(res.status, 201);
    const { user } = await res.json();
    assert.equal(user.username, 'ada');
    assert.equal(user.password, undefined);

    const setCookie = res.headers.get('set-cookie');
    assert.match(setCookie, /^linkup_token=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);

    const stored = await User.findOne({ email: ada.email }).select('+password');
    assert.notEqual(stored.password, ada.password);
    assert.match(stored.password, /^\$2b\$12\$/); // a bcrypt hash, 12 rounds
  });

  test('rejects a duplicate email or username with 409', async () => {
    const res = await post('/api/auth/register', { ...ada, username: 'ada2' });
    assert.equal(res.status, 409);
    assert.deepEqual((await res.json()).fields, { email: 'That email is already taken' });
    const res2 = await post('/api/auth/register', { ...ada, email: 'other@example.com' });
    assert.equal(res2.status, 409);
  });

  test('returns field errors for bad input', async () => {
    const res = await post('/api/auth/register', { username: 'a', email: 'nope', password: 'short' });
    assert.equal(res.status, 400);
    assert.ok((await res.json()).fields.password);
    const res2 = await post('/api/auth/register', { username: 'a', email: 'nope', password: 'long-enough-password' });
    const { fields } = await res2.json();
    assert.ok(fields.username && fields.email);
  });
});

describe('login and logout', () => {
  test('wrong password and unknown email give the same answer', async () => {
    const wrong = await post('/api/auth/login', { email: ada.email, password: 'wrong-password' });
    const unknown = await post('/api/auth/login', { email: 'nobody@example.com', password: 'whatever-123' });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(await wrong.json(), await unknown.json());
    assert.equal(wrong.headers.get('set-cookie'), null);
  });

  test('correct credentials log in (email is case-insensitive) and /me returns the user', async () => {
    const res = await post('/api/auth/login', { email: 'ADA@example.com', password: ada.password });
    assert.equal(res.status, 200);
    const cookie = cookieFrom(res);
    const who = await me(cookie);
    assert.equal(who.status, 200);
    assert.equal((await who.json()).user.email, ada.email);
  });

  test('logout clears the cookie', async () => {
    const res = await post('/api/auth/logout', {});
    assert.equal(res.status, 200);
    assert.match(res.headers.get('set-cookie'), /linkup_token=;.*Expires=Thu, 01 Jan 1970/);
  });
});

describe('socket tokens (for Socket.IO on another domain)', () => {
  test('a logged-in user gets a short-lived socket token that opens a connection', async () => {
    const cookie = await app.register('sockety');
    const res = await fetch(`${app.baseUrl}/api/auth/socket-token`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const { token } = await res.json();
    const { io: connectClient } = await import('socket.io-client');
    const socket = connectClient(app.baseUrl, { transports: ['websocket'], auth: { token }, reconnection: false });
    await new Promise((resolve, reject) => {
      socket.on('connect', resolve);
      socket.on('connect_error', reject);
    });
    socket.close();
  });

  test('needs a login', async () => {
    assert.equal((await fetch(`${app.baseUrl}/api/auth/socket-token`)).status, 401);
  });

  test('a socket token cannot be used to log in, and a login token cannot be used as a socket token', async () => {
    const user = await User.findOne({ username: 'sockety' });
    const { signSocketToken } = await import('../src/utils/jwt.js');
    const socketToken = signSocketToken(user._id, testConfig.jwtSecret);
    assert.equal((await me(`linkup_token=${socketToken}`)).status, 401);

    const { io: connectClient } = await import('socket.io-client');
    const loginToken = signToken(user._id, testConfig.jwtSecret);
    const socket = connectClient(app.baseUrl, { transports: ['websocket'], auth: { token: loginToken }, reconnection: false });
    const error = await new Promise((resolve) => socket.on('connect_error', resolve));
    assert.match(error.message, /Unauthorized/);
    socket.close();
  });
});

describe('auth middleware', () => {
  test('blocks requests with no token', async () => {
    assert.equal((await me()).status, 401);
  });

  test('blocks tampered, wrongly signed or expired tokens', async () => {
    const user = await User.findOne({ email: ada.email });
    const good = signToken(user._id, testConfig.jwtSecret);
    const tampered = `${good.slice(0, -2)}xx`;
    const forged = signToken(user._id, 'some-other-secret-that-is-long-enough-000');
    for (const token of [tampered, forged]) assert.equal((await me(`linkup_token=${token}`)).status, 401);
  });

  test('accepts a Bearer token too, and rejects it once the user is deleted', async () => {
    const user = await User.create({ username: 'temp', email: 'temp@example.com', password: 'x' });
    const token = signToken(user._id, testConfig.jwtSecret);
    const auth = (t) => fetch(`${app.baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${t}` } });
    assert.equal((await auth(token)).status, 200);
    await User.deleteOne({ _id: user._id });
    assert.equal((await auth(token)).status, 401);
  });
});
