"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { TextField } from "@/components/ui/text-field";

type FormErrors = {
  name?: string;
  email?: string;
  password?: string;
  passwordConfirm?: string;
  agreeTerms?: string;
};

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  function validate(): FormErrors {
    const next: FormErrors = {};
    if (!name.trim()) {
      next.name = "이름을 입력해주세요.";
    }
    if (!email) {
      next.email = "이메일을 입력해주세요.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "올바른 이메일 형식이 아닙니다.";
    }
    if (!password) {
      next.password = "비밀번호를 입력해주세요.";
    } else if (password.length < 8) {
      next.password = "비밀번호는 8자 이상이어야 합니다.";
    }
    if (!passwordConfirm) {
      next.passwordConfirm = "비밀번호를 한 번 더 입력해주세요.";
    } else if (password !== passwordConfirm) {
      next.passwordConfirm = "비밀번호가 일치하지 않습니다.";
    }
    if (!agreeTerms) {
      next.agreeTerms = "이용약관 및 개인정보 처리방침에 동의해주세요.";
    }
    return next;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      setIsSubmitted(true);
    }
  }

  if (isSubmitted) {
    return (
      <AuthCard
        title="회원가입 완료"
        subtitle={`${name}님, QUANTFOLIO 가입을 환영합니다`}
        footerText="이미 계정이 있으신가요?"
        footerLinkText="로그인"
        footerLinkHref="/login"
      >
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <p className="text-sm text-neutral-600">
            회원가입이 완료되었습니다.
            <br />
            로그인 후 나에게 맞는 ETF 포트폴리오를 확인해보세요.
          </p>
          <Link
            href="/login"
            className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            로그인하러 가기
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="회원가입"
      subtitle="몇 가지 질문으로 나에게 맞는 ETF 포트폴리오를 받아보세요"
      footerText="이미 계정이 있으신가요?"
      footerLinkText="로그인"
      footerLinkHref="/login"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <TextField
          id="name"
          label="이름"
          type="text"
          placeholder="홍길동"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          autoComplete="name"
        />
        <TextField
          id="email"
          label="이메일"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          autoComplete="email"
        />
        <TextField
          id="password"
          label="비밀번호"
          type="password"
          placeholder="8자 이상 입력하세요"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          autoComplete="new-password"
        />
        <TextField
          id="passwordConfirm"
          label="비밀번호 확인"
          type="password"
          placeholder="비밀번호를 다시 입력하세요"
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
          error={errors.passwordConfirm}
          autoComplete="new-password"
        />

        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-2 text-sm text-neutral-600">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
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
          {errors.agreeTerms && (
            <p className="text-xs text-red-500">{errors.agreeTerms}</p>
          )}
        </div>

        <button
          type="submit"
          className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          회원가입
        </button>
      </form>
    </AuthCard>
  );
}
