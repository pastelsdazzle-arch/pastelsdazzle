import type { Metadata } from 'next';
import '@/components/admin/admin.css';
import { LoginForm } from '@/components/admin/LoginForm';

export const metadata: Metadata = { title: 'Sign in — Pastels Dazzle Admin', robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <div className="adm">
      <div className="adm-login">
        <LoginForm />
      </div>
    </div>
  );
}
