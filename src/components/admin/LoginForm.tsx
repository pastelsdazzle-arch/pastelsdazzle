'use client';
import { useState } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { api, Field } from './ui';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="adm-card"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          await api('/api/admin/auth/login', { method: 'POST', body: { email, password } });
          window.location.href = '/admin';
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <div>
        <div className="adm-brand"><BrandLogo /></div>
        <h1 style={{ fontSize: 15, fontWeight: 500, color: 'var(--mute)' }}>Sign in to manage your shop</h1>
      </div>
      <Field label="Email">
        <input className="adm-in" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password">
        <input className="adm-in" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {error && <div className="adm-err" role="alert">{error}</div>}
      <button className="adm-btn pri" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
