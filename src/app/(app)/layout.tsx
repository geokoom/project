import type { ReactNode } from "react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { getUser } from "@/lib/dal";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getUser();

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 md:flex-row">
      <div className="no-print contents">
        <Sidebar user={user} />
      </div>
      <div className="relative flex-1 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: "radial-gradient(circle, #d4d4d4 1px, transparent 1px)",
              backgroundSize: "28px 28px",
              maskImage:
                "radial-gradient(ellipse 60% 50% at 50% 0%, black 40%, transparent 100%)",
            }}
          />
          <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-indigo-400/15 blur-3xl" />
          <div className="absolute -left-24 top-40 h-80 w-80 rounded-full bg-emerald-300/15 blur-3xl" />
        </div>
        <main className="relative mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
