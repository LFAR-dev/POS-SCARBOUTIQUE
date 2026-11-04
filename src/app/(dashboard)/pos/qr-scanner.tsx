"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X, Loader2 } from "lucide-react";

type Props = {
  onScan: (code: string) => void;
  onClose: () => void;
};

export function QrScanner({ onScan, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const [supported, setSupported] = useState(true);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!("BarcodeDetector" in window)) {
      setSupported(false);
      setStarting(false);
      return;
    }

    startCamera();

    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStarting(false);
        detectLoop();
      }
    } catch (err: any) {
      setError(
        "No se pudo acceder a la cámara. Verifica los permisos del navegador."
      );
      setStarting(false);
    }
  }

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function detectLoop() {
    if (!videoRef.current) return;

    try {
      // @ts-expect-error BarcodeDetector no está en los tipos estándar
      const detector = new window.BarcodeDetector({
        formats: ["qr_code", "code_128", "ean_13"],
      });

      const scan = async () => {
        if (!videoRef.current) return;
        if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              onScan(codes[0].rawValue);
              stopCamera();
              return;
            }
          } catch {
            // ignorar errores de frame
          }
        }
        rafRef.current = requestAnimationFrame(scan);
      };
      scan();
    } catch {
      setError("El escáner no pudo iniciarse");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-black rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 absolute top-0 left-0 right-0 z-10">
          <div className="flex items-center gap-2 text-white text-sm font-medium">
            <Camera className="w-4 h-4" />
            Escanear código
          </div>
          <button
            onClick={() => { stopCamera(); onClose(); }}
            className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {starting && (
          <div className="aspect-square flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
        )}

        {!supported && (
          <div className="aspect-square flex items-center justify-center p-6 text-center">
            <p className="text-white text-sm">
              Tu navegador no soporta el escáner QR. Usa la búsqueda manual.
            </p>
          </div>
        )}

        {error && (
          <div className="aspect-square flex items-center justify-center p-6 text-center">
            <p className="text-white text-sm">{error}</p>
          </div>
        )}

        <video
          ref={videoRef}
          className={`w-full aspect-square object-cover ${starting ? "hidden" : ""}`}
          playsInline
          muted
        />

        {!starting && !error && supported && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-48 h-48 border-2 border-[#B69A67] rounded-2xl" />
          </div>
        )}
      </div>
    </div>
  );
}
