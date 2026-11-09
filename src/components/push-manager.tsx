"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Smartphone, Check, Loader2 } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushManager() {
  const [status, setStatus] = useState<
    "loading" | "unsupported" | "not-installed" | "default" | "granted" | "denied"
  >("loading");
  const [subscribing, setSubscribing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    // Verificar soporte
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("unsupported");
      return;
    }

    // Detectar si está instalado como PWA (standalone)
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;

    if (!isStandalone) {
      setStatus("not-installed");
      return;
    }

    // Registrar service worker
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(() => {
        // Verificar permiso actual
        if (Notification.permission === "granted") {
          setStatus("granted");
        } else if (Notification.permission === "denied") {
          setStatus("denied");
        } else {
          setStatus("default");
        }
      })
      .catch(() => setStatus("unsupported"));
  }, []);

  async function handleSubscribe() {
    setSubscribing(true);
    setMessage(null);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        setMessage("Permiso denegado. Actívalo en Ajustes del iPhone.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        setMessage("Falta la clave VAPID pública.");
        return;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (res.ok) {
        setStatus("granted");
        setMessage("Notificaciones activadas");
      } else {
        setMessage("No se pudo guardar la suscripción.");
      }
    } catch (err: any) {
      setMessage("Error: " + (err?.message ?? "desconocido"));
    } finally {
      setSubscribing(false);
    }
  }

  // No mostrar nada mientras carga
  if (status === "loading") return null;

  // No soportado
  if (status === "unsupported") {
    return (
      <div className="p-3 rounded-lg bg-[#F0EBE3] border border-[#E8DFD3] text-xs text-[#82786E]">
        <BellOff className="w-4 h-4 inline mr-1" />
        Este dispositivo no soporta notificaciones push.
      </div>
    );
  }

  // No instalado (iOS requiere instalación)
  if (status === "not-installed") {
    return (
      <div className="p-4 rounded-xl bg-[#B69A67]/10 border border-[#B69A67]/30">
        <div className="flex items-start gap-2">
          <Smartphone className="w-4 h-4 text-[#B69A67] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-[#292725]">Instala la app en tu iPhone</p>
            <p className="text-xs text-[#82786E] mt-1">
              Para recibir notificaciones, primero añade esta app a tu pantalla de inicio:
            </p>
            <ol className="text-xs text-[#82786E] mt-2 space-y-1 list-decimal list-inside">
              <li>Toca el botón Compartir de Safari</li>
              <li>Selecciona "Añadir a pantalla de inicio"</li>
              <li>Abre la app desde el nuevo icono</li>
              <li>Activa las notificaciones aquí</li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  // Denegado
  if (status === "denied") {
    return (
      <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-xs text-[#C67B5C]">
        <BellOff className="w-4 h-4 inline mr-1" />
        Notificaciones bloqueadas. Actívalas en Ajustes del iPhone.
      </div>
    );
  }

  // Ya activadas
  if (status === "granted") {
    return (
      <div className="p-3 rounded-lg bg-[#7D8F6B]/10 border border-[#7D8F6B]/30 text-xs text-[#7D8F6B] flex items-center gap-2">
        <Check className="w-4 h-4" />
        Notificaciones activadas
      </div>
    );
  }

  // Default: pedir permiso
  return (
    <div>
      <button
        onClick={handleSubscribe}
        disabled={subscribing}
        className="w-full h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
      >
        {subscribing ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Bell className="w-4 h-4" />
        )}
        Activar notificaciones
      </button>
      {message && <p className="text-xs text-[#82786E] mt-2 text-center">{message}</p>}
    </div>
  );
}
