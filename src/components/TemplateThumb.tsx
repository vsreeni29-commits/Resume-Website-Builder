/** Miniature schematic of each template, used on cards and galleries. */
export function TemplateThumb({ id }: { id: string }) {
  const bar = "rounded-sm bg-ink-200";
  const accent = "rounded-sm bg-accent-300";
  if (id === "modern-compact") {
    return (
      <div className="flex h-full gap-2">
        <div className="flex-1 space-y-1.5">
          <div className={`${accent} h-3 w-3/4`} />
          <div className={`${bar} h-1.5 w-full`} />
          <div className={`${bar} h-1.5 w-5/6`} />
          <div className={`${bar} h-1.5 w-full`} />
          <div className={`${bar} h-1.5 w-2/3`} />
        </div>
        <div className="w-1/3 space-y-1.5 border-l border-ink-200 pl-2">
          <div className={`${accent} h-2 w-full`} />
          <div className={`${bar} h-1.5 w-5/6`} />
          <div className={`${bar} h-1.5 w-4/6`} />
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <div className={`${accent} h-3 ${id === "executive" ? "mx-auto w-1/2" : "w-2/3"}`} />
      <div className={`${bar} h-1.5 w-full`} />
      <div className={`${accent} h-2 w-1/4`} />
      <div className={`${bar} h-1.5 w-full`} />
      <div className={`${bar} h-1.5 w-5/6`} />
      <div className={`${accent} h-2 w-1/4`} />
      <div className={`${bar} h-1.5 w-full`} />
      <div className={`${bar} h-1.5 w-3/4`} />
    </div>
  );
}
