import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('opptrack_consent_accepted');
    if (!consent) {
      const timer = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('opptrack_consent_accepted', 'true');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="Privacy and Cookie Consent"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 99999,
        background: 'var(--surface)',
        color: 'var(--text-primary)',
        padding: '12px 24px',
        borderTop: '1px solid var(--border)',
        boxShadow: 'var(--shadow-md)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        fontFamily: 'inherit',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 320px', minWidth: 0 }}>
        <ShieldCheck size={18} color="var(--primary-brand)" style={{ flexShrink: 0 }} aria-hidden="true" />
        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Data Privacy:</strong> OppTrack uses browser storage solely for session authentication and preferences.{' '}
          <Link to="/privacy" style={{ color: 'var(--primary-brand)', textDecoration: 'none', fontWeight: 600 }}>Privacy Policy</Link>
          {' · '}
          <Link to="/cookies" style={{ color: 'var(--primary-brand)', textDecoration: 'none', fontWeight: 600 }}>Cookie Policy</Link>
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          onClick={handleAccept}
          className="btn btn-primary btn-sm"
        >
          Got it
        </button>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss banner"
          className="btn btn-ghost btn-sm"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
