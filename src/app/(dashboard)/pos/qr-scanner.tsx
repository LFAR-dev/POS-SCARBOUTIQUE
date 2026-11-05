"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X, Loader2 } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

type Props = {
  onScan: (code: string) => void;
  onClose: () => void;
};

export function QrScanner({ onScan, onClose }: Props) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const containerId = "qr-scanner-container";

  useEffect(() => {
    let isMounted = true;

    async function start() {
      try {
        const scanner = new Html5Qrcode(containerId, {
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            // Éxito: detener y enviar el código
            scanner.stop().then(() => {
              scanner.clear();
            }).catch(() => {});
            onScan(decodedText);
          },
          () => {
            // Errores de frame (ignorar)
          }
        );

        if (isMounted) setStarting(false);
      } catch (err: any) {
        if (isMounted) {
          setError(
            "No se pudo acceder a la cámara. Verifica los permisos en Ajustes > Safari > Cámara."
          );
          setStarting(false);
        }
      }
    }

    start();

    return () => {
      isMounted = false;
      if (scannerRef.current) {
        scannerRef.current.stop().then(() => {
          scannerRef.current?.clear();
        }).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleClose() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {}
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/90 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md bg-black rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/80 to-transparent">
          <div className="flex items-center gap-2 text-white text-sm font-medium">
            <Camera className="w-4 h-4" />
            Escanear código
          </div>
          <button
            onClick={handleClose}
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

        {error && (
          <div className="aspect-square flex items-center justify-center p-6 text-center">
            <p className="text-white text-sm">{error}</p>
          </div>
        )}

        <div
          id={containerId}
          className={`w-full aspect-square ${starting || error ? "hidden" : ""}`}
        />

        {!starting && !error && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-56 h-56 border-2 border-[#B69A67] rounded-2xl relative">
              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-[#B69A67] rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-[#B69A67] rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-[#B69A67] rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-[#B69A67] rounded-br-lg" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
