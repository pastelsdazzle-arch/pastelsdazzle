'use client';
import { useState } from 'react';
import { act, api, Field, PageHead } from './ui';

export function Account() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  return (
    <>
      <PageHead title="Password" sub="Change the password you use to sign in here" />
      <form
        className="adm-card adm-grid"
        style={{ maxWidth: 460 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => api('/api/admin/auth/password', { method: 'POST', body: { currentPassword: cur, newPassword: next } }), 'Password changed. Other devices have been signed out.')) {
            setCur('');
            setNext('');
          }
        }}
      >
        <Field label="Current password"><input className="adm-in" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
        <Field label="New password" hint="At least 10 characters"><input className="adm-in" type="password" autoComplete="new-password" minLength={10} value={next} onChange={(e) => setNext(e.target.value)} required /></Field>
        <button className="adm-btn pri">Change password</button>
      </form>
    </>
  );
}
