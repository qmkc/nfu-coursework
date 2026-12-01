'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import NextLink from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { ApiRequestError } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export function RegisterForm() {
  const router = useRouter();
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email, password, displayName);
      router.push('/c/');
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : '註冊失敗，請再試一次',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <Alert>{error}</Alert>}

      <Input
        label="顯示名稱"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        required
        autoFocus
        autoComplete="name"
      />
      <Input
        label="電子郵件"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
        autoComplete="email"
      />
      <Input
        label="密碼"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
        helperText="至少 8 個字元"
        autoComplete="new-password"
      />

      <Button type="submit" size="lg" fullWidth disabled={submitting}>
        {submitting ? '建立中…' : '建立帳號'}
      </Button>

      <p className="text-center text-sm text-muted">
        已經有帳號？{' '}
        <NextLink
          href="/login/"
          className="font-semibold text-ink underline underline-offset-2 hover:opacity-70"
        >
          登入
        </NextLink>
      </p>
    </form>
  );
}
