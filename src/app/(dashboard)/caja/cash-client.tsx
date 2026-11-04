"use client";

import { useState, useTransition } from "react";
import {
  Lock,
  Unlock,
  DollarSign,
  AlertCircle,
  Check,
  Loader2,
  Info,
  TrendingUp,
} from "lucide-react";
import { openSession, closeSession } from "./actions";

type Session = {
  id: string;
  opened_at: string;
  initial_cash: number;
  notes: string | null;
  status: string;
};

type ClosedSession = {
  id: string;
  opened_at: string;
  closed_at: string;
  initial_cash: number;
  expected_cash: number;
  actual_cash: number;
  difference: number;
  status: string;
};

type Props = {
  openSession: Session | null;
  salesSummary: { count: number; total: number; cash: number };
  recentSessions: ClosedSession[];
  userId: string;
};

export function CashClient({ openSession, salesSummary, recentSessions }: Props) {
  if (!openSession) {
    return <OpenSessionScreen />;
  }

  return (
    <OpenSessionScreen2
      session={openSession}
      salesSummary={salesSummary}
      recentSessions={recentSessions}
    />
  );
}

function OpenSessionScreen() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await openSession(formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-6 sm:p-8">
      <div className="flex items-start gap-3 mb-6">
        <div className="w-12 h-12 rounded-full bg-[#B69A67]/10 flex items-center justify-center shrink-0">
          <Unlock className="w-6 h-6 text-[#B69A67]" />
        </div>
        <div>
          <h2 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Abrir jornada
          </h2>
          <p className="text-sm text-[#82786E] mt-1">
            Registra el efectivo con el que empiezas el día. Es la base para
            comparar al final.
          </p>
        </div>
      </div>

      <div className="p-3 rounded-lg bg-[#B69A67]/10 border border-[#B69A67]/30 mb-6 flex gap-2">
        <Info className="w-4 h-4 text-[#B69A67] shrink-0 mt-0.5" />
        <p className="text-xs text-[#82786E]">
          <strong className="text-[#292725]">¿Qué es una jornada?</strong> Es
          el periodo desde que abres hasta que cierras la caja. Al cerrarla, el
          sistema compara el efectivo que debería haber con el que realmente
          tienes, y te muestra si hay diferencias.
        </p>
      </div>

      <form action={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            Fondo inicial en caja *
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#82786E] text-lg">
              $
            </span>
            <input
              name="initial_cash"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="0.00"
              defaultValue="0"
              className="w-full h-14 pl-9 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-lg font-medium focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>
          <p className="text-xs text-[#82786E] mt-1.5">
            Es el dinero en efectivo con el que empiezas. Si no tienes, deja 0.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            Notas (opcional)
          </label>
          <textarea
            name="notes"
            rows={2}
            placeholder="Ej: Turno de la mañana"
            className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
          />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-12 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Unlock className="w-4 h-4" />
          )}
          Abrir jornada
        </button>
      </form>
    </div>
  );
}

function OpenSessionScreen2({
  session,
  salesSummary,
  recentSessions,
}: {
  session: Session;
  salesSummary: { count: number; total: number; cash: number };
  recentSessions: ClosedSession[];
}) {
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closedSummary, setClosedSummary] = useState<any>(null);

  const expected = Number(session.initial_cash) + salesSummary.cash;
  const openedAt = new Date(session.opened_at);

  return (
    <div className="space-y-6">
      {/* Estado actual */}
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-6">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-full bg-[#7D8F6B]/10 flex items-center justify-center shrink-0">
              <Unlock className="w-6 h-6 text-[#7D8F6B]" />
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
                Jornada abierta
              </h2>
              <p className="text-sm text-[#82786E] mt-0.5">
                Desde {openedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7D8F6B] bg-[#7D8F6B]/10 px-2 py-1 rounded">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7D8F6B] animate-pulse" />
            Activa
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Fondo inicial" value={`$${Number(session.initial_cash).toFixed(2)}`} />
          <Stat label="Ventas del día" value={`$${salesSummary.total.toFixed(2)}`} sub={`${salesSummary.count} ${salesSummary.count === 1 ? "venta" : "ventas"}`} />
          <Stat label="Efectivo de ventas" value={`$${salesSummary.cash.toFixed(2)}`} />
          <Stat
            label="Efectivo esperado"
            value={`$${expected.toFixed(2)}`}
            highlight
          />
        </div>

        <button
          onClick={() => setShowCloseModal(true)}
          className="w-full mt-6 h-12 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
        >
          <Lock className="w-4 h-4" />
          Cerrar jornada
        </button>
      </div>

      {/* Historial */}
      {recentSessions.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E8DFD3] p-6">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
            Jornadas anteriores
          </h3>
          <div className="space-y-2">
            {recentSessions.map((s) => {
              const diff = Number(s.difference);
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#F8F6F2] border border-[#E8DFD3]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#292725]">
                      {new Date(s.closed_at).toLocaleDateString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    <p className="text-xs text-[#82786E] mt-0.5">
                      Esperado ${Number(s.expected_cash).toFixed(2)} · Contado ${Number(s.actual_cash).toFixed(2)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded ${
                      Math.abs(diff) < 0.01
                        ? "text-[#7D8F6B] bg-[#7D8F6B]/10"
                        : diff > 0
                        ? "text-[#7D8F6B] bg-[#7D8F6B]/10"
                        : "text-[#C67B5C] bg-[#C67B5C]/10"
                    }`}
                  >
                    {Math.abs(diff) < 0.01
                      ? "Cuadrada"
                      : diff > 0
                      ? `+$${diff.toFixed(2)}`
                      : `-$${Math.abs(diff).toFixed(2)}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showCloseModal && !closedSummary && (
        <CloseSessionModal
          sessionId={session.id}
          expected={expected}
          onClose={() => setShowCloseModal(false)}
          onSuccess={(summary) => setClosedSummary(summary)}
        />
      )}

      {closedSummary && (
        <ClosedSummaryModal
          summary={closedSummary}
          onClose={() => {
            setClosedSummary(null);
            setShowCloseModal(false);
          }}
        />
      )}
    </div>
  );
}

function Stat({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`p-3 rounded-lg ${highlight ? "bg-[#B69A67]/10 border border-[#B69A67]/30" : "bg-[#F8F6F2]"}`}>
      <p className="text-[10px] text-[#82786E] uppercase tracking-wider">{label}</p>
      <p className={`font-[family-name:var(--font-playfair)] text-lg mt-1 ${highlight ? "text-[#B69A67]" : "text-[#292725]"}`}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-[#82786E] mt-0.5">{sub}</p>}
    </div>
  );
}

function CloseSessionModal({
  sessionId,
  expected,
  onClose,
  onSuccess,
}: {
  sessionId: string;
  expected: number;
  onClose: () => void;
  onSuccess: (summary: any) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [actual, setActual] = useState("");

  const actualNum = parseFloat(actual) || 0;

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await closeSession(sessionId, formData);
      if (result?.error) {
        setError(result.error);
      } else if (result.success && result.summary) {
        onSuccess(result.summary);
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-xl">
        <div className="p-5 border-b border-[#E8DFD3]">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            Cerrar jornada
          </h3>
          <p className="text-xs text-[#82786E] mt-1">
            Cuenta el efectivo que hay físicamente en la caja
          </p>
        </div>

        <form action={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 rounded-lg bg-[#B69A67]/10 border border-[#B69A67]/30 flex gap-2">
            <AlertCircle className="w-4 h-4 text-[#B69A67] shrink-0 mt-0.5" />
            <p className="text-xs text-[#82786E]">
              Cuenta todo el efectivo antes de ver el monto esperado. Esto te
              da un corte limpio.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Efectivo contado *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#82786E] text-lg">$</span>
              <input
                name="actual_cash"
                type="number"
                min="0"
                step="0.01"
                required
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                placeholder="0.00"
                className="w-full h-14 pl-9 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-lg font-medium focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          {actualNum > 0 && (
            <div className="p-3 rounded-lg bg-[#F0EBE3] text-xs text-[#82786E]">
              Diferencia: {" "}
              <strong className={actualNum - expected === 0 ? "text-[#7D8F6B]" : actualNum - expected > 0 ? "text-[#7D8F6B]" : "text-[#C67B5C]"}>
                {actualNum - expected > 0 ? "+" : ""}${(actualNum - expected).toFixed(2)}
              </strong>{" "}
              {actualNum - expected === 0 ? "(cuadrada)" : actualNum - expected > 0 ? "(sobrante)" : "(faltante)"}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Notas (opcional)
            </label>
            <textarea
              name="notes"
              rows={2}
              placeholder="Si hay diferencia, explica brevemente"
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="flex-1 h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 h-11 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Cerrar jornada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ClosedSummaryModal({ summary, onClose }: { summary: any; onClose: () => void }) {
  const diff = summary.difference;
  return (
    <div className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E8DFD3] shadow-xl p-6">
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#7D8F6B]/10 mb-3">
            <Check className="w-7 h-7 text-[#7D8F6B]" />
          </div>
          <h3 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Jornada cerrada
          </h3>
        </div>

        <div className="space-y-2 mb-5">
          <Row label="Fondo inicial" value={summary.initial_cash} />
          <Row label="Efectivo de ventas" value={summary.cash_from_sales} />
          <Row label="Efectivo esperado" value={summary.expected} />
          <Row label="Efectivo contado" value={summary.actual} />
          <div className="h-px bg-[#E8DFD3] my-2" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#292725]">Diferencia</span>
            <span
              className={`font-[family-name:var(--font-playfair)] text-xl ${
                Math.abs(diff) < 0.01 ? "text-[#7D8F6B]" : diff > 0 ? "text-[#7D8F6B]" : "text-[#C67B5C]"
              }`}
            >
              {Math.abs(diff) < 0.01 ? "$0.00" : diff > 0 ? `+$${diff.toFixed(2)}` : `-$${Math.abs(diff).toFixed(2)}`}
            </span>
          </div>
          <p className="text-xs text-[#82786E] text-center">
            {Math.abs(diff) < 0.01
              ? "La caja cuadra perfectamente."
              : diff > 0
              ? "Sobró efectivo. Verifica si registraste todas las salidas."
              : "Faltó efectivo. Revisa ventas y movimientos del día."}
          </p>
        </div>

        <button
          onClick={onClose}
          className="w-full h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-[#82786E]">{label}</span>
      <span className="text-[#292725] font-medium">${Number(value).toFixed(2)}</span>
    </div>
  );
}
