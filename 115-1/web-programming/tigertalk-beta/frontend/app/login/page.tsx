"use client";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayout title="登入" subtitle="歡迎回來，請登入你的帳號">
      <LoginForm />
    </AuthLayout>
  );
}
