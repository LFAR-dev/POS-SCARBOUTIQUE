"use client";

import { forwardRef } from "react";

type Props = {
  sale: any;
  settings: any;
};

export const TicketRenderer = forwardRef<HTMLDivElement, Props>(
  function TicketRenderer({ sale, settings }, ref) {
    const saleData = sale?.sale;

    const folio = sale?.folio ?? saleData?.folio ?? "—";
    const total = Number(sale?.total ?? saleData?.total ?? 0);
    const subtotal = Number(saleData?.subtotal ?? total);
    const discount = Number(saleData?.discount ?? 0);

    const items = saleData?.sale_items ?? saleData?.items ?? [];
    const payments = saleData?.payments ?? [];

    // Detectar si hubo pago en efectivo
    const cashPayments = payments.filter((p: any) => p.method === "cash");
    const hasCash = cashPayments.length > 0;

    // Efectivo recibido: primero cash_received, si no, el monto del pago
    const cashReceived = cashPayments.reduce(
      (s: number, p: any) =>
        s + Number(p.cash_received ?? p.amount ?? 0),
      0
    );

    // Cambio: primero del backend, luego del pago, luego calculado
    let computedChange = 0;
    if (hasCash) {
      const fromBackend = Number(sale?.change ?? 0);
      const fromPayment = cashPayments.reduce(
        (s: number, p: any) => s + Number(p.change_given ?? 0),
        0
      );
      if (fromBackend > 0) {
        computedChange = fromBackend;
      } else if (fromPayment > 0) {
        computedChange = fromPayment;
      } else {
        computedChange = Math.max(0, cashReceived - total);
      }
    }

    const base = 10 * (settings?.ticket_font_scale ?? 1);

    return (
      <div
        ref={ref}
        className="bg-white p-3 text-[#292725] font-mono border border-[#E8DFD3]"
        style={{
          width: "220px",
          fontSize: `${base}px`,
          lineHeight: 1.5,
        }}
      >
        {/* LOGO */}
        {settings?.ticket_show_logo && settings?.logo_url && (
          <div className="flex justify-center mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={settings.logo_url}
              alt="Logo"
              crossOrigin="anonymous"
              style={{
                display: "block",
                maxWidth: "70%",
                maxHeight: "80px",
                width: "auto",
                height: "auto",
                objectFit: "contain",
              }}
            />
          </div>
        )}

        {/* NOMBRE */}
        <div
          className="text-center font-bold"
          style={{
            fontSize: `${base * 1.1}px`,
            lineHeight: 1.3,
            marginBottom: "2px",
          }}
        >
          {settings?.business_name || "Scarlett Boutique"}
        </div>

        {/* TAGLINE */}
        {settings?.tagline && (
          <div
            className="text-center text-[#B69A67] tracking-widest"
            style={{
              fontSize: `${base * 0.7}px`,
              lineHeight: 1.4,
              marginBottom: "4px",
            }}
          >
            {settings.tagline.toUpperCase()}
          </div>
        )}

        {/* DATOS DEL NEGOCIO */}
        <div
          className="text-center text-[#82786E]"
          style={{
            fontSize: `${base * 0.7}px`,
            lineHeight: 1.5,
            marginBottom: "8px",
          }}
        >
          {settings?.address && <div>{settings.address}</div>}
          {settings?.whatsapp_phone && <div>WhatsApp: {settings.whatsapp_phone}</div>}
          {settings?.social_instagram && <div>{settings.social_instagram}</div>}
          {settings?.rfc && <div>RFC: {settings.rfc}</div>}
        </div>

        <div
          className="border-t border-dashed border-[#C8BCAF]"
          style={{ marginTop: "6px", marginBottom: "6px" }}
        />

        {/* INFO VENTA */}
        <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}>
          <div className="flex justify-between">
            <span>Folio:</span>
            <span>{folio}</span>
          </div>
          <div className="flex justify-between">
            <span>Fecha:</span>
            <span>
              {new Date().toLocaleString("es-MX", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Atendió:</span>
            <span>Scarlett</span>
          </div>
        </div>

        <div
          className="border-t border-dashed border-[#C8BCAF]"
          style={{ marginTop: "6px", marginBottom: "6px" }}
        />

        {/* HEADER ITEMS */}
        <div
          className="flex justify-between font-bold text-[#82786E]"
          style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.4, marginBottom: "4px" }}
        >
          <span style={{ width: "15%" }}>CANT</span>
          <span style={{ width: "60%" }}>DESCRIPCIÓN</span>
          <span style={{ width: "25%", textAlign: "right" }}>IMPORTE</span>
        </div>

        <div
          className="border-t border-dashed border-[#C8BCAF]"
          style={{ marginTop: "2px", marginBottom: "6px" }}
        />

        {/* ITEMS */}
        <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.5 }}>
          {items.map((it: any, i: number) => (
            <div key={i} style={{ marginBottom: "6px" }}>
              <div className="flex justify-between">
                <span style={{ width: "15%" }}>{it.quantity}</span>
                <span style={{ width: "60%" }}>{it.product_name}</span>
                <span style={{ width: "25%", textAlign: "right" }}>
                  {Number(it.line_total).toFixed(2)}
                </span>
              </div>
              {it.variant_description && (
                <div
                  className="text-[#82786E]"
                  style={{
                    fontSize: `${base * 0.6}px`,
                    paddingLeft: "15%",
                    lineHeight: 1.4,
                  }}
                >
                  {it.variant_description}
                </div>
              )}
              <div
                className="text-[#82786E]"
                style={{
                  fontSize: `${base * 0.55}px`,
                  paddingLeft: "15%",
                  lineHeight: 1.4,
                }}
              >
                {it.sku} · ${Number(it.unit_price).toFixed(2)} c/u
              </div>
            </div>
          ))}
        </div>

        <div
          className="border-t border-dashed border-[#C8BCAF]"
          style={{ marginTop: "2px", marginBottom: "6px" }}
        />

        {/* TOTALES */}
        <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}>
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{subtotal.toFixed(2)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-[#C67B5C]">
              <span>Descuento</span>
              <span>-{discount.toFixed(2)}</span>
            </div>
          )}
        </div>

        <div
          className="flex justify-between font-bold border-t border-[#C8BCAF]"
          style={{
            fontSize: `${base * 0.9}px`,
            lineHeight: 1.5,
            marginTop: "6px",
            paddingTop: "6px",
            marginBottom: "6px",
          }}
        >
          <span>TOTAL</span>
          <span>{total.toFixed(2)}</span>
        </div>

        {/* PAGOS */}
        <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}>
          {payments.map((p: any, i: number) => (
            <div key={i} className="flex justify-between">
              <span>
                {p.method === "cash"
                  ? "Efectivo"
                  : p.method === "card"
                  ? "Tarjeta"
                  : p.method === "transfer"
                  ? "Transferencia"
                  : "Otro"}
              </span>
              <span>{Number(p.amount).toFixed(2)}</span>
            </div>
          ))}
        </div>

        {/* RECIBIDO + CAMBIO (siempre visible si hay efectivo) */}
        {hasCash && (
          <div
            style={{
              marginTop: "8px",
              paddingTop: "8px",
              borderTop: "1px dashed #C8BCAF",
            }}
          >
            <div
              className="flex justify-between"
              style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}
            >
              <span>Recibido</span>
              <span>{cashReceived.toFixed(2)}</span>
            </div>
            <div
              className="flex justify-between font-bold text-[#B69A67]"
              style={{
                fontSize: `${base * 0.85}px`,
                lineHeight: 1.5,
                marginTop: "4px",
              }}
            >
              <span>CAMBIO</span>
              <span>{computedChange.toFixed(2)}</span>
            </div>
          </div>
        )}

        <div
          className="border-t border-dashed border-[#C8BCAF]"
          style={{ marginTop: "8px", marginBottom: "6px" }}
        />

        {/* POLÍTICAS */}
        {settings?.ticket_policies && (
          <div
            className="text-center text-[#82786E]"
            style={{
              fontSize: `${base * 0.6}px`,
              lineHeight: 1.5,
              marginTop: "4px",
            }}
          >
            <div
              className="font-bold text-[#292725]"
              style={{ fontSize: `${base * 0.7}px`, marginBottom: "2px" }}
            >
              POLÍTICAS DE CAMBIO
            </div>
            {settings.ticket_policies}
          </div>
        )}

        {/* FOOTER */}
        {settings?.ticket_footer && (
          <div
            className="text-center text-[#B69A67] font-bold italic"
            style={{
              fontSize: `${base * 0.7}px`,
              lineHeight: 1.4,
              marginTop: "8px",
            }}
          >
            {settings.ticket_footer}
          </div>
        )}
      </div>
    );
  }
);
