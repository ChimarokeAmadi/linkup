import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from './AuthLayout.jsx';
import Field from './Field.jsx';

const empty = { username: '', email: '', password: '', confirmPassword: '' };

// Quick checks in the browser for instant feedback. The server checks everything again.
function validate(form) {
  const errors = {};
  if (form.username.trim().length < 3) errors.username = 'Username must be at least 3 characters';
  else if (!/^[a-zA-Z0-9_.]+$/.test(form.username.trim())) errors.username = 'Use only letters, numbers, _ and .';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email';
  if (form.password.length < 8) errors.password = 'Password must be at least 8 characters';
  if (form.confirmPassword !== form.password) errors.confirmPassword = "Passwords don't match";
  return errors;
}

export default function RegisterForm() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setPending(true);
    try {
      const { confirmPassword: _confirm, ...fields } = form;
      await register(fields);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setErrors(err.fields ?? {});
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join rooms and chat in real time."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <Field label="Username" name="username" autoComplete="username" value={form.username} onChange={update} error={errors.username} required autoFocus />
        <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} error={errors.email} required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={update} error={errors.password} required />
        <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={update} error={errors.confirmPassword} required />
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
