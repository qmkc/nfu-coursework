'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import NextLink from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { ApiRequestError } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export function LoginForm() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push('/c/');
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : '登入失敗，請再試一次',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <Alert>{error}</Alert>}

      <Input
        label="電子郵件"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
        autoFocus
        autoComplete="email"
      />
      <Input
        label="密碼"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
        autoComplete="current-password"
      />

      <Button type="submit" size="lg" fullWidth disabled={submitting}>
        {submitting ? '登入中…' : '登入'}
      </Button>

      <p className="text-center text-sm text-muted">
        還沒有帳號？{' '}
        <NextLink
          href="/register/"
          className="font-semibold text-ink underline underline-offset-2 hover:opacity-70"
        >
          建立新帳號
        </NextLink>
      </p>
    </form>
  );
}
