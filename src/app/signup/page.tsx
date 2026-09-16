"use client";

import { useActionState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { TextField } from "@/components/ui/text-field";
import { signup } from "@/app/actions/auth";

export default function SignupPage() {
  const [state, action, pending] = useActionState(signup, undefined);

  return (
    <AuthCard
      title="회원가입"
      subtitle="몇 가지 질문으로 나에게 맞는 ETF 포트폴리오를 받아보세요"
      footerText="이미 계정이 있으신가요?"
      footerLinkText="로그인"
      footerLinkHref="/login"
    >
      <form action={action} className="flex flex-col gap-5">
        <TextField
          id="name"
          name="name"
          label="이름"
          type="text"
          placeholder="홍길동"
          error={state?.errors?.name?.[0]}
          autoComplete="name"
        />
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
          placeholder="8자 이상 입력하세요"
          error={state?.errors?.password?.[0]}
          autoComplete="new-password"
        />
        <TextField
          id="passwordConfirm"
          name="passwordConfirm"
          label="비밀번호 확인"
          type="password"
          placeholder="비밀번호를 다시 입력하세요"
          error={state?.errors?.passwordConfirm?.[0]}
          autoComplete="new-password"
        />

        {state?.message && <p className="text-xs text-red-500">{state.message}</p>}

        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-2 text-sm text-neutral-600">
            <input
              type="checkbox"
              name="agreeTerms"
              className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
            />
            <span>
              <a href="#" className="underline underline-offset-2 hover:text-neutral-900">
                이용약관
              </a>{" "}
              및{" "}
              <a href="#" className="underline underline-offset-2 hover:text-neutral-900">
                개인정보 처리방침
              </a>
              에 동의합니다.
            </span>
          </label>
          {state?.errors?.agreeTerms && (
            <p className="text-xs text-red-500">{state.errors.agreeTerms[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
        >
          {pending ? "가입 중..." : "회원가입"}
        </button>
      </form>
    </AuthCard>
  );
}
