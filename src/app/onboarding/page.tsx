"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import type { TemplateId } from "@/lib/schemas/resume";
import { TEMPLATE_LIST } from "@/lib/templates/meta";
import { useCurrentUser } from "@/components/layout/AppHeader";
import { resumeHref } from "@/lib/nav";
import { Button, Field, Input, Select, Textarea, cx, useToast } from "@/components/ui";

const STEPS = ["About you", "Your target", "Summary", "First experience", "Skills", "Done"] as const;

/**
 * Guided onboarding wizard: builds the Master Profile step by step with
 * examples, a progress indicator and skip-and-return-later on every step.
 */
export default function OnboardingPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: user, isLoading } = useCurrentUser();
  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => api<{ profile: FullProfile }>("/api/profile"),
    enabled: Boolean(user),
  });

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  // Step state
  const [basics, setBasics] = useState({ fullName: "", headline: "", email: "", phone: "", city: "", country: "" });
  const [target, setTarget] = useState({
    targetRole: "",
    seniority: "",
    region: "international",
    pageSize: "A4" as "A4" | "LETTER",
    pageLimit: 1,
    templateId: "ats-classic" as TemplateId,
  });
  const [summary, setSummary] = useState("");
  const [experience, setExperience] = useState({ title: "", employer: "", startDate: "", endDate: "", current: false, achievement: "" });
  const [skills, setSkills] = useState("");

  if (!isLoading && !user) {
    router.replace("/signin");
    return null;
  }

  const profileVersion = profileQuery.data?.profile.version ?? 1;

  const next = () => setStep((s) => Math.min(s + 1, STEPS.length - 1));

  const saveBasics = async () => {
    setBusy(true);
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: { contact: basics, version: profileVersion },
      });
      await profileQuery.refetch();
      next();
    } catch {
      toast("Could not save — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const saveSummary = async () => {
    if (!summary.trim()) {
      next();
      return;
    }
    setBusy(true);
    try {
      const fresh = await profileQuery.refetch();
      await api("/api/profile", {
        method: "PATCH",
        body: {
          summary: { summary, targetRoles: target.targetRole ? [target.targetRole] : [] },
          version: fresh.data?.profile.version ?? profileVersion,
        },
      });
      next();
    } catch {
      toast("Could not save — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const saveExperience = async () => {
    if (!experience.title && !experience.employer) {
      next();
      return;
    }
    setBusy(true);
    try {
      await api("/api/profile/sections/experience", {
        method: "POST",
        body: {
          data: {
            title: experience.title,
            employer: experience.employer,
            startDate: experience.startDate,
            endDate: experience.endDate,
            current: experience.current,
            achievements: experience.achievement
              ? [{ id: crypto.randomUUID(), text: experience.achievement, metric: "", technologies: [], tags: [], importance: "high", hidden: false }]
              : [],
          },
        },
      });
      next();
    } catch {
      toast("Could not save — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const saveSkills = async () => {
    const names = skills.split(",").map((s) => s.trim()).filter(Boolean);
    if (names.length === 0) {
      next();
      return;
    }
    setBusy(true);
    try {
      await api("/api/profile/sections/skills", {
        method: "POST",
        body: {
          data: {
            name: "Core skills",
            skills: names.map((name) => ({ id: crypto.randomUUID(), name, proficiency: "", yearsOfExperience: null, lastUsed: "", evidence: "", certification: "", relevance: "normal" })),
          },
        },
      });
      next();
    } catch {
      toast("Could not save — try again", "error");
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      const res = await api<{ resume: ResumeConfig }>("/api/resumes", {
        method: "POST",
        body: {
          name: target.targetRole ? `${target.targetRole} resume` : "My first resume",
          targetRole: target.targetRole,
          templateId: target.templateId,
          pageSize: target.pageSize,
          pageLimit: target.pageLimit,
          region: target.region,
        },
      });
      router.push(resumeHref(res.resume.id));
    } catch {
      toast("Could not create the resume", "error");
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-center text-2xl font-bold text-ink-900">
        Compact<span className="text-accent-600">CV</span>
      </p>

      {/* Progress indicator */}
      <ol className="mt-6 flex items-center justify-center gap-1.5" aria-label="Onboarding progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-1.5">
            <span
              className={cx(
                "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                i < step ? "bg-emerald-500 text-white" : i === step ? "bg-accent-600 text-white" : "bg-ink-100 text-ink-500",
              )}
              aria-current={i === step ? "step" : undefined}
            >
              {i < step ? "✓" : i + 1}
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-5 bg-ink-200" />}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-center text-sm font-medium text-ink-600">{STEPS[step]}</p>

      <div className="mt-6 rounded-2xl bg-white p-6 shadow-card">
        {step === 0 && (
          <div className="space-y-4">
            <p className="text-sm text-ink-600">
              These details go in your Master Career Profile — the permanent home for everything about
              your career. You can refine every field later.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name">
                <Input value={basics.fullName} onChange={(e) => setBasics({ ...basics, fullName: e.target.value })} autoComplete="name" />
              </Field>
              <Field label="Professional headline">
                <Input value={basics.headline} onChange={(e) => setBasics({ ...basics, headline: e.target.value })} placeholder="Senior Software Engineer" />
              </Field>
              <Field label="Email">
                <Input type="email" value={basics.email} onChange={(e) => setBasics({ ...basics, email: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input value={basics.phone} onChange={(e) => setBasics({ ...basics, phone: e.target.value })} />
              </Field>
              <Field label="City">
                <Input value={basics.city} onChange={(e) => setBasics({ ...basics, city: e.target.value })} />
              </Field>
              <Field label="Country">
                <Input value={basics.country} onChange={(e) => setBasics({ ...basics, country: e.target.value })} />
              </Field>
            </div>
            <StepButtons onSkip={next} onNext={saveBasics} busy={busy} />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Target job title">
                <Input value={target.targetRole} onChange={(e) => setTarget({ ...target, targetRole: e.target.value })} placeholder="Senior Software Engineer" />
              </Field>
              <Field label="Experience level">
                <Select value={target.seniority} onChange={(e) => setTarget({ ...target, seniority: e.target.value })}>
                  <option value="">—</option>
                  <option value="entry">Student / fresher</option>
                  <option value="mid">1–5 years</option>
                  <option value="senior">5–15 years</option>
                  <option value="executive">Manager / executive</option>
                </Select>
              </Field>
              <Field label="Country / region">
                <Select value={target.region} onChange={(e) => setTarget({ ...target, region: e.target.value })}>
                  <option value="international">International</option>
                  <option value="us">United States</option>
                  <option value="eu">Europe</option>
                  <option value="in">India</option>
                  <option value="uk">United Kingdom</option>
                </Select>
              </Field>
              <Field label="Page size">
                <Select value={target.pageSize} onChange={(e) => setTarget({ ...target, pageSize: e.target.value as "A4" | "LETTER" })}>
                  <option value="A4">A4</option>
                  <option value="LETTER">US Letter</option>
                </Select>
              </Field>
              <Field label="Resume length" hint="guidance, not a hard cut">
                <Select value={target.pageLimit} onChange={(e) => setTarget({ ...target, pageLimit: Number(e.target.value) })}>
                  <option value={1}>1 page (recommended under 5 yrs)</option>
                  <option value={2}>2 pages (senior profiles)</option>
                  <option value={3}>3+ pages (academic CV)</option>
                </Select>
              </Field>
              <Field label="Template">
                <Select value={target.templateId} onChange={(e) => setTarget({ ...target, templateId: e.target.value as TemplateId })}>
                  {TEMPLATE_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <StepButtons onSkip={next} onNext={next} busy={false} />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Field label="Professional summary" hint="2–3 lines">
              <Textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="min-h-[7rem]"
                placeholder="e.g. Full-stack engineer with 8 years of experience building high-traffic fintech platforms. Led migrations serving 4M+ users, cutting infrastructure cost 31%."
              />
            </Field>
            <p className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-500">
              A strong summary covers: scope (years/domain) → strengths → the value you bring to the
              target role. Skip it now and CompactCV will remind you in the quality checks.
            </p>
            <StepButtons onSkip={next} onNext={saveSummary} busy={busy} />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-ink-600">Add your most recent position — you can add the rest later.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Job title">
                <Input value={experience.title} onChange={(e) => setExperience({ ...experience, title: e.target.value })} />
              </Field>
              <Field label="Employer">
                <Input value={experience.employer} onChange={(e) => setExperience({ ...experience, employer: e.target.value })} />
              </Field>
              <Field label="Start (YYYY-MM)">
                <Input value={experience.startDate} onChange={(e) => setExperience({ ...experience, startDate: e.target.value })} placeholder="2021-04" />
              </Field>
              <Field label="End (YYYY-MM), empty if current">
                <Input value={experience.endDate} onChange={(e) => setExperience({ ...experience, endDate: e.target.value, current: e.target.value === "" })} />
              </Field>
            </div>
            <Field label="One achievement you're proud of" hint="action → result → metric">
              <Textarea
                value={experience.achievement}
                onChange={(e) => setExperience({ ...experience, achievement: e.target.value })}
                placeholder="Reduced checkout latency 40% by moving pricing rules to an edge cache"
              />
            </Field>
            <StepButtons onSkip={next} onNext={saveExperience} busy={busy} />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <Field label="Your core skills" hint="comma-separated">
              <Textarea
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="TypeScript, React, Node.js, PostgreSQL, AWS"
              />
            </Field>
            <StepButtons onSkip={next} onNext={saveSkills} busy={busy} />
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4 text-center">
            <p className="text-lg font-semibold text-ink-900">Your Master Profile is started 🎉</p>
            <p className="text-sm text-ink-600">
              Next we'll create your first resume{target.targetRole ? ` for “${target.targetRole}”` : ""} and open
              the builder with a live preview. Everything you skipped can be added from the Master
              Profile page whenever you like.
            </p>
            <div className="flex justify-center gap-2">
              <Button variant="secondary" onClick={() => router.push("/dashboard")}>
                Go to dashboard
              </Button>
              <Button onClick={finish} loading={busy}>
                Create my first resume
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function StepButtons({ onSkip, onNext, busy }: { onSkip: () => void; onNext: () => void; busy: boolean }) {
  return (
    <div className="flex justify-between pt-2">
      <Button variant="ghost" onClick={onSkip}>
        Skip for now
      </Button>
      <Button onClick={onNext} loading={busy}>
        Continue
      </Button>
    </div>
  );
}
