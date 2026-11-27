# Linkup

A real-time chat application: users create accounts, join chat rooms, send and receive messages instantly, and see who is online.

**Stack:** Node.js · Express 5 · Socket.IO 4 · MongoDB with Mongoose 9 · React 19 with React Router and Vite · JWT + bcrypt

## Project structure

```
linkup/
  server/                      Express API + Socket.IO
    server.js                  entry point: connects to MongoDB, starts Express + Socket.IO on one port
    src/
      app.js                   middleware (helmet, CORS, JSON, cookies), routes, error handling
      socket.js                Socket.IO server
      config/env.js, db.js     settings and the Mongoose connection
      models/                  User, Message
      routes/auth.js           register, login, logout, me
      middleware/auth.js       requireAuth: validates the JWT and protects routes
      utils/jwt.js             sign/verify tokens, cookie settings
    test/                      API tests against an in-memory MongoDB
  client/                      React app (Vite)
    src/
      App.jsx                  routes (React Router)
      context/AuthContext.jsx  the logged-in user, login/register/logout
      components/              LoginForm, RegisterForm, RouteGuards, Field…
      pages/Home.jsx           logged-in area
```

## How authentication works

1. **Register / log in** (`POST /api/auth/register`, `/api/auth/login`): the password is hashed with **bcrypt** (12 rounds) and compared with `bcrypt.compare`. Wrong email and wrong password get the same answer, and attempts are rate-limited.
2. On success the server signs a **JWT** containing the user id and sends it in an **httpOnly cookie**, which JavaScript in the page cannot read.
3. **`requireAuth` middleware** verifies the token on protected routes (e.g. `GET /api/auth/me`) and loads the user.
4. **Log out** (`POST /api/auth/logout`) clears the cookie.
5. In React, `AuthContext` calls `/api/auth/me` on load, so a page refresh keeps you logged in. `ProtectedRoute` sends logged-out users to `/login`.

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
cd server && npm test    # 17 tests; no database setup needed
```

## Progress

- [x] **Phase 1: Project setup and database configuration.** Express server with security headers, CORS and JSON parsing; Socket.IO on the same port; MongoDB connection with Mongoose; `User` and `Message` models with validation and indexes; health check; tests.
- [x] **Phase 2: User authentication.** Register, login and logout routes; bcrypt password hashing; JWT sessions in an httpOnly cookie; `requireAuth` middleware; React `LoginForm` and `RegisterForm` with validation; React Router with protected routes.
- [ ] Phase 3: Chat rooms
