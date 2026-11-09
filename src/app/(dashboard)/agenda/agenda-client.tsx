"use client";

import { useState, useMemo, useTransition } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Loader2,
  Check,
  Trash2,
  X,
  ShoppingBag,
  Package,
  Calendar as CalendarIcon,
  DollarSign,
  User,
  Star,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Pencil,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  createEvent,
  updateEvent,
  deleteEvent,
  toggleEventComplete,
} from "./actions";

type Event = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_time: string | null;
  category: string;
  priority: string;
  reminder_minutes: number;
  is_completed: boolean;
  created_at: string;
};

const CATEGORIES: Record<string, { label: string; icon: any; color: string }> = {
  purchase: { label: "Compra", icon: ShoppingBag, color: "#B69A67" },
  delivery: { label: "Entrega", icon: Package, color: "#7D8F6B" },
  appointment: { label: "Cita", icon: CalendarIcon, color: "#5B7C99" },
  payment: { label: "Pago", icon: DollarSign, color: "#C67B5C" },
  personal: { label: "Personal", icon: User, color: "#82786E" },
  other: { label: "Otro", icon: Star, color: "#C8BCAF" },
};

const PRIORITIES: Record<string, { label: string; color: string; bg: string }> = {
  low: { label: "Baja", color: "text-[#7D8F6B]", bg: "bg-[#7D8F6B]/10" },
  medium: { label: "Media", color: "text-[#B69A67]", bg: "bg-[#B69A67]/10" },
  high: { label: "Alta", color: "text-[#C67B5C]", bg: "bg-[#C67B5C]/10" },
};

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const DAYS = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];

export function AgendaClient({ initial }: { initial: Event[] }) {
  const today = new Date();
  const [viewDate, setViewDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    today.toISOString().slice(0, 10)
  );
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Event | null>(null);
  const [deleting, setDeleting] = useState<Event | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const eventsByDate = useMemo(() => {
    const map: Record<string, Event[]> = {};
    initial.forEach((e) => {
      if (!map[e.event_date]) map[e.event_date] = [];
      map[e.event_date].push(e);
    });
    return map;
  }, [initial]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: Array<{ date: string | null; day: number | null }> = [];

    for (let i = 0; i < firstDay; i++) {
      days.push({ date: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ date: dateStr, day: d });
    }
    while (days.length % 7 !== 0) {
      days.push({ date: null, day: null });
    }
    return days;
  }, [year, month]);

  const selectedEvents = eventsByDate[selectedDate] ?? [];

  const upcomingEvents = useMemo(() => {
    const todayStr = today.toISOString().slice(0, 10);
    return initial
      .filter((e) => e.event_date >= todayStr && !e.is_completed)
      .slice(0, 5);
  }, [initial]);

  function goToMonth(offset: number) {
    setViewDate(new Date(year, month + offset, 1));
  }

  function goToToday() {
    const now = new Date();
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(now.toISOString().slice(0, 10));
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Agenda
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Tus eventos, recordatorios y actividades
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nuevo evento
        </button>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-4">
        {/* Calendario */}
        <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => goToMonth(-1)}
              className="p-2 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center">
              <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
                {MONTHS[month]} {year}
              </h2>
              <button
                onClick={goToToday}
                className="text-[10px] text-[#B69A67] hover:text-[#A88A5A] uppercase tracking-wider font-medium"
              >
                Hoy
              </button>
            </div>
            <button
              onClick={() => goToMonth(1)}
              className="p-2 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {DAYS.map((d) => (
              <div
                key={d}
                className="text-center text-[10px] font-medium text-[#82786E] uppercase tracking-wider py-1"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((d, i) => {
              if (!d.date) {
                return <div key={i} className="aspect-square" />;
              }
              const events = eventsByDate[d.date] ?? [];
              const isToday = d.date === today.toISOString().slice(0, 10);
              const isSelected = d.date === selectedDate;
              const hasPending = events.some((e) => !e.is_completed);

              return (
                <button
                  key={d.date}
                  onClick={() => setSelectedDate(d.date!)}
                  className={`aspect-square rounded-lg text-sm font-medium transition-colors relative flex flex-col items-center justify-center ${
                    isSelected
                      ? "bg-[#B69A67] text-white"
                      : isToday
                      ? "bg-[#B69A67]/10 text-[#B69A67] ring-1 ring-[#B69A67]/30"
                      : "text-[#292725] hover:bg-[#F0EBE3]"
                  }`}
                >
                  <span>{d.day}</span>
                  {events.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5">
                      {events.slice(0, 3).map((e, idx) => {
                        const cat = CATEGORIES[e.category];
                        return (
                          <span
                            key={idx}
                            className="w-1 h-1 rounded-full"
                            style={{
                              backgroundColor: isSelected
                                ? "white"
                                : e.is_completed
                                ? "#C8BCAF"
                                : cat.color,
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Panel lateral: eventos del día + próximos */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-[family-name:var(--font-playfair)] text-sm text-[#292725]">
                {new Date(selectedDate + "T12:00:00").toLocaleDateString("es-MX", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </h3>
              <button
                onClick={() => {
                  setEditing(null);
                  setShowForm(true);
                }}
                className="p-1.5 rounded-lg text-[#B69A67] hover:bg-[#B69A67]/10"
                aria-label="Agregar evento"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {selectedEvents.length === 0 ? (
              <p className="text-xs text-[#82786E] text-center py-6">
                No hay eventos este día
              </p>
            ) : (
              <div className="space-y-2">
                {selectedEvents.map((e) => (
                  <EventCard
                    key={e.id}
                    event={e}
                    onEdit={() => {
                      setEditing(e);
                      setShowForm(true);
                    }}
                    onDelete={() => setDeleting(e)}
                  />
                ))}
              </div>
            )}
          </div>

          {upcomingEvents.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4">
              <h3 className="font-[family-name:var(--font-playfair)] text-sm text-[#292725] mb-3">
                Próximos eventos
              </h3>
              <div className="space-y-2">
                {upcomingEvents.map((e) => {
                  const cat = CATEGORIES[e.category];
                  const Icon = cat.icon;
                  return (
                    <button
                      key={e.id}
                      onClick={() => {
                        setSelectedDate(e.event_date);
                        const d = new Date(e.event_date + "T12:00:00");
                        setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-[#F8F6F2] text-left"
                    >
                      <Icon
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: cat.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-[#292725] truncate">
                          {e.title}
                        </p>
                        <p className="text-[10px] text-[#82786E]">
                          {new Date(e.event_date + "T12:00:00").toLocaleDateString("es-MX", {
                            day: "numeric",
                            month: "short",
                          })}
                          {e.event_time && ` · ${e.event_time.slice(0, 5)}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <EventFormModal
          event={editing}
          defaultDate={selectedDate}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {deleting && (
        <DeleteEventModal
          event={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function EventCard({
  event,
  onEdit,
  onDelete,
}: {
  event: Event;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const cat = CATEGORIES[event.category];
  const pri = PRIORITIES[event.priority];
  const Icon = cat.icon;

  function handleToggle() {
    startTransition(async () => {
      await toggleEventComplete(event.id, event.is_completed);
      router.refresh();
    });
  }

  return (
    <div
      className={`flex items-start gap-2 p-2.5 rounded-lg border ${
        event.is_completed
          ? "bg-[#F8F6F2] border-[#E8DFD3] opacity-60"
          : "bg-white border-[#E8DFD3]"
      }`}
    >
      <button
        onClick={handleToggle}
        disabled={isPending}
        className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
          event.is_completed
            ? "bg-[#7D8F6B] border-[#7D8F6B]"
            : "border-[#C8BCAF] hover:border-[#B69A67]"
        }`}
        aria-label={event.is_completed ? "Marcar pendiente" : "Marcar completado"}
      >
        {event.is_completed && <Check className="w-2.5 h-2.5 text-white" />}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-1.5">
          <Icon className="w-3 h-3 mt-0.5 shrink-0" style={{ color: cat.color }} />
          <p
            className={`text-xs font-medium flex-1 ${
              event.is_completed
                ? "text-[#82786E] line-through"
                : "text-[#292725]"
            }`}
          >
            {event.title}
          </p>
        </div>
        {event.event_time && (
          <p className="text-[10px] text-[#82786E] mt-0.5 ml-4">
            {event.event_time.slice(0, 5)}
          </p>
        )}
        {event.description && (
          <p className="text-[10px] text-[#82786E] mt-1 ml-4 line-clamp-2">
            {event.description}
          </p>
        )}
        <div className="flex items-center gap-2 mt-1 ml-4">
          <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${pri.bg} ${pri.color}`}>
            {pri.label}
          </span>
          <span className="text-[9px] text-[#82786E]">{cat.label}</span>
        </div>
      </div>

      <div className="flex flex-col gap-0.5 shrink-0">
        <button
          onClick={onEdit}
          className="p-1 rounded text-[#82786E] hover:bg-[#F0EBE3]"
          aria-label="Editar"
        >
          <Pencil className="w-3 h-3" />
        </button>
        <button
          onClick={onDelete}
          className="p-1 rounded text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10"
          aria-label="Eliminar"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

function EventFormModal({
  event,
  defaultDate,
  onClose,
}: {
  event: Event | null;
  defaultDate: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const action = event
        ? updateEvent.bind(null, event.id)
        : createEvent;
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
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-xl max-h-[95dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#E8DFD3] sticky top-0 bg-white z-10">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            {event ? "Editar evento" : "Nuevo evento"}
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
              Título *
            </label>
            <input
              name="title"
              type="text"
              required
              autoFocus
              defaultValue={event?.title ?? ""}
              placeholder="Ej: Salida a comprar mercancía"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Fecha *
              </label>
              <input
                name="event_date"
                type="date"
                required
                defaultValue={event?.event_date ?? defaultDate}
                className="w-full h-11 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Hora
              </label>
              <input
                name="event_time"
                type="time"
                defaultValue={event?.event_time ?? ""}
                className="w-full h-11 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Categoría
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(CATEGORIES).map(([key, { label, icon: Icon, color }]) => (
                <label
                  key={key}
                  className="cursor-pointer"
                >
                  <input
                    type="radio"
                    name="category"
                    value={key}
                    defaultChecked={(event?.category ?? "other") === key}
                    className="peer sr-only"
                  />
                  <div
                    className="h-16 rounded-lg border border-[#E8DFD3] flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors peer-checked:border-[#B69A67] peer-checked:bg-[#B69A67]/10 peer-checked:text-[#B69A67] text-[#82786E]"
                  >
                    <Icon className="w-4 h-4" style={{ color }} />
                    {label}
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Prioridad
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(PRIORITIES).map(([key, { label }]) => (
                <label key={key} className="cursor-pointer">
                  <input
                    type="radio"
                    name="priority"
                    value={key}
                    defaultChecked={(event?.priority ?? "medium") === key}
                    className="peer sr-only"
                  />
                  <div className="h-10 rounded-lg border border-[#E8DFD3] flex items-center justify-center text-xs font-medium transition-colors peer-checked:border-[#B69A67] peer-checked:bg-[#B69A67]/10 peer-checked:text-[#B69A67] text-[#82786E]">
                    {label}
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Descripción
            </label>
            <textarea
              name="description"
              rows={2}
              defaultValue={event?.description ?? ""}
              placeholder="Detalles opcionales"
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          <input type="hidden" name="reminder_minutes" value={event?.reminder_minutes ?? 0} />

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 h-10 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {event ? "Guardar" : "Crear"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteEventModal({
  event,
  onClose,
}: {
  event: Event;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteEvent(event.id);
      if (result?.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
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
              Eliminar evento
            </h3>
            <p className="text-sm text-[#82786E] mt-1">
              ¿Eliminar <strong className="text-[#292725]">{event.title}</strong>?
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {error}
          </div>
        )}

        <div className="flex gap-2">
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
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
