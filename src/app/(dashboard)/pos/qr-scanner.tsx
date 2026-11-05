"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Camera, X, Loader2, Search } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { playScanSound, unlockAudio } from "@/lib/sounds";

type Props = {
  onScan: (code: string) => void;
  onClose: () => void;
  onManualSearch?: () => void;
};

export function QrScanner({ onScan, onClose, onManualSearch }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);
  const detectedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const [supported, setSupported] = useState(true);
  const containerId = "qr-scanner-universal";

  const safeStop = useCallback(async () => {
    if (!scannerRef.current) return;
    try {
      if (scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
      scannerRef.current.clear();
    } catch {}
    scannerRef.current = null;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    unlockAudio();

    // Detectar soporte de cámara en cualquier navegador
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setSupported(false);
      setStarting(false);
      setError(
        "Tu navegador no soporta acceso a la cámara. Usa la búsqueda manual."
      );
      return;
    }

    async function start() {
      if (startingRef.current) return;
      startingRef.current = true;

      // Delay para que el DOM esté listo en cualquier navegador
      await new Promise((r) => setTimeout(r, 250));

      if (!mountedRef.current) return;

      try {
        const scanner = new Html5Qrcode(containerId, { verbose: false });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: (w, h) => {
              const minSide = Math.min(w, h);
              const size = Math.max(50, Math.min(minSide * 0.7, 280));
              return { width: size, height: size };
            },
            aspectRatio: 1.0,
            disableFlip: false,
          },
          (decodedText) => {
            if (detectedRef.current) return;
            detectedRef.current = true;
            playScanSound();
            safeStop().finally(() => {
              if (mountedRef.current) onScan(decodedText);
            });
          },
          () => {}
        );

        if (mountedRef.current) setStarting(false);
      } catch (err: any) {
        console.error("QR start error:", err);
        if (mountedRef.current) {
          setError(
            "No se pudo acceder a la cámara. Verifica los permisos o usa la búsqueda manual."
          );
          setStarting(false);
        }
        await safeStop();
      } finally {
        startingRef.current = false;
      }
    }

    start();

    return () => {
      mountedRef.current = false;
      safeStop();
    };
  }, [onScan, safeStop]);

  const handleClose = useCallback(async () => {
    mountedRef.current = false;
    await safeStop();
    onClose();
  }, [onClose, safeStop]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/95 backdrop-blur-sm flex items-center justify-center p-4"
      style={{ touchAction: "manipulation" }}
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md bg-black rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/80 to-transparent">
          <div className="flex items-center gap-2 text-white text-sm font-medium">
            <Camera className="w-4 h-4" />
            Escanear código
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!supported || error ? (
          <div className="aspect-square flex flex-col items-center justify-center p-6 text-center gap-3">
            <p className="text-white text-sm">{error || "Cámara no disponible"}</p>
            {onManualSearch && (
              <button
                onClick={() => {
                  handleClose();
                  onManualSearch();
                }}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] text-white text-sm font-medium"
              >
                <Search className="w-4 h-4" />
                Buscar manualmente
              </button>
            )}
          </div>
        ) : (
          <>
            {starting && (
              <div className="aspect-square flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 text-[#B69A67] animate-spin" />
                <p className="text-white/70 text-xs">Iniciando cámara...</p>
              </div>
            )}

            <div
              ref={containerRef}
              id={containerId}
              className="w-full aspect-square"
              style={{ touchAction: "none", opacity: starting ? 0 : 1, transition: "opacity 0.3s", position: "relative", minHeight: "300px" }}
            />

            {!starting && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-[65%] aspect-square border-2 border-[#B69A67] rounded-2xl relative">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-[#B69A67] rounded-tl-xl" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-[#B69A67] rounded-tr-xl" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-[#B69A67] rounded-bl-xl" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-[#B69A67] rounded-br-xl" />
                </div>
              </div>
            )}

            {!starting && (
              <p className="absolute bottom-4 left-0 right-0 text-center text-white/70 text-xs">
                Apunta al código QR de la prenda
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
