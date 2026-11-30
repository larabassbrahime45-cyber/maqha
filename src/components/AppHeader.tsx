import Link from "next/link";

type Props = {
  workerName?: string;
  backHref?: string;
  backLabel?: string;
};

export function AppHeader({ workerName, backHref = "/", backLabel = "الرئيسية" }: Props) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <Link href="/" className="brand-mark text-3xl font-bold text-[var(--ink)]">
          المقهى
        </Link>
        {workerName ? (
          <p className="mt-1 text-sm text-[var(--ink-soft)]">العامل: {workerName}</p>
        ) : null}
      </div>
      <Link href={backHref} className="btn btn-ghost">
        {backLabel}
      </Link>
    </header>
  );
}
