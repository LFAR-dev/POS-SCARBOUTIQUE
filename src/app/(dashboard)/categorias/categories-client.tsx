"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Power,
  Trash2,
  Loader2,
  X,
  Check,
  AlertTriangle,
  Package,
} from "lucide-react";
import {
  createCategory,
  updateCategory,
  toggleCategoryActive,
  deleteCategory,
} from "./actions";

type Category = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
};

type DialogState =
  | { type: "create" }
  | { type: "edit"; category: Category }
  | { type: "delete"; category: Category }
  | null;

export function CategoriesClient({
  initial,
  counts,
}: {
  initial: Category[];
  counts: Record<string, number>;
}) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const router = useRouter();

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Categorías
          </h2>
          <p className="text-sm text-[#82786E] mt-1">
            Toca una categoría para ver sus productos
          </p>
        </div>
        <button
          onClick={() => setDialog({ type: "create" })}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nueva categoría
        </button>
      </div>

      {initial.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
          <Package className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
          <p className="text-[#82786E] text-sm">Aún no hay categorías</p>
          <p className="text-[#C8BCAF] text-xs mt-1">
            Crea la primera para empezar a organizar tu inventario
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {initial.map((cat) => {
            const count = counts[cat.id] ?? 0;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between p-4 bg-white rounded-xl border border-[#E8DFD3] hover:border-[#B69A67] transition-colors group"
              >
                <button
                  onClick={() =>
                    router.push(`/productos?categoria=${cat.id}`)
                  }
                  className="text-left flex-1 min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        cat.is_active ? "bg-[#7D8F6B]" : "bg-[#C8BCAF]"
                      }`}
                    />
                    <p
                      className={`font-medium truncate ${
                        cat.is_active ? "text-[#292725]" : "text-[#82786E]"
                      }`}
                    >
                      {cat.name}
                    </p>
                    {!cat.is_active && (
                      <span className="text-[10px] uppercase tracking-wider text-[#82786E] bg-[#F0EBE3] px-2 py-0.5 rounded">
                        Inactiva
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-[#B69A67] font-medium">
                      {count} {count === 1 ? "producto" : "productos"}
                    </span>
                    {cat.description && (
                      <span className="text-xs text-[#82786E] truncate">
                        {cat.description}
                      </span>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0 ml-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDialog({ type: "edit", category: cat });
                    }}
                    className="p-2 rounded-lg text-[#82786E] hover:text-[#292725] hover:bg-[#F0EBE3] transition-colors"
                    aria-label="Editar categoría"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <ToggleActiveButton id={cat.id} isActive={cat.is_active} />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDialog({ type: "delete", category: cat });
                    }}
                    className="p-2 rounded-lg text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10 transition-colors"
                    aria-label="Eliminar categoría"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(dialog?.type === "create" || dialog?.type === "edit") && (
        <CategoryFormModal
          category={dialog.type === "edit" ? dialog.category : null}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.type === "delete" && (
        <DeleteConfirmModal
          category={dialog.category}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function ToggleActiveButton({ id, isActive }: { id: string; isActive: boolean }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        startTransition(async () => {
          await toggleCategoryActive(id, isActive);
          router.refresh();
        });
      }}
      disabled={isPending}
      className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
        isActive
          ? "text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10"
          : "text-[#7D8F6B] hover:text-[#7D8F6B] hover:bg-[#7D8F6B]/10"
      }`}
      aria-label={isActive ? "Desactivar" : "Activar"}
    >
      {isPending ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Power className="w-4 h-4" />
      )}
    </button>
  );
}

function CategoryFormModal({
  category,
  onClose,
}: {
  category: Category | null;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const action = category
        ? updateCategory.bind(null, category.id)
        : createCategory;
      const result = await action(formData);
      if (result?.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#292725]/40 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#E8DFD3]">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            {category ? "Editar categoría" : "Nueva categoría"}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form action={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Nombre
            </label>
            <input
              name="name"
              type="text"
              required
              autoFocus
              defaultValue={category?.name ?? ""}
              placeholder="Ej: Vestidos, Zapatos, Joyería"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Descripción (opcional)
            </label>
            <textarea
              name="description"
              rows={3}
              defaultValue={category?.description ?? ""}
              placeholder="Breve descripción"
              className="w-full px-4 py-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 h-10 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {category ? "Guardar" : "Crear"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmModal({
  category,
  onClose,
}: {
  category: Category;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [hasProducts, setHasProducts] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isDeactivating, startDeactivate] = useTransition();
  const router = useRouter();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteCategory(category.id);
      if (result?.error) {
        setError(result.error);
        setHasProducts(!!result.hasProducts);
      } else {
        router.refresh();
        onClose();
      }
    });
  }

  function handleDeactivateInstead() {
    startDeactivate(async () => {
      await toggleCategoryActive(category.id, true);
      router.refresh();
      onClose();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292725]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-[#E8DFD3] shadow-xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#C67B5C]/10 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-[#C67B5C]" />
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
              Eliminar categoría
            </h3>
            <p className="text-sm text-[#82786E] mt-1">
              ¿Eliminar{" "}
              <span className="font-medium text-[#292725]">
                &ldquo;{category.name}&rdquo;
              </span>
              ?
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {error}
          </div>
        )}

        {hasProducts ? (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-[#B69A67]/10 border border-[#B69A67]/30 text-sm text-[#292725]">
              <p className="font-medium mb-1">Alternativa segura</p>
              <p className="text-xs text-[#82786E]">
                Desactívala. Dejará de aparecer al crear productos nuevos, pero
                los productos existentes conservarán su categoría.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3]"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeactivateInstead}
                disabled={isDeactivating}
                className="flex-1 h-10 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {isDeactivating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Power className="w-4 h-4" />
                )}
                Desactivar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 pt-2">
            <button
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3]"
            >
              Cancelar
            </button>
            <button
              onClick={handleDelete}
              disabled={isPending}
              className="flex-1 h-10 rounded-lg bg-[#C67B5C] hover:bg-[#B36A4D] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Eliminar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
