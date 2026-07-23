"use client";

import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { SECTION_TITLES } from "@/lib/engine/compose";
import { DEFAULT_SECTION_ORDER, type SectionConfig, type SectionKey } from "@/lib/schemas/resume";
import type { ProfileSectionKey } from "@/lib/sections/registry";
import { itemCardText } from "@/components/profile/section-fields";
import { Badge, Button, Switch, cx } from "@/components/ui";
import Link from "next/link";

/** Maps resume section keys to profile section keys holding their items. */
const SECTION_TO_PROFILE: Partial<Record<SectionKey, ProfileSectionKey>> = {
  experience: "experience",
  projects: "projects",
  education: "education",
  skills: "skills",
  certifications: "certifications",
  awards: "awards",
  publications: "publications",
  patents: "patents",
  volunteering: "volunteering",
  languages: "languages",
  courses: "courses",
  memberships: "memberships",
  careerBreaks: "careerBreaks",
  custom: "custom",
};

/**
 * Content panel: orders/toggles sections and selects, orders and overrides
 * individual items for this resume. Excluding an item never touches the
 * Master Profile.
 */
export function ContentPanel({
  profile,
  config,
  applyChange,
  onEditItem,
}: {
  profile: FullProfile;
  config: ResumeConfig;
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
  onEditItem: (itemId: string, sectionKey: string) => void;
}) {
  const sections: SectionConfig[] = (config.sections.length ? config.sections : DEFAULT_SECTION_ORDER)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const moveSection = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= sections.length) return;
    const next = sections.slice();
    [next[index], next[j]] = [next[j]!, next[index]!];
    applyChange((c) => ({ ...c, sections: next.map((s, i) => ({ ...s, sortOrder: i })) }));
  };

  const toggleSection = (key: SectionKey) => {
    applyChange((c) => ({
      ...c,
      sections: sections.map((s) => (s.key === key ? { ...s, visible: !s.visible } : s)),
    }));
  };

  const renameSection = (key: SectionKey, customTitle: string) => {
    applyChange((c) => ({
      ...c,
      sections: sections.map((s) => (s.key === key ? { ...s, customTitle } : s)),
    }));
  };

  const setIncluded = (sectionKey: SectionKey, itemId: string, included: boolean) => {
    applyChange((c) => ({
      ...c,
      selections: {
        ...c.selections,
        [sectionKey]: {
          ...(c.selections[sectionKey] ?? {}),
          [itemId]: { ...(c.selections[sectionKey]?.[itemId] ?? { sortOrder: null }), included },
        },
      },
    }));
  };

  const moveItem = (sectionKey: SectionKey, orderedIds: string[], index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= orderedIds.length) return;
    const next = orderedIds.slice();
    [next[index], next[j]] = [next[j]!, next[index]!];
    applyChange((c) => ({
      ...c,
      selections: {
        ...c.selections,
        [sectionKey]: Object.fromEntries(
          next.map((id, i) => [
            id,
            { included: c.selections[sectionKey]?.[id]?.included ?? true, sortOrder: i },
          ]),
        ),
      },
    }));
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-ink-800">Target job title</span>
          <input
            value={config.targetRole}
            onChange={(e) => applyChange((c) => ({ ...c, targetRole: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
            placeholder="Senior Software Engineer"
          />
        </label>
        <p className="self-end text-xs text-ink-500">
          Used for relevance ranking, the headline and the PDF filename.
        </p>
      </div>

      {sections.map((section, index) => {
        const profileKey = SECTION_TO_PROFILE[section.key];
        const items = profileKey ? profile.sections[profileKey].filter((r) => !r.hidden) : [];
        const selection = config.selections[section.key] ?? {};
        const orderedItems = items
          .slice()
          .sort((a, b) => {
            const sa = selection[a.id]?.sortOrder ?? null;
            const sb = selection[b.id]?.sortOrder ?? null;
            if (sa !== null && sb !== null) return sa - sb;
            if (sa !== null) return -1;
            if (sb !== null) return 1;
            return a.sortOrder - b.sortOrder;
          });

        return (
          <details
            key={section.key}
            className={cx("rounded-xl border border-ink-100 bg-white", !section.visible && "opacity-70")}
            open={section.key === "experience"}
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5">
              <span className="flex-1 text-sm font-semibold text-ink-900">
                {section.customTitle || SECTION_TITLES[section.key]}
                {orderedItems.length > 0 && section.key !== "summary" && (
                  <span className="ml-1.5 text-xs font-normal text-ink-400">
                    {orderedItems.filter((i) => selection[i.id]?.included !== false).length}/{orderedItems.length}
                  </span>
                )}
              </span>
              <Button size="sm" variant="ghost" aria-label="Move section up" onClick={(e) => { e.preventDefault(); moveSection(index, -1); }} disabled={index === 0}>
                ↑
              </Button>
              <Button size="sm" variant="ghost" aria-label="Move section down" onClick={(e) => { e.preventDefault(); moveSection(index, 1); }} disabled={index === sections.length - 1}>
                ↓
              </Button>
              <Switch
                checked={section.visible}
                onChange={() => toggleSection(section.key)}
                label={`Show ${SECTION_TITLES[section.key]} section`}
              />
            </summary>
            <div className="border-t border-ink-100 px-3 py-2.5">
              <label className="mb-2 block">
                <span className="text-xs text-ink-500">Section title on this resume</span>
                <input
                  value={section.customTitle}
                  onChange={(e) => renameSection(section.key, e.target.value)}
                  placeholder={SECTION_TITLES[section.key]}
                  className="mt-0.5 w-full rounded-md border border-ink-200 px-2 py-1 text-sm"
                />
              </label>

              {section.key === "summary" ? (
                <SummaryChooser profile={profile} config={config} applyChange={applyChange} onEditItem={onEditItem} />
              ) : orderedItems.length === 0 ? (
                <p className="py-1 text-xs text-ink-500">
                  Nothing in your Master Profile yet —{" "}
                  <Link className="text-accent-700 underline" href="/profile">
                    add items there
                  </Link>{" "}
                  and they appear here.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {orderedItems.map((item, itemIndex) => {
                    const included = selection[item.id]?.included !== false;
                    const hasOverride = Boolean(config.overrides[item.id] && Object.keys(config.overrides[item.id]!).length);
                    const { title, subtitle } = itemCardText(profileKey!, item.data as Record<string, unknown>);
                    return (
                      <li key={item.id} className={cx("flex items-center gap-2 rounded-lg border border-ink-100 px-2 py-1.5", !included && "opacity-50")}>
                        <Switch checked={included} onChange={(v) => setIncluded(section.key, item.id, v)} label={`Include ${title}`} />
                        <button type="button" onClick={() => onEditItem(item.id, section.key)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-sm text-ink-800">{title}</span>
                          {subtitle && <span className="block truncate text-xs text-ink-400">{subtitle}</span>}
                        </button>
                        {hasOverride && <Badge tone="blue">customised</Badge>}
                        <Button size="sm" variant="ghost" aria-label={`Move ${title} up`} onClick={() => moveItem(section.key, orderedItems.map((i) => i.id), itemIndex, -1)} disabled={itemIndex === 0}>
                          ↑
                        </Button>
                        <Button size="sm" variant="ghost" aria-label={`Move ${title} down`} onClick={() => moveItem(section.key, orderedItems.map((i) => i.id), itemIndex, 1)} disabled={itemIndex === orderedItems.length - 1}>
                          ↓
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function SummaryChooser({
  profile,
  config,
  applyChange,
  onEditItem,
}: {
  profile: FullProfile;
  config: ResumeConfig;
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
  onEditItem: (itemId: string, sectionKey: string) => void;
}) {
  const variants = profile.sections.summaryVariants.filter((v) => !v.hidden);
  const selection = config.selections["summary"] ?? {};
  const chosenId = variants.find((v) => selection[v.id]?.included === true)?.id ?? "";
  const hasOverride = config.overrides["summary"]?.["text"] !== undefined;

  const choose = (id: string) => {
    applyChange((c) => ({
      ...c,
      selections: {
        ...c.selections,
        summary: id ? { [id]: { included: true, sortOrder: 0 } } : {},
      },
    }));
  };

  return (
    <div className="space-y-2">
      <label className="block">
        <span className="text-xs text-ink-500">Summary source</span>
        <select
          value={chosenId}
          onChange={(e) => choose(e.target.value)}
          className="mt-0.5 w-full rounded-md border border-ink-200 px-2 py-1.5 text-sm"
        >
          <option value="">Profile default summary</option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {(v.data as { title?: string }).title || "Variant"}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => onEditItem("summary", "summary")}>
          {hasOverride ? "Edit resume-specific summary" : "Customise wording for this resume"}
        </Button>
        {hasOverride && <Badge tone="blue">customised</Badge>}
      </div>
    </div>
  );
}
