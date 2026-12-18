'use client';
import { useState } from 'react';
import { act, api, Field, PageHead } from './ui';

export function Account() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  return (
    <>
      <PageHead title="Account" />
      <form
        className="adm-card adm-grid"
        style={{ maxWidth: 420 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => api('/api/admin/auth/password', { method: 'POST', body: { currentPassword: cur, newPassword: next } }), 'Password changed — other sessions were signed out')) {
            setCur('');
            setNext('');
          }
        }}
      >
        <strong>Change password</strong>
        <Field label="Current password"><input className="adm-in" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
        <Field label="New password" hint="At least 10 characters"><input className="adm-in" type="password" autoComplete="new-password" minLength={10} value={next} onChange={(e) => setNext(e.target.value)} required /></Field>
        <button className="adm-btn pri">Update password</button>
      </form>
    </>
  );
}
