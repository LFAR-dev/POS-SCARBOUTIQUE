"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, Download, FileText,
  Image as ImageIcon, Loader2, RefreshCw, Share2, X,
} from "lucide-react";
import html2canvas from "html2canvas";
import { getCustomerCreditStatement } from "./actions";
import type { CreditStatementData } from "./credit-statement-types";
import {
  buildStatementPages,
  CreditStatementPage,
  STATEMENT_PAGE_WIDTH,
} from "./credit-statement-hd-pages";

type Props = {
  customerId: string;
  creditId?: string;
  className?: string;
  label?: string;
};

type GeneratedPage = {
  number: number;
  blob: Blob;
  url: string;
  width: number;
  height: number;
};

function isAppleMobile() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function pngFileName(data: CreditStatementData, index: number, count: number) {
  const folio = (data.folios[0] || "cuenta").replace(/[^a-zA-Z0-9_-]/g, "-");
  return "Scarlett-Estado-Credito-" + folio + "-P" +
    String(index + 1).padStart(2, "0") + "-de-" + String(count).padStart(2, "0") + ".png";
}

function pdfFileName(data: CreditStatementData) {
  const folio = (data.folios[0] || "cuenta").replace(/[^a-zA-Z0-9_-]/g, "-");
  return "Scarlett-Estado-Credito-" + folio + "-Completo.pdf";
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function readAsDataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer una de las páginas del PDF."));
    reader.readAsDataURL(blob);
  });
}

function checkBanner(canvas: HTMLCanvasElement, scale: number) {
  // Si Safari supera su límite de canvas, puede devolver una imagen en blanco
  // en lugar de arrojar una excepción. La franja dorada del encabezado permite
  // detectar esa situación y repetir a una escala segura.
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return false;
  const pixel = context.getImageData(
    Math.min(canvas.width - 1, Math.max(1, Math.round(canvas.width / 2))),
    Math.min(canvas.height - 1, Math.max(1, Math.round(4 * scale))),
    1, 1
  ).data;
  return pixel[0] > 120 && pixel[0] < 230 &&
    pixel[1] > 90 && pixel[1] < 210 &&
    pixel[2] > 45 && pixel[2] < 190 &&
    pixel[3] > 200;
}

async function capturePage(element: HTMLElement): Promise<{
  blob: Blob; width: number; height: number;
}> {
  const w = element.offsetWidth;
  const h = element.offsetHeight;
  if (w <= 0 || h <= 0) throw new Error("El comprobante no tiene dimensiones válidas.");

  // Safari en iPhone impone límites de superficie menores que Safari en Mac.
  // Cada página tiene dimensiones limitadas. No reducir la escala de TODO el
  // estado de cuenta: capturar cada página a resolución independiente.
  const maxPixels = isAppleMobile() ? 4_600_000 : 10_000_000;
  const idealScale = isAppleMobile() ? 3.0 : 4.0;
  const baseScale = Math.min(idealScale, Math.sqrt(maxPixels / (w * h)), 4096 / Math.max(w, h));

  // Escalas alternativas para iPhone con límites de canvas más restrictivos.
  const scales = [baseScale, baseScale * 0.78, baseScale * 0.62];
  for (let attempt = 0; attempt < scales.length; attempt++) {
    const scale = Math.max(1, scales[attempt]);
    let canvas: HTMLCanvasElement | undefined;
    try {
      canvas = await html2canvas(element, {
        scale,
        backgroundColor: "#ffffff",
        useCORS: true,
        allowTaint: false,
        imageTimeout: 12000,
        logging: false,
        scrollX: 0,
        scrollY: 0,
        // El diseño de exportación está fuera del área visible. En la copia
        // creada por html2canvas se coloca dentro del viewport para que Safari
        // no lo recorte ni pinte un canvas vacío por estar fuera de pantalla.
        onclone: (clonedDocument) => {
          const stage = clonedDocument.getElementById("scarlett-credit-export-stage");
          if (stage) {
            stage.style.position = "absolute";
            stage.style.left = "0px";
            stage.style.top = "0px";
          }
        },
      });
      if (!checkBanner(canvas, scale)) throw new Error("El navegador generó una imagen vacía.");
      const blob = await new Promise<Blob | null>((resolve) => canvas!.toBlob(resolve, "image/png"));
      if (!blob || !blob.size) throw new Error("No se pudo generar el PNG.");
      return { blob, width: canvas.width, height: canvas.height };
    } catch (error) {
      if (attempt === scales.length - 1) {
        throw new Error("No se pudo exportar una página con este navegador. " +
          (error instanceof Error ? error.message : "Intenta de nuevo."));
      }
    } finally {
      if (canvas) {
        // Liberar memoria de gráficos, especialmente relevante en Safari iOS.
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }
  throw new Error("No se pudo generar el comprobante.");
}

async function waitForImages(container: HTMLElement) {
  await document.fonts.ready;
  const images = Array.from(container.querySelectorAll("img"));
  await Promise.all(images.map(async (img) => {
    if (!img.complete) {
      await Promise.race([
        new Promise<void>((resolve, reject) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => reject(new Error("No se pudo cargar el logotipo de Scarlett Boutique.")), { once: true });
        }),
        new Promise<never>((_, reject) => window.setTimeout(
          () => reject(new Error("El logotipo tardó demasiado en cargar.")), 12000
        )),
      ]);
    }
    if (!img.naturalWidth) {
      throw new Error("El logotipo no pudo cargarse. Revisa que la imagen de Configuración sea accesible.");
    }
    if ("decode" in img) {
      await img.decode().catch(() => undefined);
    }
  }));
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
}

export function CreditStatementShareButton({
  customerId,
  creditId,
  className,
  label = "Compartir estado de cuenta",
}: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 px-3 py-2 text-xs font-semibold text-[#8C7049] transition-colors hover:bg-[#B69A67]/20"}
      >
        <ImageIcon className="h-4 w-4 shrink-0" />
        {label}
      </button>
      {open && (
        <CreditStatementImageModal customerId={customerId} creditId={creditId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

export function CreditStatementImageModal({ customerId, creditId, onClose }: {
  customerId: string; creditId?: string; onClose: () => void;
}) {
  const [data, setData] = useState<CreditStatementData | null>(null);
  const pages = useMemo(() => data ? buildStatementPages(data) : [], [data]);
  const refs = useRef(new Map<number, HTMLDivElement>());
  const [images, setImages] = useState<GeneratedPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getCustomerCreditStatement(customerId, creditId)
      .then((result) => {
        if (cancelled) return;
        if (!result.data || result.error) {
          setData(null);
          setError(result.error || "No se pudo cargar el estado de cuenta.");
          return;
        }
        setError("");
        setCurrent(0);
        setData(result.data);
      })
      .catch(() => { if (!cancelled) setError("No se pudo consultar el estado de cuenta."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [customerId, creditId, revision]);

  useEffect(() => {
    if (!data || !pages.length) return;
    let cancelled = false;
    const objectUrls: string[] = [];
    setGenerating(true);
    setImages([]);
    setProgress(0);
    setNotice("");

    async function generate() {
      // Las páginas HTML se montan con ancho fijo, independientemente de si el
      // usuario tiene un iPhone estrecho, iPad, Mac o equipo Windows/Android.
      const root = refs.current.get(0);
      if (!root) throw new Error("No se pudo preparar el documento.");
      await waitForImages(root.parentElement || root);
      const result: GeneratedPage[] = [];
      for (let i = 0; i < pages.length; i++) {
        if (cancelled) break;
        const node = refs.current.get(i);
        if (!node) throw new Error("Falta una página del estado de cuenta.");
        const png = await capturePage(node);
        if (cancelled) break;
        const url = URL.createObjectURL(png.blob);
        objectUrls.push(url);
        result.push({ number: i + 1, blob: png.blob, url, width: png.width, height: png.height });
        setProgress(i + 1);
      }
      if (!cancelled && result.length === pages.length) setImages(result);
    }

    void generate()
      .catch((cause) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "No se pudo generar el estado de cuenta.");
        }
      })
      .finally(() => { if (!cancelled) setGenerating(false); });
    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [data, pages]);

  function refresh() {
    setLoading(true);
    setData(null);
    setImages([]);
    setNotice("");
    setError("");
    setRevision((n) => n + 1);
  }

  function downloadPage(index: number) {
    if (!data || !images[index]) return;
    downloadBlob(images[index].blob, pngFileName(data, index, images.length));
  }

  function shareFiles(indices: number[]) {
    if (!data || indices.some((i) => !images[i])) return;
    setNotice("");
    setError("");
    const files = indices.map((i) =>
      new File([images[i].blob], pngFileName(data, i, images.length), { type: "image/png" })
    );

    // La llamada a navigator.share ocurre de manera síncrona dentro del clic.
    // No se espera a generar PNGs después del gesto: es crucial en Safari iOS.
    if (typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files })) {
      void navigator.share({
        files,
        title: "Estado de cuenta de crédito · Scarlett Boutique",
        text: "Estado de cuenta actualizado de " + data.settings.business_name +
          " · " + files.length + (files.length === 1 ? " página" : " páginas"),
      }).catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError("No fue posible compartir los archivos juntos. Prueba compartir una página o descargar el PDF.");
      });
    } else if (indices.length === 1) {
      downloadPage(indices[0]);
      setNotice("La imagen se descargó. En WhatsApp adjúntala como documento para conservar la resolución.");
    } else {
      setNotice("Este navegador no permite compartir todas las imágenes juntas. " +
        "Puedes compartirlas individualmente o descargar un PDF completo para enviarlo como documento.");
    }
  }

  async function downloadPdf() {
    if (!data || images.length !== pages.length || pdfBusy) return;
    setPdfBusy(true);
    setError("");
    try {
      const { jsPDF } = await import("jspdf");
      const first = images[0];
      const firstHeight = STATEMENT_PAGE_WIDTH * first.height / first.width;
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: [STATEMENT_PAGE_WIDTH, firstHeight],
        compress: true,
      });
      for (let i = 0; i < images.length; i++) {
        const png = images[i];
        const height = STATEMENT_PAGE_WIDTH * png.height / png.width;
        if (i > 0) doc.addPage([STATEMENT_PAGE_WIDTH, height], "portrait");
        const source = await readAsDataURL(png.blob);
        doc.addImage(source, "PNG", 0, 0, STATEMENT_PAGE_WIDTH, height, undefined, "FAST");
      }
      downloadBlob(doc.output("blob"), pdfFileName(data));
      setNotice("PDF completo descargado. En WhatsApp envíalo como documento para evitar la compresión de fotos.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear el PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  const ready = !loading && !generating && !!data && images.length === pages.length && images.length > 0;
  const displayed = images[current];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#292725]/60 p-2 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}>
      <div className="flex max-h-[96dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F8F6F2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8DFD3] px-4 py-3 sm:px-6">
          <div>
            <h2 className="font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">Estado de cuenta de crédito</h2>
            <p className="text-xs text-[#82786E]">Imágenes HD individuales · iPhone, Mac y otros dispositivos</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" onClick={refresh} disabled={loading || generating || pdfBusy} title="Actualizar saldo" aria-label="Actualizar saldo" className="rounded-lg p-2 hover:bg-[#E8DFD3] disabled:opacity-40">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 hover:bg-[#E8DFD3]"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          {loading && <div className="py-12 text-center text-sm text-[#82786E]"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Consultando movimientos actualizados…</div>}
          {generating && (
            <div role="status" className="py-12 text-center text-sm text-[#82786E]">
              <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
              Generando imágenes HD · {progress} de {pages.length}
            </div>
          )}
          {ready && displayed && (
            <>
              <div className="mx-auto w-full max-w-[470px] overflow-hidden rounded-lg border border-[#E8DFD3] bg-white shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={displayed.url} alt={"Estado de cuenta, página " + (current + 1)}
                  className="block h-auto w-full" />
              </div>
              <div className="mx-auto mt-3 flex max-w-[470px] items-center justify-between gap-3">
                <button type="button" aria-label="Página anterior" disabled={current === 0} onClick={() => setCurrent((n) => Math.max(0, n - 1))}
                  className="rounded-lg border border-[#E8DFD3] bg-white p-2 text-[#292725] disabled:opacity-35">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="text-center">
                  <p className="text-xs font-semibold text-[#292725]">Página {current + 1} de {images.length}</p>
                  <p className="text-[11px] text-[#82786E]">{displayed.width} × {displayed.height} píxeles · PNG</p>
                </div>
                <button type="button" aria-label="Página siguiente" disabled={current === images.length - 1} onClick={() => setCurrent((n) => Math.min(images.length - 1, n + 1))}
                  className="rounded-lg border border-[#E8DFD3] bg-white p-2 text-[#292725] disabled:opacity-35">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-center text-[11px] text-[#786D62]">
                <Check className="mr-1 inline h-3 w-3 text-[#7D8F6B]" />
                Cada página se exporta por separado para conservar su nitidez.
              </p>
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-[#E8DFD3] bg-[#F8F6F2] p-3 sm:px-5 sm:py-4">
          {error && <p role="alert" className="mb-2 rounded-lg bg-[#C67B5C]/10 p-2.5 text-xs text-[#A34E3B]">{error}</p>}
          {notice && <p role="status" className="mb-2 rounded-lg bg-[#B69A67]/10 p-2.5 text-xs text-[#756143]">{notice}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!ready} onClick={() => downloadPage(current)}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#D9CCB8] bg-white px-2 text-xs font-semibold text-[#292725] disabled:opacity-40">
              <Download className="h-4 w-4" /> Guardar esta imagen
            </button>
            <button type="button" disabled={!ready} onClick={() => shareFiles([current])}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#D9CCB8] bg-white px-2 text-xs font-semibold text-[#292725] disabled:opacity-40">
              <Share2 className="h-4 w-4" /> Compartir esta imagen
            </button>
            <button type="button" disabled={!ready} onClick={() => shareFiles(images.map((_, i) => i))}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#B69A67] px-2 text-xs font-semibold text-white disabled:opacity-40">
              <Share2 className="h-4 w-4" /> Compartir todas ({images.length})
            </button>
            <button type="button" disabled={!ready || pdfBusy} onClick={() => { void downloadPdf(); }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#292725] px-2 text-xs font-semibold text-white disabled:opacity-40">
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              PDF completo HD
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] leading-relaxed text-[#82786E]">
            En iPhone, selecciona WhatsApp en el menú de compartir. Para evitar que WhatsApp comprima las fotos,
            envía el PDF como documento o adjunta los PNG desde Archivos como documentos.
          </p>
        </div>
      </div>

      {/* Render para exportación: dimensiones fijas, no depende del ancho del
          teléfono. Las páginas están detrás del modal y se capturan una a una. */}
      {data && (
        <div id="scarlett-credit-export-stage" aria-hidden="true" style={{
          position: "fixed", top: 0, left: "-10000px",
          width: STATEMENT_PAGE_WIDTH, pointerEvents: "none",
        }}>
          {pages.map((page, index) => (
            <div key={index} ref={(el) => {
              if (el) refs.current.set(index, el);
              else refs.current.delete(index);
            }}>
              <CreditStatementPage
                data={data} page={page} pageIndex={index} totalPages={pages.length}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
