"use client";

import type { ResumeConfig } from "@/lib/engine/types";
import { TEMPLATE_LIST } from "@/lib/templates/meta";
import type { Density, PageSize, ResumeTheme, TemplateId } from "@/lib/schemas/resume";
import { Field, Select, cx } from "@/components/ui";
import { TemplateThumb } from "@/components/TemplateThumb";

const ACCENTS = ["#1d4ed8", "#0f766e", "#7c3aed", "#b91c1c", "#374151", "#0369a1"];

/**
 * Design panel: template, page setup and controlled theme customisation.
 * Every control stays within safe professional limits — body text can never
 * drop below 9.5pt and margins/spacing are clamped by the engine.
 */
export function DesignPanel({
  config,
  applyChange,
}: {
  config: ResumeConfig;
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
}) {
  const setTheme = (patch: Partial<ResumeTheme>) =>
    applyChange((c) => ({ ...c, theme: { ...c.theme, ...patch } }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-ink-900">Template</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {TEMPLATE_LIST.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyChange((c) => ({ ...c, templateId: t.id as TemplateId }))}
              className={cx(
                "rounded-lg border p-2 text-left",
                config.templateId === t.id
                  ? "border-accent-500 ring-2 ring-accent-200"
                  : "border-ink-200 hover:border-ink-300",
              )}
              aria-pressed={config.templateId === t.id}
            >
              <div className="h-20 rounded border border-ink-100 bg-ink-50 p-1.5">
                <TemplateThumb id={t.id} />
              </div>
              <p className="mt-1 text-xs font-medium text-ink-800">{t.name}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Page size">
          <Select
            value={config.pageSize}
            onChange={(e) => applyChange((c) => ({ ...c, pageSize: e.target.value as PageSize }))}
          >
            <option value="A4">A4</option>
            <option value="LETTER">US Letter</option>
          </Select>
        </Field>
        <Field label="Page limit">
          <Select
            value={config.pageLimit}
            onChange={(e) => applyChange((c) => ({ ...c, pageLimit: Number(e.target.value) }))}
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} page{n > 1 ? "s" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Density">
          <Select
            value={config.density}
            onChange={(e) => applyChange((c) => ({ ...c, density: e.target.value as Density }))}
          >
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
            <option value="ultra">Ultra compact</option>
          </Select>
        </Field>
        <Field label="Font family">
          <Select
            value={config.theme.fontFamily}
            onChange={(e) => setTheme({ fontFamily: e.target.value as ResumeTheme["fontFamily"] })}
          >
            <option value="sans">Sans-serif (Helvetica/Arial)</option>
            <option value="serif">Serif (Georgia)</option>
            <option value="mixed">Mixed (serif headings)</option>
          </Select>
        </Field>
        <Field label="Date style">
          <Select
            value={config.theme.dateStyle}
            onChange={(e) => setTheme({ dateStyle: e.target.value as ResumeTheme["dateStyle"] })}
          >
            <option value="MMM YYYY">Jan 2024</option>
            <option value="MM/YYYY">01/2024</option>
            <option value="YYYY">2024</option>
          </Select>
        </Field>
        <Field label="Bullet style">
          <Select
            value={config.theme.bulletStyle}
            onChange={(e) => setTheme({ bulletStyle: e.target.value as ResumeTheme["bulletStyle"] })}
          >
            <option value="disc">• Disc</option>
            <option value="dash">– Dash</option>
          </Select>
        </Field>
        <Field label="Header alignment">
          <Select
            value={config.theme.headerArrangement}
            onChange={(e) => setTheme({ headerArrangement: e.target.value as ResumeTheme["headerArrangement"] })}
          >
            <option value="left">Left</option>
            <option value="center">Centered</option>
          </Select>
        </Field>
      </div>

      <div>
        <p className="text-sm font-medium text-ink-800">Accent colour</p>
        <div className="mt-2 flex gap-2">
          {ACCENTS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setTheme({ accent: hex })}
              className={cx(
                "h-8 w-8 rounded-full border-2",
                config.theme.accent === hex ? "border-ink-900" : "border-transparent",
              )}
              style={{ backgroundColor: hex }}
              aria-label={`Accent colour ${hex}`}
              aria-pressed={config.theme.accent === hex}
            />
          ))}
        </div>
      </div>

      <RangeControl
        label="Font scale"
        value={config.theme.fontScale}
        min={0.95}
        max={1.1}
        step={0.025}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => setTheme({ fontScale: v })}
        note="Body text never drops below 9.5pt regardless of scale."
      />
      <RangeControl
        label="Margins"
        value={config.theme.marginScale}
        min={0.75}
        max={1.25}
        step={0.05}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => setTheme({ marginScale: v })}
      />
      <RangeControl
        label="Line spacing"
        value={config.theme.lineSpacing}
        min={1.15}
        max={1.6}
        step={0.05}
        format={(v) => v.toFixed(2)}
        onChange={(v) => setTheme({ lineSpacing: v })}
      />
    </div>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  note,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  note?: string;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm">
        <span className="font-medium text-ink-800">{label}</span>
        <span className="tabular-nums text-ink-500">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-accent-600"
        aria-label={label}
      />
      {note && <span className="text-xs text-ink-400">{note}</span>}
    </label>
  );
}
