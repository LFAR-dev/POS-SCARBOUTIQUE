"use client";

import type { ReactNode } from "react";
import type {
  CreditStatementData,
  CreditStatementItem,
  CreditStatementPayment,
} from "./credit-statement-types";

/**
 * Cada imagen es una página física independiente. Nunca capturamos una columna
 * infinita ni reducimos el tamaño de letra por la cantidad de productos.
 * Los lotes son deliberadamente pequeños para que Safari/iPhone no excedan
 * el límite de píxeles por canvas.
 */
export type StatementPage = {
  kind: "complete" | "products-first" | "products-next" | "summary" | "payments-next";
  items: CreditStatementItem[];
  payments: CreditStatementPayment[];
};

export const STATEMENT_PAGE_WIDTH = 600;
export const STATEMENT_PAGE_MIN_HEIGHT = 840;

function chunks<T>(input: T[], size: number): T[][] {
  const output: T[][] = [];
  for (let start = 0; start < input.length; start += size) {
    output.push(input.slice(start, start + size));
  }
  return output;
}

export function buildStatementPages(d: CreditStatementData): StatementPage[] {
  // Cuentas pequeñas caben en una hoja; cuentas largas se dividen por unidades
  // completas, evitando cortar una prenda o un abono a la mitad.
  if (d.items.length <= 2 && d.payments.length <= 2) {
    return [{ kind: "complete", items: d.items, payments: d.payments }];
  }
  const result: StatementPage[] = [
    { kind: "products-first", items: d.items.slice(0, 3), payments: [] },
  ];
  for (const items of chunks(d.items.slice(3), 4)) {
    result.push({ kind: "products-next", items, payments: [] });
  }
  result.push({ kind: "summary", items: [], payments: d.payments.slice(0, 5) });
  for (const payments of chunks(d.payments.slice(5), 7)) {
    result.push({ kind: "payments-next", items: [], payments });
  }
  return result;
}

function formatMoney(n: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(n) || 0);
}
function formatDate(value: string) {
  const time = value.length === 10 ? value + "T12:00:00Z" : value;
  return new Date(time).toLocaleDateString("es-MX", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "America/Mexico_City",
  });
}
function formatDateTime(value: string) {
  return new Date(value).toLocaleString("es-MX", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit",
    minute: "2-digit", hour12: true, timeZone: "America/Mexico_City",
  });
}

const methodLabels: Record<string, string> = {
  cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", other: "Otro",
};

function SectionTitle({ children, detail }: { children: ReactNode; detail?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 border-b-2 border-[#D8C7AC] pb-2">
      <h4 className="text-[15px] font-bold uppercase tracking-[0.07em] text-[#292725]">{children}</h4>
      {detail && <span className="shrink-0 text-[12px] text-[#82786E]">{detail}</span>}
    </div>
  );
}

function ProductRows({ items }: { items: CreditStatementItem[] }) {
  if (!items.length) return <p className="py-3 text-[13px] text-[#82786E]">Sin productos registrados.</p>;
  return (
    <div className="space-y-1">
      {items.map((item) => (
        <div key={item.id} className="flex items-start justify-between gap-4 border-b border-[#E8DFD3] py-3">
          <div className="min-w-0 flex-1">
            <p className="break-words text-[15px] font-bold leading-[1.3]">{item.product_name}</p>
            {item.variant_description && <p className="mt-1 break-words text-[12px] text-[#6E6257]">{item.variant_description}</p>}
            <p className="mt-1 text-[12px] text-[#786D62]">Compra: {formatDate(item.created_at)}</p>
            <p className="mt-1 text-[12px] text-[#786D62]">{item.quantity} × {formatMoney(item.unit_price)} c/u</p>
          </div>
          <strong className="shrink-0 pt-0.5 text-right text-[15px] tabular-nums">{formatMoney(item.line_total)}</strong>
        </div>
      ))}
    </div>
  );
}

function PaymentRows({ payments }: { payments: CreditStatementPayment[] }) {
  if (!payments.length) return <p className="py-2 text-[13px] text-[#82786E]">No se han registrado abonos.</p>;
  return (
    <div className="space-y-1">
      {payments.map((payment) => (
        <div key={payment.id} className="flex justify-between gap-4 border-b border-[#E8DFD3] py-2.5">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold">{formatDateTime(payment.created_at)}</p>
            <p className="mt-1 break-words text-[12px] text-[#786D62]">
              {methodLabels[payment.method] || "Otro método"}
              {payment.reference ? " · Ref. " + payment.reference : ""}
            </p>
          </div>
          <strong className="shrink-0 text-[14px] tabular-nums">{formatMoney(payment.amount)}</strong>
        </div>
      ))}
    </div>
  );
}

function Summary({ d }: { d: CreditStatementData }) {
  const otherPayments = Math.max(0, d.paid - d.deposit);
  return (
    <section>
      <SectionTitle>Resumen de la cuenta</SectionTitle>
      <div className="space-y-2 text-[14px]">
        <SummaryLine label="Subtotal de productos" value={d.subtotal} />
        {d.discount > 0 && <SummaryLine label="Descuentos" value={-d.discount} />}
        <SummaryLine label="Total acumulado" value={d.total} emphasized />
        <div className="my-3 border-t border-[#E8DFD3]" />
        <SummaryLine label="Anticipos iniciales" value={d.deposit} />
        <SummaryLine label="Abonos posteriores" value={otherPayments} />
        <SummaryLine label="Total abonado" value={d.paid} emphasized />
      </div>
      <div className="mt-5 rounded-lg border-l-[5px] border-[#B69A67] bg-[#F0EBE3] px-5 py-4">
        <p className="text-[12px] font-bold uppercase tracking-widest text-[#786D62]">Saldo pendiente</p>
        <p className="mt-1 break-words text-[31px] font-bold leading-tight tabular-nums">{formatMoney(d.balance)}</p>
        <p className="mt-1 text-[12px] text-[#786D62]">{d.balance <= 0 ? "Cuenta liquidada" : "Saldo total de la clienta"}</p>
      </div>
    </section>
  );
}

function SummaryLine({ label, value, emphasized = false }: {
  label: string; value: number; emphasized?: boolean;
}) {
  return (
    <div className={"flex justify-between gap-3 " + (emphasized ? "font-bold text-[#292725]" : "text-[#786D62]")}>
      <span>{label}</span>
      <span className="shrink-0 tabular-nums">{formatMoney(value)}</span>
    </div>
  );
}

export function CreditStatementPage({
  data: d, page, pageIndex, totalPages,
}: {
  data: CreditStatementData;
  page: StatementPage;
  pageIndex: number;
  totalPages: number;
}) {
  const firstPage = pageIndex === 0;
  const products = page.kind === "complete" || page.kind === "products-first" || page.kind === "products-next";
  const summary = page.kind === "complete" || page.kind === "summary";
  const payments = page.kind === "complete" || page.kind === "summary" || page.kind === "payments-next";

  return (
    <article
      className="relative flex flex-col bg-white text-[#292725]"
      style={{
        width: STATEMENT_PAGE_WIDTH,
        minHeight: STATEMENT_PAGE_MIN_HEIGHT,
        boxSizing: "border-box",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      {/* Esta banda también permite detectar imágenes en blanco en Safari. */}
      <div className="h-[9px] shrink-0 bg-[#B69A67]" />
      <div className="flex flex-1 flex-col px-[43px] pb-[26px] pt-[30px]">
        <header className={firstPage ? "text-center" : "flex items-center justify-between gap-4 border-b border-[#E8DFD3] pb-3"}>
          {firstPage ? (
            <div>
              {d.settings.ticket_show_logo && d.settings.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img crossOrigin="anonymous" src={d.settings.logo_url} alt="Logotipo de Scarlett Boutique" className="mx-auto mb-3 max-h-[85px] max-w-[180px] object-contain" />
              )}
              <h2 className="break-words text-[24px] font-bold tracking-wide" style={{ fontFamily: "Georgia, serif" }}>{d.settings.business_name}</h2>
              {d.settings.tagline && <p className="mt-1 break-words text-[12px] uppercase tracking-wider text-[#A88A5A]">{d.settings.tagline}</p>}
              <div className="mx-auto my-3 h-px w-[110px] bg-[#D8C7AC]" />
              <p className="text-[16px] font-bold uppercase tracking-[0.12em] text-[#A88A5A]">Estado de cuenta de crédito</p>
              <p className="mt-1 text-[12px] text-[#786D62]">
                {d.scope === "paid" ? "CUENTA LIQUIDADA" : "CUENTA ACTIVA"} · {formatDateTime(d.issued_at)}
              </p>
            </div>
          ) : (
            <>
              <div className="min-w-0">
                <p className="truncate text-[17px] font-bold">{d.settings.business_name}</p>
                <p className="text-[12px] uppercase tracking-wider text-[#A88A5A]">Estado de cuenta · Continuación</p>
              </div>
              {d.settings.ticket_show_logo && d.settings.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img crossOrigin="anonymous" src={d.settings.logo_url} alt="" className="max-h-[48px] max-w-[92px] object-contain" />
              )}
            </>
          )}
        </header>

        {firstPage ? (
          <section className="mt-5 rounded-lg border border-[#E8DFD3] bg-[#FAF8F5] px-4 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#9B825E]">Clienta</p>
            <p className="mt-1 break-words text-[18px] font-bold">{d.customer.full_name}</p>
            {d.customer.phone && <p className="mt-1 text-[12px] text-[#786D62]">Tel. {d.customer.phone}</p>}
            <div className="mt-2 flex justify-between gap-4 text-[12px] text-[#786D62]">
              <span>Cuenta desde: {formatDate(d.opened_at)}</span>
              <span>{d.due_date ? "Vence: " + formatDate(d.due_date) : "Sin vencimiento"}</span>
            </div>
            <p className="mt-2 break-words border-t border-[#E8DFD3] pt-2 text-[11px] text-[#82786E]">Folio{d.folios.length === 1 ? "" : "s"}: {d.folios.join(" · ")}</p>
          </section>
        ) : (
          <p className="mt-3 break-words text-[12px] text-[#786D62]">
            Clienta: <strong className="text-[#292725]">{d.customer.full_name}</strong>
          </p>
        )}

        <main className="mt-5">
          {products && (
            <section>
              <SectionTitle detail={page.kind === "complete" ? String(d.items.length) + " producto(s)" : undefined}>
                {page.kind === "products-next" ? "Más productos" : "Productos a crédito"}
              </SectionTitle>
              <ProductRows items={page.items} />
              {page.kind === "products-first" && (
                <div className="mt-4 rounded-lg border border-[#E8DFD3] bg-[#FAF8F5] px-4 py-3 text-[13px]">
                  <div className="flex justify-between gap-3 font-semibold">
                    <span>Saldo pendiente de toda la cuenta</span>
                    <span className="tabular-nums">{formatMoney(d.balance)}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#786D62]">Consulta el resumen y los abonos en las siguientes páginas.</p>
                </div>
              )}
            </section>
          )}
          {summary && <div className={products ? "mt-5" : ""}><Summary d={d} /></div>}
          {payments && (
            <section className="mt-5">
              <SectionTitle detail={page.kind === "complete" ? String(d.payments.length) + " movimiento(s)" : undefined}>
                {page.kind === "payments-next" ? "Historial de abonos · Continuación" : "Historial de abonos"}
              </SectionTitle>
              <PaymentRows payments={page.payments} />
              {page.kind === "summary" && d.payments.length > 5 && (
                <p className="mt-2 text-[12px] text-[#786D62]">Los demás abonos aparecen en las siguientes páginas.</p>
              )}
            </section>
          )}
        </main>

        <footer className="mt-auto border-t border-[#DACAB4] pt-4 text-center">
          {firstPage && d.settings.whatsapp_phone && (
            <p className="mb-1 text-[12px] text-[#786D62]">WhatsApp de la boutique: {d.settings.whatsapp_phone}</p>
          )}
          <p className="text-[11px] text-[#786D62]">Documento informativo · Importes al momento de emisión</p>
          <div className="mt-2 flex justify-between text-[11px] text-[#9B825E]">
            <span>SCARLETT BOUTIQUE</span>
            <span>Página {pageIndex + 1} de {totalPages}</span>
          </div>
        </footer>
      </div>
    </article>
  );
}
