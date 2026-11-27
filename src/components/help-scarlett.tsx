"use client";

import { useEffect, useRef, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import {
  BotMessageSquare, CheckCircle2, CircleHelp, FileWarning, Lightbulb,
  Loader2, MessageCircleQuestion, Mic, MicOff, Send,
  Sparkles, Trash2, Volume2, VolumeX, X,
} from "lucide-react";
import { submitAssistantReport } from "@/app/(dashboard)/configuracion/ayuda/actions";
import { AssistantLayawayExchange } from "@/components/assistant-layaway-exchange";

type Message = {
  id: number;
  role: "assistant" | "user";
  text: string;
  mode?: "guide" | "ai" | "memory";
  action?: "prepare_layaway_exchange";
};
type ReportKind = "issue" | "improvement" | "question";
type Config = { ai_available: boolean; voice_enabled: boolean; reports_enabled: boolean; recent?: Array<{question:string;answer:string;mode:"guide"|"ai"}> };
const prompts = [
  "¿Cómo registro un abono?",
  "¿Cómo comparto un PDF?",
  "¿Cómo agrego productos?",
  "Quiero cambiar una prenda de un apartado",
];
const greeting = "¡Hola, Scarlett! ¿En qué te puedo ayudar el día de hoy?";

// Selección automática y fija en el cliente: NO hay selector de voz ni API de pago.
// La API de síntesis del navegador no expone el género real de cada voz. Priorizamos
// motores naturales y nombres femeninos conocidos en iOS, macOS y Windows.
function scoreSpanishVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLocaleLowerCase("es-MX");
  const lang = voice.lang.toLowerCase().replace("_", "-");
  if (!/^es(?:-|$)/.test(lang)) return -10000;
  let score = lang === "es-mx" ? 70 : lang === "es-us" ? 48 : lang === "es-es" ? 34 : 25;
  if (/natural|neural|enhanced|premium|mejorada|alta calidad/.test(name)) score += 110;
  if (/paulina|m[oó]nica|luciana|dalia|ximena|marisol|luc[ií]a|sof[ií]a|helena|paloma|sabina|valentina|carmen|elena|sara/.test(name)) score += 80;
  if (/female|mujer|femenina/.test(name)) score += 30;
  if (/compact|comprimida|basic|male|masculin|jorge|diego|carlos|pablo|juan|enrique/.test(name)) score -= 100;
  if (voice.localService) score += 8;
  return score;
}

function bestSpanishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices
    .filter(voice => /^es(?:[-_]|$)/i.test(voice.lang))
    .sort((a, b) => scoreSpanishVoice(b) - scoreSpanishVoice(a) ||
      a.name.localeCompare(b.name, "es"))[0];
}

type SpeechRecognitionResultLike = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
type SpeechRecognitionRuntime = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: null | ((ev: { results: ArrayLike<SpeechRecognitionResultLike> }) => void);
  onerror: null | (() => void);
  onend: null | (() => void);
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionRuntime;

export function HelpScarlett() {
  const [open, setOpen] = useState(false);
  const [exchangeFlow, setExchangeFlow] = useState(false);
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
  const recognition = useRef<SpeechRecognitionRuntime | null>(null);
  const [micSupported, setMicSupported] = useState(false);
  const bestVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const [dockBottom, setDockBottom] = useState(112);
  const drag = useRef<{ pointerId:number; startY:number; startBottom:number; moved:boolean } | null>(null);
  const ignoreClickAfterDrag = useRef(false);
  const latestDockPosition = useRef(112);


  useEffect(() => {
    // Leer la posición externa tras el montaje, sin actualizar estado
    // sincrónicamente dentro del efecto de React.
    let frame: number | undefined;
    try {
      const saved = Number(window.localStorage.getItem("scarlett-help-dock-bottom"));
      if (Number.isFinite(saved) && saved > 0) {
        const restored = Math.max(76, Math.min(saved, Math.max(76, window.innerHeight - 88)));
        latestDockPosition.current = restored;
        frame = window.requestAnimationFrame(() => setDockBottom(restored));
      }
    } catch {
      // Safari en modo privado puede bloquear localStorage.
    }
    return () => { if (frame !== undefined) window.cancelAnimationFrame(frame); };
  }, []);

  useEffect(() => {
    // Safari, Chrome y Android pueden entregar las voces de forma tardía.
    // Mantener la preferida en una referencia evita controles y renders extra.
    if (!("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const refresh = () => {
      bestVoiceRef.current = bestSpanishVoice(synthesis.getVoices()) ?? null;
    };
    refresh();
    synthesis.addEventListener("voiceschanged", refresh);
    const retry = window.setTimeout(refresh, 850);
    return () => {
      window.clearTimeout(retry);
      synthesis.removeEventListener("voiceschanged", refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    fetch("/api/ayuda-scarlett", { cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then((c: Config | null) => {
        if (!c) return;
        setConfig(c);
        // Restaurar un máximo de 6 preguntas recientes de la misma cuenta.
        // No se envían tokens a OpenAI para cargar el historial.
        if (c.recent?.length) {
          setMessages(old => {
            if (old.length !== 1) return old;
            const remembered = c.recent!.flatMap(item => [
              { id:++latestId.current,role:"user" as const,text:item.question },
              { id:++latestId.current,role:"assistant" as const,text:item.answer,mode:item.mode },
            ]);
            return [old[0],...remembered];
          });
        }
      })
      .catch(() => undefined);
    const w = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const capabilitiesFrame = window.requestAnimationFrame(() => {
      setMicSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    });
    return () => {
      window.cancelAnimationFrame(capabilitiesFrame);
      recognition.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  function say(text: string) {
    if (!("speechSynthesis" in window) || !config.voice_enabled) return;
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const readableText = text
      .replace(/✨|🤖|✅|⚠️/g, "")
      .replace(/\*\*|__/g, "")
      .replace(/^#+\s*/gm, "")
      .replace(/(^|\s)[•*-]\s/g, "$1")
      .replace(/\bPOS\b/gi, "punto de venta")
      .replace(/\bPDF\b/gi, "pe de efe")
      .replace(/\bQR\b/gi, "código cu erre")
      .replace(/\$(\d[\d,.]*)/g, "$1 pesos")
      .replace(/https?:\/\/\S+/g, "un enlace")
      .replace(/\s*\n+\s*/g, ". ")
      .replace(/\s{2,}/g, " ")
      .slice(0, 1300);
    const utterance = new SpeechSynthesisUtterance(readableText);
    const spanishVoice = bestSpanishVoice(synthesis.getVoices()) ?? bestVoiceRef.current ?? undefined;
    utterance.lang = spanishVoice?.lang ?? "es-MX";
    utterance.voice = spanishVoice ?? null;
    utterance.rate = 0.94;
    utterance.pitch = 1.03;
    utterance.volume = 1;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    // Se ejecuta dentro del toque para que Safari permita reproducción.
    synthesis.speak(utterance);
  }

  function stopNaturalAudio() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function handleDockPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    drag.current = {
      pointerId: event.pointerId, startY: event.clientY,
      startBottom: dockBottom, moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleDockPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    if (Math.abs(event.clientY - state.startY) > 7) state.moved = true;
    if (!state.moved) return;
    // Anclado al lateral derecho: se arrastra solo hacia arriba o abajo.
    const availableHeight = window.visualViewport?.height ?? window.innerHeight;
    const next = Math.max(76, Math.min(availableHeight - 76,
      state.startBottom + state.startY - event.clientY));
    latestDockPosition.current = Math.round(next);
    setDockBottom(Math.round(next));
  }

  function handleDockPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    if (state.moved) {
      ignoreClickAfterDrag.current = true;
      // El click sintético posterior a soltar debe ignorarse, pero no
      // el siguiente toque legítimo de la clienta.
      window.setTimeout(() => { ignoreClickAfterDrag.current = false; }, 350);
      try {
        window.localStorage.setItem("scarlett-help-dock-bottom", String(latestDockPosition.current));
      } catch { /* Sin almacenamiento persistente, continúa funcionando. */ }
    }
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleDockClick() {
    // Ignorar solo el click sintético de un arrastre.
    if (ignoreClickAfterDrag.current) {
      ignoreClickAfterDrag.current = false;
      return;
    }
    if (open) {
      recognition.current?.stop();
      stopNaturalAudio();
      setOpen(false);
      return;
    }
    setTab("chat");
    setOpen(true);
    say(greeting);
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
      setError("El dictado no está disponible en este navegador. Puedes escribir tu pregunta.");
      return;
    }
    try {
      // Evitar que el micrófono transcriba la voz del propio asistente.
      stopNaturalAudio();
      const originalDraft = draft.trim();
      const instance = new Constructor();
      instance.lang = "es-MX";
      instance.continuous = false;
      instance.interimResults = true;
      instance.onresult = event => {
        const allParts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const text = event.results[i]?.[0]?.transcript?.trim();
          if (text) allParts.push(text);
        }
        const heard = allParts.join(" ").trim();
        // Reemplazar la transcripción parcial mientras habla; no duplicarla.
        setDraft([originalDraft, heard].filter(Boolean).join(" ").slice(0, 1800));
      };
      instance.onerror = () => {
        setListening(false);
        setError("No se pudo usar el micrófono. Revisa el permiso de Safari o del navegador.");
      };
      instance.onend = () => {
        setListening(false);
        recognition.current = null;
      };
      recognition.current = instance;
      instance.start();
      setListening(true);
      setError("");
    } catch {
      setListening(false);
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
      const result = await r.json() as { reply?: string; notice?: string; error?: string; mode?: "guide" | "ai" | "memory"; action?: "prepare_layaway_exchange" };
      if (!r.ok || !result.reply) throw new Error(result.error || "No se pudo obtener respuesta.");
      setMessages(old => [...old,{
        id:++latestId.current,role:"assistant",text:result.reply!,
        mode:result.mode,
        action:result.action === "prepare_layaway_exchange" ? result.action : undefined,
      }]);
      if (result.notice) setError(result.notice);
      if (autoRead) say(result.reply);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error de conexión.");
    } finally { setSending(false); }
  }

  async function clearHistory() {
    if (!window.confirm("¿Borrar las preguntas guardadas de Ayuda Scarlett? No se borrarán reportes ni datos de ventas.")) return;
    setError("");
    try {
      const response = await fetch("/api/ayuda-scarlett", { method: "DELETE" });
      if (!response.ok) throw new Error("No se pudo borrar el historial de esta cuenta.");
      setMessages([{ id: 0, role: "assistant", text: greeting, mode: "guide" }]);
      latestId.current = 0;
      setError("Se eliminó el historial de esta cuenta.");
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
      <button type="button"
        onClick={handleDockClick}
        onPointerDown={handleDockPointerDown}
        onPointerMove={handleDockPointerMove}
        onPointerUp={handleDockPointerUp}
        onPointerCancel={handleDockPointerUp}
        style={{ bottom: dockBottom + "px", touchAction: "none" }}
        aria-label={open ? "Cerrar Ayuda Scarlett" : "Abrir Ayuda Scarlett; arrastra la pestaña para moverla"}
        aria-expanded={open}
        title={open ? "Cerrar asistente" : "Ayuda Scarlett · Toca para hablar o arrastra para mover"}
        className="group fixed right-0 z-[80] flex h-[66px] w-[49px] select-none flex-col items-center justify-center gap-0.5 rounded-l-[17px] border border-r-0 border-white/70 bg-gradient-to-br from-[#BFA67F] to-[#8C7049] text-white shadow-[0_10px_26px_rgba(105,77,45,0.25)] transition-[box-shadow,background-color] hover:shadow-lg active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B69A67]">
        {open ? <X className="relative h-5 w-5" /> : (
          <span className="relative">
            <BotMessageSquare className="h-6 w-6 motion-safe:group-hover:-rotate-6 motion-safe:transition-transform" />
            <Sparkles className="absolute -right-2 -top-2 h-3 w-3 motion-safe:animate-pulse" />
          </span>
        )}
        <span className="text-[9px] font-semibold tracking-wide">{open ? "Cerrar" : "Ayuda"}</span>
        <span aria-hidden="true" className="absolute left-[2px] top-1/2 -translate-y-1/2 text-[10px] text-white/60">⋮</span>
      </button>
      {open && (
        <section role="dialog" aria-modal="true" aria-label="Ayuda Scarlett"
          className="fixed bottom-[max(8px,env(safe-area-inset-bottom))] right-2 z-[79] flex h-[min(84dvh,650px)] max-h-[calc(100dvh-16px-env(safe-area-inset-bottom))] w-[calc(100vw-16px)] max-w-[420px] flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#FFFEFC] shadow-[0_20px_60px_rgba(39,28,18,0.24)] sm:bottom-24 sm:right-6">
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
                <div className="flex items-center justify-between gap-2 text-[10px] text-[#82786E]">
                  <span>Memoria privada: sin costo al reutilizar respuestas</span>
                  {messages.length > 1 && (
                    <button type="button" onClick={() => { void clearHistory(); }}
                      className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[#8C7049] hover:bg-[#F0EBE3]"
                      title="Borrar historial guardado">
                      <Trash2 className="h-3 w-3" /> Limpiar
                    </button>
                  )}
                </div>
                {messages.map(m => (
                  <div key={m.id} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
                    <div className={"max-w-[91%] rounded-2xl px-3 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap " +
                      (m.role === "user" ? "rounded-br-sm bg-[#B69A67] text-white" :
                        "rounded-bl-sm border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725]")}>
                      {m.text}
                      {m.role === "assistant" && m.action === "prepare_layaway_exchange" && (
                        <button type="button" onClick={() => setExchangeFlow(true)}
                          className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#B69A67] px-3 text-xs font-semibold text-white hover:bg-[#A88A5A]">
                          Elegir apartado y revisar cambio
                        </button>
                      )}
                      {m.role === "assistant" && m.mode === "memory" && (
                        <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-[#8C7049]">
                          <CheckCircle2 className="h-3 w-3" /> Respuesta recordada · sin consumo de IA
                        </div>
                      )}
                      {m.role === "assistant" && m.id !== 0 && config.voice_enabled && typeof window !== "undefined" && "speechSynthesis" in window && (
                        <button type="button" onClick={() => say(m.text)} title="Escuchar con la voz gratuita elegida"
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
                    placeholder={listening ? "Escuchando… el texto aparece mientras hablas" : "¿En qué puedo ayudarte?"}
                    aria-label="Tu pregunta"
                    className="min-w-0 flex-1 resize-none rounded-xl border border-[#E8DFD3] bg-[#F8F6F2] p-2.5 text-[13px] text-[#292725] outline-none focus:border-[#B69A67]" />
                  {config.voice_enabled && micSupported && (
                    <button type="button" onClick={toggleListening}
                      aria-label={listening ? "Detener dictado" : "Empezar dictado, texto en tiempo real"}
                      aria-pressed={listening}
                      title={listening ? "Detener dictado" : "Habla: las palabras aparecerán mientras hablas"}
                      className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8DFD3] " +
                        (listening ? "bg-[#C67B5C]/20 text-[#C67B5C] motion-safe:animate-pulse" : "bg-white text-[#8C7049]")}>
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                  )}
                  <button type="submit" disabled={sending || !draft.trim()}
                    aria-label="Enviar pregunta"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B69A67] text-white disabled:opacity-40">
                    <Send className="h-4 w-4" />
                  </button>
                </form>
                {listening && (
                  <p role="status" aria-live="polite" className="mt-2 flex items-center gap-2 text-[11px] text-[#A34E3B]">
                    <span className="h-2 w-2 rounded-full bg-[#C67B5C] motion-safe:animate-pulse" />
                    Escuchando y escribiendo. Pulsa el micrófono para detener.
                  </p>
                )}
                {config.voice_enabled && typeof window !== "undefined" && "speechSynthesis" in window && (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#82786E]">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={autoRead} onChange={e=>setAutoRead(e.target.checked)}
                        className="accent-[#B69A67]" />
                      Leer respuestas en voz alta
                    </label>
                    {speaking && <button type="button" onClick={stopNaturalAudio}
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
              {!config.reports_enabled && <p className="text-xs text-[#82786E]">Los reportes están desactivados temporalmente.</p>}
              <p className="text-center text-[11px] text-[#82786E]">
                <CircleHelp className="mr-1 inline h-3.5 w-3.5" />
                Los reportes se guardan para revisión por el equipo de soporte.
              </p>
            </div>
          )}
        </section>
      )}
      {exchangeFlow && (
        <AssistantLayawayExchange
          onClose={() => setExchangeFlow(false)}
          onCompleted={() => {
            setExchangeFlow(false);
            setMessages(old => [...old,{
              id:++latestId.current,role:"assistant",
              text:"Cambio de prenda confirmado. El inventario y el saldo se actualizaron; el anticipo y los abonos se conservaron. Puedes revisar el folio en Apartados.",
              mode:"guide",
            }]);
          }}
        />
      )}
    </>
  );
}
