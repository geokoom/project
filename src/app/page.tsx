import Link from "next/link";

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-24 text-center">
      {/* background accents */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle, #d4d4d4 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage:
              "radial-gradient(ellipse 60% 50% at 50% 40%, black 40%, transparent 100%)",
          }}
        />
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-400/30 blur-3xl" />
        <div className="absolute -right-24 top-10 h-80 w-80 rounded-full bg-emerald-300/30 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-sky-300/20 blur-3xl" />
      </div>

      <p className="bg-gradient-to-r from-indigo-600 to-emerald-600 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl">
        QUANTFOLIO
      </p>
      <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
        ETF 포트폴리오 추천부터
        <br />
        리밸런싱 모니터링까지
      </h1>
      <p className="mt-4 max-w-lg text-base text-neutral-500">
        나에게 맞는 ETF 포트폴리오를 추천받고, 리밸런싱 시점을 한눈에 확인하세요.
      </p>
      <div className="mt-8 flex items-center gap-3">
        <Link
          href="/signup"
          className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-neutral-900/10 transition-colors hover:bg-neutral-800"
        >
          무료로 시작하기
        </Link>
        <Link
          href="/login"
          className="rounded-lg border border-neutral-300 bg-white/70 px-5 py-2.5 text-sm font-semibold text-neutral-900 backdrop-blur transition-colors hover:bg-white"
        >
          로그인
        </Link>
      </div>
    </div>
  );
}
