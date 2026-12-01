"use client";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <AuthLayout title="建立新帳號" subtitle="幾個步驟就能開始使用 TigerTalk">
      <RegisterForm />
    </AuthLayout>
  );
}
