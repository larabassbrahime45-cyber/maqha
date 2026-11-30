"use client";

import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useI18n } from "@/lib/i18n";

type Props = {
  workerName?: string;
  backHref?: string;
  backLabel?: string;
};

export function AppHeader({ workerName, backHref = "/", backLabel }: Props) {
  const { t } = useI18n();
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <Link href="/" className="brand-mark text-3xl font-bold text-[var(--ink)]">
          {t("brand")}
        </Link>
        {workerName ? (
          <p className="mt-1 text-sm text-[var(--ink-soft)]">
            {t("worker")}: {workerName}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <LanguageSwitch />
        <Link href={backHref} className="btn btn-ghost">
          {backLabel ?? t("home")}
        </Link>
      </div>
    </header>
  );
}
