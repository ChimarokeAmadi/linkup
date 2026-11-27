import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';
import { useRooms } from '../context/RoomsContext.jsx';
import Field from './Field.jsx';

// Form to create a new chat room. The creator joins it automatically and is taken there.
export default function CreateChatRoomForm() {
  const { upsertRoom } = useRooms();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', description: '' });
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
    if (form.name.trim().length < 2) return setErrors({ name: 'Room name must be at least 2 characters' });

    setPending(true);
    try {
      const { room } = await api('/rooms', { method: 'POST', body: form });
      upsertRoom(room);
      navigate(`/rooms/${room._id}`);
    } catch (err) {
      setError(err.fields ? '' : err.message);
      setErrors(err.fields ?? {});
      setPending(false);
    }
  }

  return (
    <form className="form card" onSubmit={handleSubmit} noValidate>
      <h2>Create a room</h2>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <Field label="Room name" name="name" value={form.name} onChange={update} error={errors.name} maxLength={40} placeholder="e.g. study-group" required />
      <Field
        label="Description (optional)"
        name="description"
        value={form.description}
        onChange={update}
        error={errors.description}
        maxLength={200}
        placeholder="What is this room about?"
      />
      <button className="button" type="submit" disabled={pending}>
        {pending ? 'Creating…' : 'Create room'}
      </button>
    </form>
  );
}
