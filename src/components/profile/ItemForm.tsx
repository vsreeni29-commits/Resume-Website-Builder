"use client";

import { useEffect, useState } from "react";
import { Button, Dialog, Field, Input, Select, Switch, Textarea, cx } from "@/components/ui";
import type { ProfileSectionKey } from "@/lib/sections/registry";
import { SECTION_REGISTRY } from "@/lib/sections/registry";
import { SECTION_FIELDS, type FieldSpec } from "./section-fields";

type ItemData = Record<string, unknown>;

/** Chip-style editor for string lists with keyboard support. */
export function StringListEditor({
  value,
  onChange,
  label,
  hint,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  label: string;
  hint?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || value.includes(v)) return;
    onChange([...value, v]);
    setDraft("");
  };
  return (
    <Field label={label} hint={hint}>
      <div className="rounded-lg border border-ink-200 bg-white p-2">
        <div className="flex flex-wrap gap-1.5">
          {value.map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2.5 py-1 text-xs text-ink-800"
            >
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                className="text-ink-400 hover:text-red-600"
                onClick={() => onChange(value.filter((_, idx) => idx !== i))}
              >
                ✕
              </button>
            </span>
          ))}
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              } else if (e.key === "Backspace" && !draft && value.length) {
                onChange(value.slice(0, -1));
              }
            }}
            onBlur={add}
            placeholder="Type and press Enter"
            className="min-w-[10rem] flex-1 border-0 px-1 py-1 text-sm focus:outline-none"
            aria-label={`Add to ${label}`}
          />
        </div>
      </div>
    </Field>
  );
}

function FieldControl({
  spec,
  value,
  onChange,
}: {
  spec: FieldSpec;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (spec.kind === "boolean") {
    return (
      <div className="flex items-center gap-3 py-1">
        <Switch checked={Boolean(value)} onChange={onChange} label={spec.label} />
        <span className="text-sm text-ink-700">{spec.label}</span>
      </div>
    );
  }
  if (spec.kind === "list") {
    return (
      <StringListEditor
        value={(value as string[]) ?? []}
        onChange={onChange}
        label={spec.label}
        hint={spec.hint}
      />
    );
  }
  if (spec.kind === "select") {
    return (
      <Field label={spec.label} hint={spec.hint}>
        <Select value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
          {spec.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
    );
  }
  if (spec.kind === "textarea") {
    return (
      <Field label={spec.label} hint={spec.privateField ? `${spec.hint ?? ""}` : spec.hint}>
        <Textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );
  }
  return (
    <Field label={spec.label} hint={spec.hint}>
      <Input
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        placeholder={spec.placeholder ?? (spec.kind === "month" ? "2023-06" : spec.kind === "url" ? "https://…" : undefined)}
        inputMode={spec.kind === "month" ? "numeric" : undefined}
      />
    </Field>
  );
}

// --- Achievements editor (experience) --------------------------------------

interface AchievementDraft {
  id: string;
  text: string;
  metric: string;
  technologies: string[];
  tags: string[];
  importance: "low" | "normal" | "high";
  hidden: boolean;
}

function AchievementsEditor({
  value,
  onChange,
}: {
  value: AchievementDraft[];
  onChange: (v: AchievementDraft[]) => void;
}) {
  const update = (i: number, patch: Partial<AchievementDraft>) =>
    onChange(value.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = value.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink-800">Achievements</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            onChange([
              ...value,
              { id: crypto.randomUUID(), text: "", metric: "", technologies: [], tags: [], importance: "normal", hidden: false },
            ])
          }
        >
          Add achievement
        </Button>
      </div>
      <p className="text-xs text-ink-500">
        Structure each bullet as action → approach → result, with a truthful metric where possible.
      </p>
      {value.map((a, i) => (
        <div key={a.id} className={cx("rounded-lg border border-ink-200 p-3", a.hidden && "opacity-60")}>
          <Textarea
            value={a.text}
            onChange={(e) => update(i, { text: e.target.value })}
            placeholder="Led migration to event-driven services, reducing deploy time from 45 to 6 minutes"
            aria-label={`Achievement ${i + 1}`}
          />
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Input
              value={a.metric}
              onChange={(e) => update(i, { metric: e.target.value })}
              placeholder="Metric, e.g. 45 min → 6 min"
              aria-label="Metric"
            />
            <Select
              value={a.importance}
              onChange={(e) => update(i, { importance: e.target.value as AchievementDraft["importance"] })}
              aria-label="Importance"
            >
              <option value="high">High importance</option>
              <option value="normal">Normal importance</option>
              <option value="low">Low importance</option>
            </Select>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
              ↑
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => move(i, 1)}
              disabled={i === value.length - 1}
              aria-label="Move down"
            >
              ↓
            </Button>
            <label className="flex items-center gap-2 text-xs text-ink-600">
              <Switch checked={!a.hidden} onChange={(v) => update(i, { hidden: !v })} label="Include achievement" />
              {a.hidden ? "Hidden" : "Included"}
            </label>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="ml-auto text-red-600"
              onClick={() => onChange(value.filter((_, idx) => idx !== i))}
            >
              Remove
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// --- Skills editor (skill categories) ---------------------------------------

interface SkillDraft {
  id: string;
  name: string;
  proficiency: string;
  yearsOfExperience: number | null;
  lastUsed: string;
  evidence: string;
  certification: string;
  relevance: "low" | "normal" | "high";
}

function SkillsEditor({ value, onChange }: { value: SkillDraft[]; onChange: (v: SkillDraft[]) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink-800">Skills in this category</p>
      <StringListEditor
        label="Skill names"
        hint="press Enter to add"
        value={value.map((s) => s.name)}
        onChange={(names) => {
          const existing = new Map(value.map((s) => [s.name, s]));
          onChange(
            names.map(
              (name) =>
                existing.get(name) ?? {
                  id: crypto.randomUUID(),
                  name,
                  proficiency: "",
                  yearsOfExperience: null,
                  lastUsed: "",
                  evidence: "",
                  certification: "",
                  relevance: "normal",
                },
            ),
          );
        }}
      />
      <p className="text-xs text-ink-500">
        Skills are printed as plain comma-separated text — no subjective rating bars, which ATS
        parsers cannot read anyway.
      </p>
    </div>
  );
}

// --- Custom section items editor --------------------------------------------

interface CustomItemDraft {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  description: string;
  url: string;
  hidden: boolean;
}

function CustomItemsEditor({
  value,
  onChange,
}: {
  value: CustomItemDraft[];
  onChange: (v: CustomItemDraft[]) => void;
}) {
  const update = (i: number, patch: Partial<CustomItemDraft>) =>
    onChange(value.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink-800">Items</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            onChange([...value, { id: crypto.randomUUID(), title: "", subtitle: "", date: "", description: "", url: "", hidden: false }])
          }
        >
          Add item
        </Button>
      </div>
      {value.map((item, i) => (
        <div key={item.id} className="space-y-2 rounded-lg border border-ink-200 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input value={item.title} onChange={(e) => update(i, { title: e.target.value })} placeholder="Title" aria-label="Item title" />
            <Input value={item.subtitle} onChange={(e) => update(i, { subtitle: e.target.value })} placeholder="Subtitle" aria-label="Item subtitle" />
            <Input value={item.date} onChange={(e) => update(i, { date: e.target.value })} placeholder="2024-03" aria-label="Item date" />
            <Input value={item.url} onChange={(e) => update(i, { url: e.target.value })} placeholder="https://…" aria-label="Item URL" />
          </div>
          <Textarea
            value={item.description}
            onChange={(e) => update(i, { description: e.target.value })}
            placeholder="Description"
            aria-label="Item description"
          />
          <div className="flex justify-end">
            <Button type="button" size="sm" variant="ghost" className="text-red-600" onClick={() => onChange(value.filter((_, idx) => idx !== i))}>
              Remove item
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// --- Generic item form dialog ----------------------------------------------

export function ItemFormDialog({
  sectionKey,
  open,
  initialData,
  onClose,
  onSave,
  saving,
}: {
  sectionKey: ProfileSectionKey;
  open: boolean;
  initialData: ItemData | null;
  onClose: () => void;
  onSave: (data: ItemData) => void;
  saving: boolean;
}) {
  const [draft, setDraft] = useState<ItemData>({});
  const [error, setError] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(initialData ? JSON.parse(JSON.stringify(initialData)) : {});
      setError("");
      setShowAdvanced(false);
    }
  }, [open, initialData]);

  const specs = SECTION_FIELDS[sectionKey];
  const basic = specs.filter((s) => !s.advanced);
  const advanced = specs.filter((s) => s.advanced);
  const noun = SECTION_REGISTRY[sectionKey].itemNoun;

  const save = () => {
    const parsed = SECTION_REGISTRY[sectionKey].schema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue ? `${issue.path.join(".")}: ${issue.message}` : "Some fields are invalid.");
      return;
    }
    onSave(parsed.data as ItemData);
  };

  const set = (name: string) => (v: unknown) => setDraft((d) => ({ ...d, [name]: v }));

  return (
    <Dialog open={open} onClose={onClose} title={`${initialData ? "Edit" : "Add"} ${noun}`} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        {basic.map((spec) => (
          <div key={spec.name} className={spec.half ? "" : "sm:col-span-2"}>
            <FieldControl spec={spec} value={draft[spec.name]} onChange={set(spec.name)} />
          </div>
        ))}
      </div>

      {sectionKey === "experience" && (
        <div className="mt-4 border-t border-ink-100 pt-4">
          <AchievementsEditor
            value={(draft.achievements as AchievementDraft[]) ?? []}
            onChange={set("achievements")}
          />
        </div>
      )}
      {sectionKey === "skills" && (
        <div className="mt-4 border-t border-ink-100 pt-4">
          <SkillsEditor value={(draft.skills as SkillDraft[]) ?? []} onChange={set("skills")} />
        </div>
      )}
      {sectionKey === "custom" && (
        <div className="mt-4 border-t border-ink-100 pt-4">
          <CustomItemsEditor value={(draft.items as CustomItemDraft[]) ?? []} onChange={set("items")} />
        </div>
      )}

      {advanced.length > 0 && (
        <div className="mt-4 border-t border-ink-100 pt-3">
          <button
            type="button"
            className="text-sm font-medium text-accent-700 hover:underline"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
          >
            {showAdvanced ? "Hide" : "Show"} more details ({advanced.length})
          </button>
          {showAdvanced && (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {advanced.map((spec) => (
                <div key={spec.name} className={spec.half ? "" : "sm:col-span-2"}>
                  <FieldControl spec={spec} value={draft[spec.name]} onChange={set(spec.name)} />
                  {spec.privateField && (
                    <p className="mt-1 text-xs text-amber-700">Private — stored for you, never printed on a resume.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} loading={saving}>
          Save {noun}
        </Button>
      </div>
    </Dialog>
  );
}
