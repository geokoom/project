import type { ComponentType, SVGProps } from "react";

type ComingSoonProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description: string;
};

export function ComingSoon({ icon: Icon, title, description }: ComingSoonProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-neutral-200 bg-white/80 p-14 text-center shadow-sm backdrop-blur">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
        <Icon className="h-6 w-6" />
      </div>
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">{title}</h1>
        <p className="mt-1.5 text-sm text-neutral-500">{description}</p>
      </div>
      <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-500">
        준비 중
      </span>
    </div>
  );
}
