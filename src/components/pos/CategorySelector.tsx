"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Tag, X, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Category = { id: string; name: string };

// Permite pasar directamente las categorías (Productos)
// o extraerlas de los variants (POS)
type VariantForBanner = {
  products: {
    categories: { id: string; name: string } | null;
  };
};

interface CategorySelectorBaseProps {
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  /** Texto del botón cuando no hay selección */
  allLabel?: string;
  /** Conteo de items (opcional, para mostrar en el dropdown) */
  totalCount?: number;
}

type Props =
  | (CategorySelectorBaseProps & { categories: Category[]; variants?: never })
  | (CategorySelectorBaseProps & {
      variants: VariantForBanner[];
      categories?: never;
    });

export function CategorySelector(props: Props) {
  const { selectedCategoryId, onSelectCategory } = props;
  const allLabel = props.allLabel ?? "Todas las categorías";
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Normalizamos: si vienen variants, extraemos categorías con conteo;
  // si vienen categories, las usamos tal cual.
  const categories = useMemo<{ id: string; name: string; count: number }[]>(() => {
    if (props.variants && props.variants.length >= 0 && !props.categories) {
      const map = new Map<string, { id: string; name: string; count: number }>();
      for (const v of props.variants) {
        const cat = v.products.categories;
        if (!cat) continue;
        const prev = map.get(cat.id);
        if (prev) prev.count += 1;
        else map.set(cat.id, { id: cat.id, name: cat.name, count: 1 });
      }
      return Array.from(map.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    }
    return (props.categories ?? [])
      .map((c) => ({ ...c, count: 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [props.variants, props.categories]);

  const selectedName = useMemo(() => {
    if (!selectedCategoryId) return allLabel;
    return categories.find((c) => c.id === selectedCategoryId)?.name ?? allLabel;
  }, [selectedCategoryId, categories, allLabel]);

  const showCounts = !!props.variants;
  const totalCount =
    props.totalCount ??
    (props.variants
      ? props.variants.length
      : undefined);

  // Cerrar al hacer click fuera o presionar Esc
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  if (categories.length === 0) return null;

  const pick = (id: string | null) => {
    onSelectCategory(id);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto sm:inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "w-full sm:w-auto inline-flex items-center justify-between gap-2 rounded-lg border px-4 h-11 text-sm font-medium transition-colors",
          selectedCategoryId
            ? "bg-[#B69A67] text-white border-[#B69A67]"
            : "bg-white text-[#292725] border-[#E8DFD3] hover:border-[#B69A67]"
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Tag className="w-4 h-4 shrink-0" />
          <span className="truncate">{selectedName}</span>
        </span>
        <ChevronDown
          className={cn(
            "w-4 h-4 shrink-0 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 bg-[#292725]/40 z-40 sm:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          <div
            role="listbox"
            className={cn(
              "fixed inset-x-0 bottom-0 z-50 max-h-[70dvh] overflow-y-auto rounded-t-2xl bg-white border-t border-[#E8DFD3] p-2",
              "sm:absolute sm:inset-auto sm:right-0 sm:top-[calc(100%+6px)] sm:bottom-auto sm:left-auto sm:rounded-xl sm:border sm:shadow-xl sm:w-72 sm:max-h-80"
            )}
          >
            <div className="flex items-center justify-between px-2 pb-2 sm:hidden">
              <span className="text-xs font-medium text-[#82786E] uppercase tracking-wider">
                Ver por categorías
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              role="option"
              aria-selected={selectedCategoryId === null}
              onClick={() => pick(null)}
              className={cn(
                "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors",
                selectedCategoryId === null
                  ? "bg-[#F0EBE3] text-[#292725] font-medium"
                  : "text-[#292725] hover:bg-[#F8F6F2]"
              )}
            >
              <span>{allLabel}</span>
              <span className="flex items-center gap-2">
                {showCounts && totalCount !== undefined && (
                  <span className="text-xs text-[#82786E]">{totalCount}</span>
                )}
                {selectedCategoryId === null && (
                  <Check className="w-4 h-4 text-[#B69A67]" />
                )}
              </span>
            </button>

            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => pick(cat.id)}
                  className={cn(
                    "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors",
                    active
                      ? "bg-[#F0EBE3] text-[#292725] font-medium"
                      : "text-[#292725] hover:bg-[#F8F6F2]"
                  )}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    {showCounts && cat.count > 0 && (
                      <span className="text-xs text-[#82786E]">
                        {cat.count}
                      </span>
                    )}
                    {active && <Check className="w-4 h-4 text-[#B69A67]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
