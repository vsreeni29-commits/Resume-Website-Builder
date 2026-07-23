"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "@/lib/api/client";
import { SECTION_REGISTRY, type ProfileSectionKey, type SectionItemRow } from "@/lib/sections/registry";
import { Badge, Button, EmptyState, Switch, cx, useToast } from "@/components/ui";
import { ItemFormDialog } from "./ItemForm";
import { itemCardText } from "./section-fields";

type ItemData = Record<string, unknown>;

/**
 * Generic editor for one repeatable profile section: add, edit, duplicate,
 * hide, remove and reorder (drag-and-drop plus keyboard/button alternatives).
 */
export function SectionEditor({ sectionKey, items }: { sectionKey: ProfileSectionKey; items: SectionItemRow[] }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const def = SECTION_REGISTRY[sectionKey];
  const [editing, setEditing] = useState<SectionItemRow | null>(null);
  const [adding, setAdding] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["profile"] });

  const create = useMutation({
    mutationFn: (data: ItemData) => api(`/api/profile/sections/${sectionKey}`, { method: "POST", body: { data } }),
    onSuccess: () => {
      toast("Added");
      setAdding(false);
      invalidate();
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save", "error"),
  });
  const update = useMutation({
    mutationFn: ({ id, data, version }: { id: string; data: ItemData; version: number }) =>
      api(`/api/profile/sections/${sectionKey}/${id}`, { method: "PATCH", body: { data, version } }),
    onSuccess: () => {
      toast("Saved");
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save", "error"),
  });
  const toggleHidden = useMutation({
    mutationFn: ({ id, hidden, version }: { id: string; hidden: boolean; version: number }) =>
      api(`/api/profile/sections/${sectionKey}/${id}`, { method: "PATCH", body: { hidden, version } }),
    onSuccess: invalidate,
    onError: () => toast("Could not update", "error"),
  });
  const duplicate = useMutation({
    mutationFn: (id: string) => api(`/api/profile/sections/${sectionKey}/${id}/duplicate`, { method: "POST" }),
    onSuccess: () => {
      toast("Duplicated");
      invalidate();
    },
    onError: () => toast("Could not duplicate", "error"),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/profile/sections/${sectionKey}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast("Removed");
      invalidate();
    },
    onError: () => toast("Could not remove", "error"),
  });
  const reorder = useMutation({
    mutationFn: (orderedIds: string[]) =>
      api(`/api/profile/sections/${sectionKey}/reorder`, { method: "POST", body: { orderedIds } }),
    onSuccess: invalidate,
    onError: () => toast("Could not reorder", "error"),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    reorder.mutate(arrayMove(items, oldIndex, newIndex).map((i) => i.id));
  };

  const moveBy = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    reorder.mutate(arrayMove(items, index, j).map((i) => i.id));
  };

  return (
    <section aria-label={def.title}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink-900">
          {def.title} {items.length > 0 && <span className="text-sm font-normal text-ink-400">({items.length})</span>}
        </h2>
        <Button size="sm" onClick={() => setAdding(true)}>
          Add {def.itemNoun}
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title={`No ${def.title.toLowerCase()} yet`}
            description={`Everything you add stays in your Master Profile — each resume then chooses what to include.`}
            action={
              <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
                Add your first {def.itemNoun}
              </Button>
            }
          />
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <ul className="mt-3 space-y-2">
              {items.map((item, index) => (
                <SortableItemCard
                  key={item.id}
                  item={item}
                  sectionKey={sectionKey}
                  index={index}
                  total={items.length}
                  onEdit={() => setEditing(item)}
                  onMove={moveBy}
                  onToggleHidden={() =>
                    toggleHidden.mutate({ id: item.id, hidden: !item.hidden, version: item.version })
                  }
                  onDuplicate={() => duplicate.mutate(item.id)}
                  onRemove={() => {
                    if (window.confirm(`Remove this ${def.itemNoun} from your Master Profile? Resumes that used it will no longer show it.`)) {
                      remove.mutate(item.id);
                    }
                  }}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <ItemFormDialog
        sectionKey={sectionKey}
        open={adding || editing !== null}
        initialData={(editing?.data as ItemData) ?? null}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        saving={create.isPending || update.isPending}
        onSave={(data) => {
          if (editing) update.mutate({ id: editing.id, data, version: editing.version });
          else create.mutate(data);
        }}
      />
    </section>
  );
}

function SortableItemCard({
  item,
  sectionKey,
  index,
  total,
  onEdit,
  onMove,
  onToggleHidden,
  onDuplicate,
  onRemove,
}: {
  item: SectionItemRow;
  sectionKey: ProfileSectionKey;
  index: number;
  total: number;
  onEdit: () => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onToggleHidden: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const { title, subtitle } = itemCardText(sectionKey, item.data as Record<string, unknown>);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(
        "rounded-xl border border-ink-100 bg-white p-3 shadow-card",
        isDragging && "z-10 opacity-80 shadow-page",
        item.hidden && "opacity-60",
      )}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="cursor-grab touch-none rounded p-1 text-ink-300 hover:text-ink-600"
          aria-label={`Drag to reorder ${title}`}
          {...attributes}
          {...listeners}
        >
          ⠿
        </button>
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
          <p className="truncate text-sm font-semibold text-ink-900">{title}</p>
          {subtitle && <p className="truncate text-xs text-ink-500">{subtitle}</p>}
        </button>
        {item.hidden && <Badge tone="neutral">Hidden</Badge>}
        <div className="flex flex-none items-center gap-1">
          <Button size="sm" variant="ghost" aria-label="Move up" onClick={() => onMove(index, -1)} disabled={index === 0}>
            ↑
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Move down"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
          >
            ↓
          </Button>
          <Switch checked={!item.hidden} onChange={onToggleHidden} label={`Include ${title} on resumes`} />
          <Button size="sm" variant="ghost" onClick={onDuplicate} aria-label={`Duplicate ${title}`}>
            ⧉
          </Button>
          <Button size="sm" variant="ghost" onClick={onEdit}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" className="text-red-600" onClick={onRemove} aria-label={`Remove ${title}`}>
            ✕
          </Button>
        </div>
      </div>
    </li>
  );
}
