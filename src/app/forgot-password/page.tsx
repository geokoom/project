"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { TextField } from "@/components/ui/text-field";
import { ProgressSteps } from "@/components/ui/progress-steps";

const STEP_LABELS = ["전화번호 인증", "이메일 입력", "완료"];
const PHONE_PATTERN = /^01[0-9]-?\d{3,4}-?\d{4}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateMockCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1);

  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [sentCode, setSentCode] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");

  function handleSendCode() {
    if (!PHONE_PATTERN.test(phone)) {
      setPhoneError("올바른 휴대폰 번호를 입력해주세요. (예: 010-1234-5678)");
      return;
    }
    setPhoneError("");
    setSentCode(generateMockCode());
    setIsCodeSent(true);
    setCode("");
    setCodeError("");
  }

  function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code !== sentCode) {
      setCodeError("인증번호가 일치하지 않습니다.");
      return;
    }
    setCodeError("");
    setStep(2);
  }

  function handleSubmitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email) {
      setEmailError("이메일을 입력해주세요.");
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setEmailError("올바른 이메일 형식이 아닙니다.");
      return;
    }
    setEmailError("");
    setStep(3);
  }

  return (
    <AuthCard
      title="비밀번호 찾기"
      subtitle="휴대폰 인증 후 가입하신 이메일로 비밀번호를 보내드려요"
      footerText="비밀번호가 기억나셨나요?"
      footerLinkText="로그인"
      footerLinkHref="/login"
    >
      <ProgressSteps steps={STEP_LABELS} currentStep={step} />

      {step === 1 && (
        <form onSubmit={handleVerifyCode} noValidate className="flex flex-col gap-5">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <TextField
                id="phone"
                label="휴대폰 번호"
                type="tel"
                placeholder="010-1234-5678"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setIsCodeSent(false);
                }}
                error={phoneError}
                autoComplete="tel"
              />
            </div>
            <button
              type="button"
              onClick={handleSendCode}
              className="h-[46px] shrink-0 rounded-lg border border-neutral-300 px-4 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50"
            >
              {isCodeSent ? "재전송" : "인증번호 받기"}
            </button>
          </div>

          {isCodeSent && (
            <>
              <p className="-mt-2 text-xs text-neutral-400">
                데모 환경이라 실제로 문자를 보내지 않아요. 테스트용 인증번호:{" "}
                <span className="font-semibold text-neutral-600">{sentCode}</span>
              </p>
              <TextField
                id="code"
                label="인증번호"
                type="text"
                inputMode="numeric"
                placeholder="6자리 숫자를 입력하세요"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                error={codeError}
              />
            </>
          )}

          <button
            type="submit"
            disabled={!isCodeSent}
            className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
          >
            인증하기
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleSubmitEmail} noValidate className="flex flex-col gap-5">
          <TextField
            id="email"
            label="가입하신 이메일"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            autoComplete="email"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            비밀번호 전송
          </button>
        </form>
      )}

      {step === 3 && (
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
            <span className="font-medium text-neutral-900">{email}</span>로
            <br />
            비밀번호를 전송했습니다.
          </p>
          <Link
            href="/login"
            className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            로그인으로 돌아가기
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
