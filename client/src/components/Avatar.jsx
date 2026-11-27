// A round initial for a user. The colour is picked from the name, so it stays the same everywhere.
const HUES = [250, 200, 160, 330, 25, 280];

export default function Avatar({ name, size = 32 }) {
  const hue = HUES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % HUES.length];
  return (
    <span className="avatar" style={{ '--hue': hue, width: size, height: size }} aria-hidden="true">
      {name[0].toUpperCase()}
    </span>
  );
}
