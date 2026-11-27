import { Navigate, Route, Routes } from 'react-router';
import AppLayout from './components/AppLayout.jsx';
import LoginForm from './components/LoginForm.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards.jsx';
import RegisterForm from './components/RegisterForm.jsx';
import Lobby from './pages/Lobby.jsx';
import RoomPage from './pages/RoomPage.jsx';

// Client-side routes (React Router). Logged-out users only see /login and /register;
// logged-in users get the chat app.
export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Lobby />} />
          <Route path="/rooms/:id" element={<RoomPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
