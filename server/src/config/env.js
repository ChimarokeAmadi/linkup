// Reads settings from environment variables. In development they come from server/.env
// (copy .env.example); in production the hosting platform sets them.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment.
}

export const config = {
  port: Number(process.env.PORT) || 5050,
  mongodbUri: process.env.MONGODB_URI,
  // Secret used to sign the login tokens (JWT). Long and random; never committed.
  jwtSecret: process.env.JWT_SECRET,
  // The React app's address, allowed by CORS for both HTTP and Socket.IO.
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  isProduction: process.env.NODE_ENV === 'production',
};
