"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { FullProfile } from "@/lib/engine/types";
import { PROFILE_SECTION_KEYS, SECTION_REGISTRY, type ProfileSectionKey } from "@/lib/sections/registry";
import { AppHeader, useCurrentUser } from "@/components/layout/AppHeader";
import { ContactForm, SummaryForm } from "@/components/profile/ContactSummaryForms";
import { SectionEditor } from "@/components/profile/SectionEditor";
import { itemCardText } from "@/components/profile/section-fields";
import { Input, Skeleton, cx } from "@/components/ui";

type NavKey = "contact" | "summary" | ProfileSectionKey;

const NAV_ORDER: NavKey[] = [
  "contact",
  "summary",
  "summaryVariants",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "awards",
  "publications",
  "patents",
  "volunteering",
  "languages",
  "courses",
  "memberships",
  "careerBreaks",
  "custom",
];

const NAV_LABELS: Record<string, string> = {
  contact: "Contact information",
  summary: "Professional summary",
};

export default function ProfilePage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: () =>
      api<{ profile: FullProfile; completion: { score: number; hints: string[] } }>("/api/profile"),
    enabled: Boolean(user),
  });
  const [active, setActive] = useState<NavKey>("contact");
  const [search, setSearch] = useState("");

  const profile = data?.profile;

  /** Search across all profile content, jumping to matching sections. */
  const searchHits = useMemo(() => {
    if (!profile || search.trim().length < 2) return [];
    const q = search.toLowerCase();
    const hits: { key: NavKey; label: string }[] = [];
    for (const key of PROFILE_SECTION_KEYS) {
      for (const item of profile.sections[key]) {
        const text = JSON.stringify(item.data).toLowerCase();
        if (text.includes(q)) {
          const { title } = itemCardText(key, item.data as Record<string, unknown>);
          hits.push({ key, label: `${SECTION_REGISTRY[key].title}: ${title}` });
        }
      }
    }
    if (JSON.stringify(profile.contact).toLowerCase().includes(q)) hits.push({ key: "contact", label: "Contact information" });
    if (JSON.stringify(profile.summary).toLowerCase().includes(q)) hits.push({ key: "summary", label: "Professional summary" });
    return hits.slice(0, 8);
  }, [profile, search]);

  if (!userLoading && !user) {
    router.replace("/signin");
    return null;
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink-950">Master Career Profile</h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-600">
              Your permanent source of truth. Nothing here is ever deleted to make a resume fit —
              each resume just chooses what to include.
            </p>
          </div>
          {data?.completion && (
            <div className="text-right">
              <p className="text-sm font-semibold text-ink-900">{data.completion.score}% complete</p>
              <div className="mt-1 h-2 w-40 overflow-hidden rounded-full bg-ink-100">
                <div className="h-full rounded-full bg-accent-500" style={{ width: `${data.completion.score}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-6 lg:flex-row">
          <aside className="lg:w-64 lg:flex-none">
            <div className="lg:sticky lg:top-20">
              <label className="sr-only" htmlFor="profile-search">
                Search profile content
              </label>
              <Input
                id="profile-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your profile…"
              />
              {searchHits.length > 0 && (
                <ul className="mt-2 space-y-1 rounded-lg border border-ink-100 bg-white p-2 text-sm shadow-card">
                  {searchHits.map((hit, i) => (
                    <li key={i}>
                      <button
                        className="w-full truncate rounded px-2 py-1 text-left text-ink-700 hover:bg-ink-50"
                        onClick={() => {
                          setActive(hit.key);
                          setSearch("");
                        }}
                      >
                        {hit.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <nav aria-label="Profile sections" className="mt-3 flex gap-1 overflow-x-auto lg:flex-col">
                {NAV_ORDER.map((key) => {
                  const count =
                    key === "contact" || key === "summary"
                      ? null
                      : profile?.sections[key as ProfileSectionKey]?.length ?? 0;
                  return (
                    <button
                      key={key}
                      onClick={() => setActive(key)}
                      className={cx(
                        "flex flex-none items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium lg:w-full",
                        active === key ? "bg-accent-600 text-white" : "text-ink-700 hover:bg-ink-100",
                      )}
                      aria-current={active === key ? "true" : undefined}
                    >
                      <span>{NAV_LABELS[key] ?? SECTION_REGISTRY[key as ProfileSectionKey].title}</span>
                      {count !== null && count > 0 && (
                        <span className={cx("text-xs", active === key ? "text-white/80" : "text-ink-400")}>{count}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          <div className="min-w-0 flex-1 space-y-8">
            {isLoading || !profile ? (
              <>
                <Skeleton className="h-64" />
                <Skeleton className="h-40" />
              </>
            ) : active === "contact" ? (
              <ContactForm contact={profile.contact} version={profile.version} />
            ) : active === "summary" ? (
              <SummaryForm summary={profile.summary} version={profile.version} />
            ) : (
              <SectionEditor
                sectionKey={active as ProfileSectionKey}
                items={profile.sections[active as ProfileSectionKey]}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
