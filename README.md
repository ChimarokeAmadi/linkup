# Linkup

A real-time chat application: users create accounts, join chat rooms, send and receive messages instantly, and see who is online.

**Live:** https://linkup-chatt.vercel.app · **API:** https://linkup-api-9hqy.onrender.com/api/health

**Stack:** Node.js · Express 5 · Socket.IO 4 · MongoDB with Mongoose 9 · React 19 with React Router and Vite · JWT + bcrypt

## Project structure

```
linkup/
  server/                      Express API + Socket.IO
    server.js                  entry point: connects to MongoDB, starts Express + Socket.IO on one port
    src/
      app.js                   middleware (helmet, CORS, JSON, cookies), routes, error handling
      socket.js                Socket.IO server: login check, enter/exit room, send message, typing
      config/env.js, db.js     settings and the Mongoose connection
      models/                  User, Message, Room
      routes/auth.js           register, login, logout, me
      routes/chatRooms.js      list, create, view, join, leave rooms
      services/rooms.js        the chat room logic used by the routes
      services/messages.js     message history and sending (members only)
      middleware/auth.js       requireAuth: validates the JWT and protects routes
      utils/jwt.js             sign/verify tokens, cookie settings
    test/                      API tests against an in-memory MongoDB
  client/                      React app (Vite)
    src/
      App.jsx                  routes (React Router)
      context/AuthContext.jsx  the logged-in user, login/register/logout
      context/RoomsContext.jsx the room list and the Socket.IO connection
      hooks/useRoomChat.js     a room's messages: history, live updates, sending, typing
      components/              LoginForm, RegisterForm, CreateChatRoomForm, RoomList, ChatRoom, MessageList,
                               MessageForm, MembersPanel, ThemeToggle, AuthLayout, AppLayout…
      styles/                  tokens (colours, themes), base, forms, auth, layout, room, chat
      pages/                   Lobby (create a room), RoomPage (join/leave, members)
```

## How authentication works

1. **Register / log in** (`POST /api/auth/register`, `/api/auth/login`): the password is hashed with **bcrypt** (12 rounds) and compared with `bcrypt.compare`. Wrong email and wrong password get the same answer, and attempts are rate-limited.
2. On success the server signs a **JWT** containing the user id and sends it in an **httpOnly cookie**, which JavaScript in the page cannot read.
3. **`requireAuth` middleware** verifies the token on protected routes (e.g. `GET /api/auth/me`) and loads the user.
4. **Log out** (`POST /api/auth/logout`) clears the cookie.
5. In React, `AuthContext` calls `/api/auth/me` on load, so a page refresh keeps you logged in. `ProtectedRoute` sends logged-out users to `/login`.

## How chat rooms work

- `POST /api/rooms` creates a room (names are unique, ignoring case) and the creator joins it.
- `POST /api/rooms/:id/join` and `/leave` add or remove the user with MongoDB's atomic `$addToSet` / `$pull`, so joining twice or at the same moment can't corrupt the list.
- After each change the server emits **`room:updated`** over Socket.IO with the room and its members. Every open browser updates its room list and member list immediately, without refreshing.
- Socket.IO connections are checked with the same JWT cookie as the API.

## How real-time messaging works

1. Opening a room loads its last 50 messages over HTTP (`GET /api/rooms/:id/messages`, with "Load earlier messages" for older pages), and the browser sends `room:enter` over Socket.IO. The server checks the user is a member and adds the connection to that room's channel.
2. Sending: the `MessageForm` emits `message:send`. The server checks membership and length, applies a rate limit (10 messages per 5 seconds), saves the message with Mongoose, and emits `message:new` to everyone in the room's channel. The sender gets an acknowledgement, so errors appear in the form and the text isn't lost.
3. Every browser in the room adds the message immediately, with the sender's name, avatar and time. Messages are grouped by sender, with day separators and your own messages highlighted.
4. While someone types, a `typing` event shows "ben is typing…" to the others (never stored).
5. After a dropped connection the browser re-enters the room and reloads the latest messages, so nothing is missed. Leaving a room stops its messages immediately.

## Interface and responsive design

The UI is split into React components per area (auth forms, room list, chat, members) and styled with plain CSS organised in `client/src/styles/`. All colours come from design tokens in `tokens.css`, so light and dark themes are one set of variables each. Dark mode follows the device and can be switched with the toggle (the choice is remembered).

| Screen width | Layout |
|---|---|
| Desktop (> 1100px) | Room list, conversation and members side by side; sign-in pages show a brand panel (from 960px) |
| Tablet (≤ 1100px) | Narrower room list; members open as a slide-in drawer |
| Phone (≤ 760px) | One column: the room list is the home screen, a room fills the screen with a back button; 16px inputs so iOS doesn't zoom |

Accessibility: labelled inputs and buttons, visible focus outlines, a "skip to content" link, live regions for new messages and typing, Esc closes the members drawer, and reduced motion is respected.

## Deployment

```
 Browser ──── https://<app>.vercel.app ────▶ Vercel: the built React app (static files, CDN)
    │                     │  /api/*  is forwarded (rewrite) ──▶ Render: Express API ──▶ MongoDB Atlas
    └── Socket.IO (WebSocket) ─────────────────────────────────▶ Render: Socket.IO
```

- **Vercel** serves the React app. It can't run Socket.IO (its functions are short-lived), so the server runs on **Render**, which keeps a Node process alive.
- **Same-origin API:** Vercel forwards `/api/*` to Render (`client/vercel.json`), so the login cookie belongs to the Vercel domain and works in every browser (no third-party cookies).
- **Socket.IO** connects straight to Render (`VITE_SOCKET_URL` in `client/.env.production`). Because the cookie isn't sent to another domain, the browser first gets a one-minute **socket token** from `GET /api/auth/socket-token` and passes it in the handshake.
- **Build:** `vite build` bundles, tree-shakes and minifies the React app into hashed files, served with long-term caching.
- **Configuration:** Render (`render.yaml`) sets `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (generated) and `CLIENT_ORIGIN` (the Vercel URL, allowed by CORS and Socket.IO). In production the cookie is `Secure`.
- Render's free plan sleeps after 15 minutes without traffic; the first request after that takes up to a minute while it wakes.

## Run it locally

Requires Node.js 20.19 or newer and a MongoDB database (local, or a free MongoDB Atlas cluster).

```bash
# 1. API (terminal 1)
cd server
npm install
cp .env.example .env     # set MONGODB_URI and JWT_SECRET
npm run dev              # http://localhost:5050

# 2. React app (terminal 2)
cd client
npm install
npm run dev              # http://localhost:5173 (forwards /api to the server)
```

Check the API: http://localhost:5050/api/health returns `{"status":"ok","database":"connected"}`.

```bash
cd server && npm test    # 38 tests; no database setup needed
```

## Progress

- [x] **Phase 1: Project setup and database configuration.** Express server with security headers, CORS and JSON parsing; Socket.IO on the same port; MongoDB connection with Mongoose; `User` and `Message` models with validation and indexes; health check; tests.
- [x] **Phase 2: User authentication.** Register, login and logout routes; bcrypt password hashing; JWT sessions in an httpOnly cookie; `requireAuth` middleware; React `LoginForm` and `RegisterForm` with validation; React Router with protected routes.
- [x] **Phase 3: Chat room creation and management.** `Room` model; routes to list, create, join and leave rooms; `CreateChatRoomForm`; live room list; Join/Leave; members list updated in real time with Socket.IO; Socket.IO authentication.
- [x] **Phase 4: Real-time messaging.** Send and receive messages with Socket.IO; messages saved with the `Message` model; history with pagination; `MessageForm`; timestamps, sender names and avatars, typing indicator; members-only access and a rate limit.
- [x] **Phase 5: Interface and styling.** Components per section; CSS organised into design tokens and per-area stylesheets; light/dark theme toggle; branded sign-in pages; room search; members drawer; responsive layouts for phone, tablet and desktop with media queries; accessibility improvements.
- [x] **Phase 6: Deployment.** React app on Vercel (production Vite build, `/api` forwarded to the API, security and caching headers); Express + Socket.IO on Render (`render.yaml`); MongoDB Atlas; environment variables for secrets and allowed origins; socket tokens for the cross-domain WebSocket; tested live with two users.
