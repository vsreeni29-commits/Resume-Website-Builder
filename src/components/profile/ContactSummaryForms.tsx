"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ClientApiError } from "@/lib/api/client";
import type { ContactInfo, SummaryDefaults } from "@/lib/schemas/profile";
import { Field, Input, Switch, Textarea, useToast } from "@/components/ui";
import { StringListEditor } from "./ItemForm";

export type SaveState = "saved" | "saving" | "dirty" | "error";

/**
 * Debounced autosave hook with optimistic concurrency. On version conflict
 * the profile is refetched and the user is told, so no edit is silently lost.
 */
function useAutosave<T extends object>(initial: T, version: number, payloadKey: "contact" | "summary") {
  const [value, setValue] = useState<T>(initial);
  const [state, setState] = useState<SaveState>("saved");
  const versionRef = useRef(version);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  const save = async (next: T) => {
    setState("saving");
    try {
      const res = await api<{ profile: { version: number } }>("/api/profile", {
        method: "PATCH",
        body: { [payloadKey]: next, version: versionRef.current },
      });
      versionRef.current = res.profile.version;
      setState("saved");
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.status === 409) {
        toast("Profile changed in another tab — reloading latest data", "error");
        queryClient.invalidateQueries({ queryKey: ["profile"] });
      } else {
        toast("Autosave failed — your latest edits are not saved yet", "error");
      }
      setState("error");
    }
  };

  const update = (patch: Partial<T>) => {
    setValue((v) => {
      const next = { ...v, ...patch };
      setState("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => save(next), 900);
      return next;
    });
  };

  return { value, update, state };
}

export function SaveStatus({ state }: { state: SaveState }) {
  const text =
    state === "saved" ? "All changes saved" : state === "saving" ? "Saving…" : state === "dirty" ? "Unsaved changes" : "Save failed — retrying on next edit";
  return (
    <span
      role="status"
      className={
        state === "error" ? "text-xs font-medium text-red-600" : "text-xs text-ink-400"
      }
    >
      {text}
    </span>
  );
}

export function ContactForm({ contact, version }: { contact: ContactInfo; version: number }) {
  const { value, update, state } = useAutosave(contact, version, "contact");
  return (
    <section aria-label="Contact information">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink-900">Contact information</h2>
        <SaveStatus state={state} />
      </div>
      <div className="mt-3 grid gap-4 rounded-xl border border-ink-100 bg-white p-4 shadow-card sm:grid-cols-2">
        <Field label="Full name">
          <Input value={value.fullName} onChange={(e) => update({ fullName: e.target.value })} autoComplete="name" />
        </Field>
        <Field label="Professional headline">
          <Input value={value.headline} onChange={(e) => update({ headline: e.target.value })} placeholder="Senior Software Engineer" />
        </Field>
        <Field label="Email">
          <Input type="email" value={value.email} onChange={(e) => update({ email: e.target.value })} />
        </Field>
        <Field label="Phone">
          <Input value={value.phone} onChange={(e) => update({ phone: e.target.value })} />
        </Field>
        <Field label="City">
          <Input value={value.city} onChange={(e) => update({ city: e.target.value })} />
        </Field>
        <Field label="Country">
          <Input value={value.country} onChange={(e) => update({ country: e.target.value })} />
        </Field>
        <Field label="LinkedIn URL">
          <Input value={value.linkedin} onChange={(e) => update({ linkedin: e.target.value })} placeholder="https://linkedin.com/in/…" />
        </Field>
        <Field label="GitHub URL">
          <Input value={value.github} onChange={(e) => update({ github: e.target.value })} placeholder="https://github.com/…" />
        </Field>
        <Field label="Portfolio URL">
          <Input value={value.portfolio} onChange={(e) => update({ portfolio: e.target.value })} />
        </Field>
        <Field label="Personal website">
          <Input value={value.website} onChange={(e) => update({ website: e.target.value })} />
        </Field>
        <Field label="Work authorization">
          <Input value={value.workAuthorization} onChange={(e) => update({ workAuthorization: e.target.value })} placeholder="e.g. US citizen, EU work permit" />
        </Field>
        <Field label="Pronouns" hint="optional">
          <Input value={value.pronouns} onChange={(e) => update({ pronouns: e.target.value })} />
        </Field>
        <div className="flex items-center gap-3">
          <Switch checked={value.willingToRelocate} onChange={(v) => update({ willingToRelocate: v })} label="Open to relocation" />
          <span className="text-sm text-ink-700">Open to relocation</span>
        </div>
        <div className="flex items-center gap-3">
          <Switch checked={value.includePronouns} onChange={(v) => update({ includePronouns: v })} label="Show pronouns on resumes" />
          <span className="text-sm text-ink-700">Show pronouns on resumes</span>
        </div>
        <div className="sm:col-span-2">
          <StringListEditor
            label="Preferred work locations"
            value={value.preferredLocations}
            onChange={(v) => update({ preferredLocations: v })}
          />
        </div>
        <details className="sm:col-span-2">
          <summary className="cursor-pointer text-sm font-medium text-accent-700">
            Sensitive &amp; region-specific fields (excluded from resumes by default)
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Postal address">
              <Textarea value={value.postalAddress} onChange={(e) => update({ postalAddress: e.target.value })} />
            </Field>
            <Field label="Nationality">
              <Input value={value.nationality} onChange={(e) => update({ nationality: e.target.value })} />
            </Field>
            <Field label="Visa status">
              <Input value={value.visaStatus} onChange={(e) => update({ visaStatus: e.target.value })} />
            </Field>
            <Field label="Date of birth" hint="only for regions that require it">
              <Input value={value.dateOfBirth} onChange={(e) => update({ dateOfBirth: e.target.value })} />
            </Field>
            <div className="flex items-center gap-3">
              <Switch checked={value.includePostalAddress} onChange={(v) => update({ includePostalAddress: v })} label="Include postal address" />
              <span className="text-sm text-ink-700">Include postal address on resumes</span>
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={value.includeNationality} onChange={(v) => update({ includeNationality: v })} label="Include nationality" />
              <span className="text-sm text-ink-700">Include nationality on resumes</span>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}

export function SummaryForm({ summary, version }: { summary: SummaryDefaults; version: number }) {
  const { value, update, state } = useAutosave(summary, version, "summary");
  return (
    <section aria-label="Professional summary">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink-900">Professional summary</h2>
        <SaveStatus state={state} />
      </div>
      <div className="mt-3 grid gap-4 rounded-xl border border-ink-100 bg-white p-4 shadow-card sm:grid-cols-2">
        <Field label="Headline">
          <Input value={value.headline} onChange={(e) => update({ headline: e.target.value })} />
        </Field>
        <Field label="Years of experience">
          <Input
            type="number"
            min={0}
            max={60}
            value={value.yearsOfExperience ?? ""}
            onChange={(e) => update({ yearsOfExperience: e.target.value === "" ? null : Number(e.target.value) })}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Summary" hint="2–3 lines: scope, strengths, target">
            <Textarea
              value={value.summary}
              onChange={(e) => update({ summary: e.target.value })}
              placeholder="Full-stack engineer with 8 years of experience building high-traffic platforms…"
            />
          </Field>
        </div>
        <Field label="Primary domain">
          <Input value={value.primaryDomain} onChange={(e) => update({ primaryDomain: e.target.value })} />
        </Field>
        <Field label="Career objective" hint="optional">
          <Input value={value.objective} onChange={(e) => update({ objective: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <StringListEditor label="Target roles" value={value.targetRoles} onChange={(v) => update({ targetRoles: v })} />
        </div>
        <div className="sm:col-span-2">
          <StringListEditor label="Core specialisations" value={value.specialisations} onChange={(v) => update({ specialisations: v })} />
        </div>
      </div>
    </section>
  );
}
