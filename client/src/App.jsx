import { Navigate, Route, Routes } from 'react-router';
import LoginForm from './components/LoginForm.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards.jsx';
import RegisterForm from './components/RegisterForm.jsx';
import Home from './pages/Home.jsx';

// Client-side routes (React Router). Logged-out users only see /login and /register;
// logged-in users are sent to the app.
export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Home />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
