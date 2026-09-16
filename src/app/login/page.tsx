"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { TextField } from "@/components/ui/text-field";
import { login } from "@/app/actions/auth";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <AuthCard
      title="로그인"
      subtitle="맞춤형 ETF 포트폴리오를 확인해보세요"
      footerText="아직 계정이 없으신가요?"
      footerLinkText="회원가입"
      footerLinkHref="/signup"
    >
      <form action={action} className="flex flex-col gap-5">
        <TextField
          id="email"
          name="email"
          label="이메일"
          type="email"
          placeholder="you@example.com"
          error={state?.errors?.email?.[0]}
          autoComplete="email"
        />
        <TextField
          id="password"
          name="password"
          label="비밀번호"
          type="password"
          placeholder="비밀번호를 입력하세요"
          error={state?.errors?.password?.[0]}
          autoComplete="current-password"
        />

        {state?.message && <p className="text-xs text-red-500">{state.message}</p>}

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-neutral-600">
            <input
              type="checkbox"
              name="rememberMe"
              className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
            />
            로그인 상태 유지
          </label>
          <Link
            href="/forgot-password"
            className="font-medium text-neutral-500 hover:text-neutral-900"
          >
            비밀번호 찾기
          </Link>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
        >
          {pending ? "로그인 중..." : "로그인"}
        </button>
      </form>
    </AuthCard>
  );
}
