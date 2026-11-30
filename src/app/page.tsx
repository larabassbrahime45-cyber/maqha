"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useI18n } from "@/lib/i18n";

export default function HomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [name, setName] = useState("");

  function enterSales(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    sessionStorage.setItem("workerName", trimmed);
    router.push("/sales");
  }

  return (
    <main className="page-shell">
      <div className="mb-4 flex justify-end">
        <LanguageSwitch />
      </div>
      <section className="relative min-h-[78vh] overflow-hidden rounded-[28px] border border-[var(--line)] shadow-[var(--shadow)]">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(120deg, rgba(36,25,16,0.72) 0%, rgba(36,25,16,0.35) 42%, rgba(36,25,16,0.15) 100%), url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22800%22 height=%22600%22 viewBox=%220 0 800 600%22><defs><linearGradient id=%22g%22 x1=%220%22 y1=%220%22 x2=%221%22 y2=%221%22><stop stop-color=%22%238B4518%22/><stop offset=%221%22 stop-color=%22%23C47A3A%22/></linearGradient></defs><rect width=%22800%22 height=%22600%22 fill=%22%231a120c%22/><circle cx=%22120%22 cy=%22140%22 r=%2290%22 fill=%22url(%23g)%22 opacity=%220.35%22/><circle cx=%22640%22 cy=%22480%22 r=%22160%22 fill=%22%23e8a05a%22 opacity=%220.18%22/><ellipse cx=%22420%22 cy=%22240%22 rx=%22220%22 ry=%22120%22 fill=%22%23fffaf2%22 opacity=%220.05%22/></svg>') center/cover",
          }}
        />
        <div className="relative z-10 flex min-h-[78vh] flex-col justify-end p-6 sm:p-10">
          <div className="max-w-xl fade-up">
            <p className="brand-mark mb-2 text-5xl font-bold text-[#fffaf2] sm:text-7xl">
              {t("brand")}
            </p>
            <h1 className="mb-3 text-2xl font-bold text-[#fffaf2] sm:text-3xl">{t("tagline")}</h1>
            <p className="mb-8 max-w-md text-base leading-7 text-[#f3ebe0]/90">{t("homeBlurb")}</p>

            <form
              onSubmit={enterSales}
              className="fade-up-delay flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <input
                className="field sm:max-w-xs"
                placeholder={t("workerName")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
              <button type="submit" className="btn btn-primary">
                {t("enterSales")}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/owner" className="btn btn-ghost !border-[#fffaf2]/35 !text-[#fffaf2]">
                {t("ownerMenu")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
