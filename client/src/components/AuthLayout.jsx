import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const FEATURES = [
  ['Real-time rooms', 'Messages appear for everyone the moment they are sent.'],
  ['See who is around', 'Member lists and typing indicators update live.'],
  ['Any device', 'Designed for phones, tablets and desktops alike.'],
];

// Shared frame for the login and register pages: a brand panel on wide screens, the form card on the right.
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <aside className="auth-aside" aria-hidden="true">
        <Logo />
        <div>
          <p className="auth-tagline">Conversations that happen now.</p>
          <ul className="auth-features">
            {FEATURES.map(([heading, text]) => (
              <li key={heading}>
                <strong>{heading}</strong>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="auth-preview">
          <span className="bubble">Is everyone ready for Friday? 📚</span>
          <span className="bubble mine">Yes! Joining the room now</span>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-corner">
          <ThemeToggle />
        </div>
        <div className="auth-card">
          <Logo />
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
          <p className="auth-footer">{footer}</p>
        </div>
      </main>
    </div>
  );
}
