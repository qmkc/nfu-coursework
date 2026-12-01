'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

type AuthLayoutProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <div className="flex min-h-32 items-center bg-[#0a0a0b] px-6 py-6 md:min-h-screen md:w-[38%] md:items-end md:px-14 md:py-16">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/"
            className="font-display text-[30px] italic leading-none text-[#f4f4f5] md:text-[46px]"
          >
            TigerTalk
          </Link>
          <p className="hidden max-w-70 text-[#f4f4f5]/60 md:block">
            一個為課堂作業打造的聊天介面，串接多家 AI 模型。
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-12 sm:px-12">
        <div className="flex w-full max-w-90 flex-col gap-7">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-xl font-semibold text-ink">
              {title}
            </h1>
            <p className="text-sm text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
