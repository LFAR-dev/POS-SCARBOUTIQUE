"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  BotMessageSquare, CheckCircle2, CircleHelp, FileWarning, Lightbulb,
  Loader2, MessageCircleQuestion, Mic, MicOff, Send, Settings2,
  Sparkles, Volume2, VolumeX, X, Trash2, PackagePlus,
} from "lucide-react";
import { submitAssistantReport } from "@/app/(dashboard)/configuracion/ayuda/actions";

type Message = { id: number; role: "assistant" | "user"; text: string; mode?: "guide" | "ai" | "memory" };
type ReportKind = "issue" | "improvement" | "question";
type Config = { ai_available: boolean; voice_enabled: boolean; reports_enabled: boolean; recent?: Array<{question:string;answer:string;mode:"guide"|"ai"}> };
const prompts = [
  "¿Cómo registro un abono?",
  "¿Cómo comparto un PDF?",
  "¿Cómo agrego productos?",
  "¿Cómo reviso el inventario?",
];
const greeting = "¡Hola! Soy Ayuda Scarlett ✨. Puedo orientarte con créditos, ventas, productos y apartados. Si detectas un error o tienes una idea, puedes enviarla en la pestaña Reportar.";

type SpeechRecognitionRuntime = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: null | ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void);
  onerror: null | (() => void);
  onend: null | (() => void);
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionRuntime;

export function HelpScarlett() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "report">("chat");
  const [config, setConfig] = useState<Config>({ ai_available:false, voice_enabled:true, reports_enabled:true });
  const [messages, setMessages] = useState<Message[]>([{id:0,role:"assistant",text:greeting,mode:"guide"}]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoRead, setAutoRead] = useState(false);
  const [error, setError] = useState("");
  const [reportKind, setReportKind] = useState<ReportKind>("issue");
  const [reportTitle, setReportTitle] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [reportResult, setReportResult] = useState("");
  const [reportPending, startReport] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);
  const latestId = useRef(0);
  const historyLoaded = useRef(false);
  const recognition = useRef<SpeechRecognitionRuntime | null>(null);
  const [micSupported, setMicSupported] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/ayuda-scarlett", { cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then((c: Config | null) => {
        if (!c) return;
        setConfig(c);
        // Restaurar un máximo de 6 preguntas recientes de la misma cuenta.
        // No se envían tokens a OpenAI para cargar el historial.
        if (!historyLoaded.current) {
          historyLoaded.current = true;
          const restored = (c.recent ?? []).flatMap(item => [
            { id:++latestId.current,role:"user" as const,text:item.question },
            { id:++latestId.current,role:"assistant" as const,text:item.answer,mode:item.mode },
          ]);
          if (restored.length) {
            setMessages(old => old.length > 1 ? old : [old[0], ...restored]);
          }
        }
      })
      .catch(() => undefined);
    const w = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    setMicSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      recognition.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  function say(text: string) {
    if (!("speechSynthesis" in window) || !config.voice_enabled) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 1600));
    utterance.lang = "es-MX";
    utterance.rate = 0.94;
    utterance.pitch = 1.03;
    const spanish = window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith("es"));
    if (spanish) utterance.voice = spanish;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }
  function toggleListening() {
    if (listening) {
      recognition.current?.stop();
      setListening(false);
      return;
    }
    const w = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Constructor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Constructor || !config.voice_enabled) {
      setError("Tu navegador no admite dictado. Puedes escribir tu pregunta.");
      return;
    }
    try {
      const instance = new Constructor();
      instance.lang = "es-MX";
      instance.continuous = false;
      instance.interimResults = false;
      instance.onresult = e => {
        const heard = e.results[0]?.[0]?.transcript;
        if (heard) setDraft(v => (v ? v + " " : "") + heard);
      };
      instance.onerror = () => {
        setListening(false);
        setError("No se pudo usar el micrófono. Comprueba los permisos del navegador.");
      };
      instance.onend = () => setListening(false);
      recognition.current = instance;
      instance.start();
      setListening(true);
      setError("");
    } catch {
      setError("No se pudo activar el micrófono.");
    }
  }

  async function ask(message: string) {
    const question = message.trim();
    if (!question || sending) return;
    setMessages(old => [...old, {id: ++latestId.current, role:"user", text:question}]);
    setDraft("");
    setSending(true);
    setError("");
    try {
      const r = await fetch("/api/ayuda-scarlett", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({message: question}),
      });
      const result = await r.json() as { reply?: string; notice?: string; error?: string; mode?: "guide" | "ai" | "memory" };
      if (!r.ok || !result.reply) throw new Error(result.error || "No se pudo obtener respuesta.");
      setMessages(old => [...old,{id:++latestId.current,role:"assistant",text:result.reply!,mode:result.mode}]);
      if (result.notice) setError(result.notice);
      if (autoRead) say(result.reply);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error de conexión.");
    } finally { setSending(false); }
  }

  async function clearHistory() {
    if (!window.confirm("¿Quieres borrar el historial guardado de esta cuenta? No afecta productos, créditos, ventas ni reportes.")) return;
    setError("");
    try {
      const response = await fetch("/api/ayuda-scarlett", { method: "DELETE", cache: "no-store" });
      if (!response.ok) throw new Error("No fue posible borrar el historial.");
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setMessages([{id:0,role:"assistant",text:greeting,mode:"guide"}]);
      setError("Historial y respuestas guardadas eliminados de esta cuenta.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error al borrar el historial.");
    }
  }

  function sendReport() {
    setError("");
    setReportResult("");
    startReport(async () => {
      const result = await submitAssistantReport({
        kind: reportKind,
        title: reportTitle,
        description: reportDescription,
      });
      if (result.error) setError(result.error);
      else {
        setReportResult("Reporte enviado y registrado correctamente. La administración podrá revisarlo y darle seguimiento.");
        setReportTitle("");
        setReportDescription("");
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(o => !o)}
        aria-label={open ? "Cerrar Ayuda Scarlett" : "Abrir Ayuda Scarlett"}
        aria-expanded={open}
        className="group fixed bottom-[max(18px,env(safe-area-inset-bottom))] right-4 z-[80] flex h-14 w-14 items-center justify-center rounded-[20px] border border-white/60 bg-gradient-to-br from-[#BEA479] to-[#8C7049] text-white shadow-[0_10px_32px_rgba(105,77,45,0.28)] transition-all hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B69A67] sm:bottom-6 sm:right-6">
        <span aria-hidden className="absolute inset-0 rounded-[20px] ring-2 ring-[#B69A67]/25 motion-safe:animate-pulse" />
        {open ? <X className="relative h-6 w-6" /> : (
          <span className="relative">
            <BotMessageSquare className="h-7 w-7 motion-safe:group-hover:-rotate-6 motion-safe:transition-transform" />
            <Sparkles className="absolute -right-2 -top-2 h-3.5 w-3.5 motion-safe:animate-pulse" />
          </span>
        )}
      </button>
      {open && (
        <section role="dialog" aria-modal="true" aria-label="Ayuda Scarlett"
          className="fixed bottom-[calc(85px+env(safe-area-inset-bottom))] right-2 z-[79] flex h-[min(75dvh,640px)] max-h-[calc(100dvh-105px-env(safe-area-inset-bottom))] w-[calc(100vw-16px)] max-w-[420px] flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#FFFEFC] shadow-[0_20px_60px_rgba(39,28,18,0.24)] sm:bottom-24 sm:right-6">
          <header className="shrink-0 border-b border-[#E8DFD3] bg-gradient-to-r from-[#FBF8F3] to-white px-4 pb-3 pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-[#B69A67]/15 text-[#8C7049]">
                  <BotMessageSquare className="h-6 w-6" />
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#7D8F6B]" />
                </div>
                <div>
                  <h2 className="font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">Ayuda Scarlett</h2>
                  <p className="text-[11px] text-[#82786E]">{config.ai_available ? "Asistente inteligente disponible" : "Guía del sistema y soporte"}</p>
                </div>
              </div>
              <Link href="/configuracion/ayuda" onClick={() => setOpen(false)}
                title="Configuración de ayuda y reportes" aria-label="Configuración de Ayuda Scarlett"
                className="rounded-lg p-2 text-[#8C7049] hover:bg-[#F0EBE3]">
                <Settings2 className="h-5 w-5" />
              </Link>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#F0EBE3]/60 p-1">
              <button type="button" onClick={() => { setTab("chat"); setError(""); }}
                className={"flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors " +
                  (tab === "chat" ? "bg-white text-[#292725] shadow-sm" : "text-[#82786E]")}>
                <MessageCircleQuestion className="h-4 w-4" /> Preguntar
              </button>
              <button type="button" onClick={() => { setTab("report"); setError(""); }}
                className={"flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors " +
                  (tab === "report" ? "bg-white text-[#292725] shadow-sm" : "text-[#82786E]")}>
                <FileWarning className="h-4 w-4" /> Reportar
              </button>
            </div>
          </header>

          {tab === "chat" ? (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8F6F2] px-2.5 py-2 text-[10px] text-[#786D62]">
                  <span>Memoria privada: reutiliza preguntas sin gastar tokens</span>
                  <div className="flex items-center gap-2">
                    <Link href="/productos" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 font-semibold text-[#8C7049] underline underline-offset-2" title="Dar de alta productos">
                      <PackagePlus className="h-3.5 w-3.5" /> Alta
                    </Link>
                    {messages.length > 1 && (
                      <button type="button" onClick={() => { void clearHistory(); }} className="inline-flex items-center gap-1 font-semibold text-[#8C7049] underline underline-offset-2" title="Borrar mi historial">
                        <Trash2 className="h-3.5 w-3.5" /> Limpiar
                      </button>
                    )}
                  </div>
                </div>
                {messages.map(m => (
                  <div key={m.id} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
                    <div className={"max-w-[91%] rounded-2xl px-3 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap " +
                      (m.role === "user" ? "rounded-br-sm bg-[#B69A67] text-white" :
                        "rounded-bl-sm border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725]")}>
                      {m.text}
                      {m.role === "assistant" && m.mode === "memory" && (
                        <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-[#8C7049]">
                          <CheckCircle2 className="h-3 w-3" /> Respuesta recordada · sin consumo de IA
                        </div>
                      )}
                      {m.role === "assistant" && m.id !== 0 && config.voice_enabled && typeof window !== "undefined" && "speechSynthesis" in window && (
                        <button type="button" onClick={() => say(m.text)} title="Escuchar respuesta"
                          className="mt-2 flex items-center gap-1 text-[11px] text-[#8C7049] underline underline-offset-2">
                          <Volume2 className="h-3 w-3" /> Escuchar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {sending && <div className="flex items-center gap-2 text-xs text-[#82786E]"><Loader2 className="h-4 w-4 animate-spin" /> Consultando la ayuda…</div>}
                {messages.length === 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {prompts.map(p => (
                      <button key={p} type="button" onClick={() => { void ask(p); }}
                        className="rounded-full border border-[#E8DFD3] bg-white px-3 py-1.5 text-[11px] font-medium text-[#786D62] hover:border-[#B69A67]">
                        {p}
                      </button>
                    ))}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
              <div className="shrink-0 border-t border-[#E8DFD3] bg-white p-3">
                {error && <p role="status" className="mb-2 rounded-lg bg-[#FAF3E8] p-2 text-[11px] text-[#8C7049]">{error}</p>}
                <form onSubmit={e => { e.preventDefault(); void ask(draft); }} className="flex items-end gap-2">
                  <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={2} maxLength={1800}
                    placeholder="¿En qué puedo ayudarte?"
                    aria-label="Tu pregunta"
                    className="min-w-0 flex-1 resize-none rounded-xl border border-[#E8DFD3] bg-[#F8F6F2] p-2.5 text-[13px] text-[#292725] outline-none focus:border-[#B69A67]" />
                  {config.voice_enabled && micSupported && (
                    <button type="button" onClick={toggleListening} title={listening ? "Detener dictado" : "Dictar pregunta"}
                      className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8DFD3] " +
                        (listening ? "bg-[#C67B5C]/20 text-[#C67B5C]" : "bg-white text-[#8C7049]")}>
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                  )}
                  <button type="submit" disabled={sending || !draft.trim()}
                    aria-label="Enviar pregunta"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B69A67] text-white disabled:opacity-40">
                    <Send className="h-4 w-4" />
                  </button>
                </form>
                {config.voice_enabled && typeof window !== "undefined" && "speechSynthesis" in window && (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#82786E]">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={autoRead} onChange={e=>setAutoRead(e.target.checked)}
                        className="accent-[#B69A67]" />
                      Leer respuestas en voz alta
                    </label>
                    {speaking && <button type="button" onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false); }}
                      className="flex items-center gap-1 text-[#8C7049]">
                      <VolumeX className="h-3 w-3" /> Detener
                    </button>}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292725]">
                  <Lightbulb className="h-4 w-4 text-[#B69A67]" /> Enviar a la administración
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#82786E]">
                  Cuenta qué pasó o qué te gustaría mejorar. El reporte quedará guardado; no modifica datos ni saldos por sí solo.
                </p>
              </div>
              <div>
                <label htmlFor="scarlett-help-kind" className="block text-xs font-semibold text-[#786D62]">Tipo de solicitud</label>
                <select id="scarlett-help-kind" value={reportKind} onChange={e => setReportKind(e.target.value as ReportKind)}
                  className="mt-1 w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-sm text-[#292725]">
                  <option value="issue">Algo no funciona</option>
                  <option value="improvement">Propuesta de mejora</option>
                  <option value="question">Duda para revisión</option>
                </select>
              </div>
              <div>
                <label htmlFor="scarlett-help-title" className="block text-xs font-semibold text-[#786D62]">Título</label>
                <input id="scarlett-help-title" value={reportTitle} maxLength={160} onChange={e=>setReportTitle(e.target.value)}
                  placeholder="Ej. No me deja registrar un abono"
                  className="mt-1 w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-sm text-[#292725]" />
              </div>
              <div>
                <label htmlFor="scarlett-help-description" className="block text-xs font-semibold text-[#786D62]">¿Qué sucedió o qué necesitas?</label>
                <textarea id="scarlett-help-description" value={reportDescription} maxLength={3000}
                  onChange={e=>setReportDescription(e.target.value)} rows={5}
                  placeholder="Cuéntanos la pantalla, lo que intentabas hacer y el resultado que esperabas. No incluyas contraseñas ni datos bancarios."
                  className="mt-1 w-full resize-none rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-sm text-[#292725]" />
              </div>
              {error && <p role="alert" className="rounded-lg bg-[#C67B5C]/10 p-3 text-xs text-[#A34E3B]">{error}</p>}
              {reportResult && <p role="status" className="flex items-start gap-2 rounded-lg bg-[#7D8F6B]/10 p-3 text-xs text-[#536D48]">
                <CheckCircle2 className="h-4 w-4 shrink-0" /> {reportResult}</p>}
              <button type="button" onClick={sendReport}
                disabled={reportPending || !config.reports_enabled || reportTitle.trim().length<4 || reportDescription.trim().length<10}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#B69A67] text-sm font-semibold text-white disabled:opacity-40">
                {reportPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Enviar reporte
              </button>
              {!config.reports_enabled && <p className="text-xs text-[#82786E]">Los reportes están desactivados desde Configuración.</p>}
              <p className="text-center text-[11px] text-[#82786E]">
                <CircleHelp className="mr-1 inline h-3.5 w-3.5" />
                La administración revisará los reportes en Configuración → Ayuda Scarlett.
              </p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
