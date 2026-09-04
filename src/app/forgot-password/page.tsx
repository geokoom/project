"use client";

import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { TextField } from "@/components/ui/text-field";

const PHONE_PATTERN = /^01[0-9]-?\d{3,4}-?\d{4}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateMockCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export default function ForgotPasswordPage() {
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [sentCode, setSentCode] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);

  function resetPhoneVerification(nextPhone: string) {
    setPhone(nextPhone);
    setIsCodeSent(false);
    setIsPhoneVerified(false);
    setCode("");
    setCodeError("");
  }

  function handleSendCode() {
    if (!PHONE_PATTERN.test(phone)) {
      setPhoneError("올바른 휴대폰 번호를 입력해주세요. (예: 010-1234-5678)");
      return;
    }
    setPhoneError("");
    setSentCode(generateMockCode());
    setIsCodeSent(true);
    setIsPhoneVerified(false);
    setCode("");
    setCodeError("");
  }

  function handleVerifyCode() {
    if (code !== sentCode) {
      setCodeError("인증번호가 일치하지 않습니다.");
      return;
    }
    setCodeError("");
    setIsPhoneVerified(true);
  }

  function handleSubmit() {
    if (!isPhoneVerified) return;
    if (!email) {
      setEmailError("이메일을 입력해주세요.");
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setEmailError("올바른 이메일 형식이 아닙니다.");
      return;
    }
    setEmailError("");
    setIsSubmitted(true);
  }

  return (
    <AuthCard
      title="비밀번호 찾기"
      subtitle="휴대폰 인증 후 가입하신 이메일로 비밀번호를 보내드려요"
      footerText="비밀번호가 기억나셨나요?"
      footerLinkText="로그인"
      footerLinkHref="/login"
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between">
            <span className="text-sm font-medium text-neutral-700">1. 휴대폰 인증</span>
            {isPhoneVerified && (
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                인증 완료
              </span>
            )}
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <TextField
                id="phone"
                label="휴대폰 번호"
                type="tel"
                placeholder="010-1234-5678"
                value={phone}
                onChange={(e) => resetPhoneVerification(e.target.value)}
                error={phoneError}
                autoComplete="tel"
                disabled={isPhoneVerified}
              />
            </div>
            <button
              type="button"
              onClick={handleSendCode}
              disabled={isPhoneVerified}
              className="h-[46px] shrink-0 rounded-lg border border-neutral-300 px-4 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCodeSent ? "재전송" : "인증번호 받기"}
            </button>
          </div>

          {isCodeSent && !isPhoneVerified && (
            <>
              <p className="text-xs text-neutral-400">
                데모 환경이라 실제로 문자를 보내지 않아요. 테스트용 인증번호:{" "}
                <span className="font-semibold text-neutral-600">{sentCode}</span>
              </p>
              <div className="flex items-end gap-2">
                <div className="flex-1">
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
                </div>
                <button
                  type="button"
                  onClick={handleVerifyCode}
                  className="h-[46px] shrink-0 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
                >
                  인증하기
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium text-neutral-700">2. 이메일 입력</span>
          <TextField
            id="email"
            label="가입하신 이메일"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            autoComplete="email"
            disabled={!isPhoneVerified || isSubmitted}
          />
          {!isPhoneVerified && (
            <p className="text-xs text-neutral-400">휴대폰 인증을 먼저 완료해주세요.</p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium text-neutral-700">3. 완료</span>
          {isSubmitted ? (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 shrink-0"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span>
                <span className="font-semibold">{email}</span>로 비밀번호를 전송했습니다.
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!isPhoneVerified}
              className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
            >
              비밀번호 전송
            </button>
          )}
        </div>
      </div>
    </AuthCard>
  );
}
