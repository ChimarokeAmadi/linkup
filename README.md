# Linkup

A real-time chat application: users create accounts, join chat rooms, send and receive messages instantly, and see who is online.

**Stack:** Node.js · Express 5 · Socket.IO 4 · MongoDB with Mongoose 9 · React (client, from phase 2)

## Project structure

```
linkup/
  server/
    server.js            entry point: connects to MongoDB, starts Express + Socket.IO on one port
    src/
      app.js             Express app: middleware (helmet, CORS, JSON), routes, error handling
      socket.js          Socket.IO server (chat events added in later phases)
      config/env.js      settings from environment variables
      config/db.js       Mongoose connection
      models/User.js     username, email, password hash, online status
      models/Message.js  room, sender, text, timestamps
    test/                tests against an in-memory MongoDB
  client/                React app (phase 2)
```

## Run it locally

Requires Node.js 20.19 or newer and a MongoDB database (local, or a free MongoDB Atlas cluster).

```bash
cd server
npm install
cp .env.example .env     # then set MONGODB_URI
npm run dev              # http://localhost:5000, restarts on file changes
```

Check it works: http://localhost:5000/api/health returns `{"status":"ok","database":"connected"}`.

```bash
npm test                 # runs the tests; no database setup needed
```

## Progress

- [x] **Phase 1: Project setup and database configuration.** Express server with security headers, CORS and JSON parsing; Socket.IO on the same port; MongoDB connection with Mongoose; `User` and `Message` models with validation and indexes; health check; tests.
- [ ] Phase 2: User authentication (JWT, React forms)
- [ ] Phase 3: Chat rooms
