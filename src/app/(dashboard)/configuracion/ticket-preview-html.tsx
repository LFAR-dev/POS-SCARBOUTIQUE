"use client";

import { forwardRef } from "react";
import { TicketPreviewActions } from "./ticket-preview-actions";

type Settings = any;

export const TicketPreviewHTML = forwardRef<HTMLDivElement, { settings: Settings }>(
  function TicketPreviewHTML({ settings }, ref) {
    const scale = settings?.ticket_font_scale ?? 1;
    const base = 10 * scale;

    return (
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
        <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-1">
          Vista previa del ticket
        </h3>
        <p className="text-xs text-[#82786E] mb-4">
          Así se verá impreso o enviado por WhatsApp
        </p>

        <div className="bg-[#F8F6F2] rounded-lg p-3 flex justify-center">
          <div
            ref={ref}
            className="bg-white w-full max-w-[220px] p-3 text-[#292725] font-mono border border-[#E8DFD3] shadow-sm"
            style={{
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
              style={{ fontSize: `${base * 1.1}px`, lineHeight: 1.3, marginBottom: "2px" }}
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

            {/* SEPARADOR */}
            <div
              className="border-t border-dashed border-[#C8BCAF]"
              style={{ marginTop: "6px", marginBottom: "6px" }}
            />

            {/* INFO VENTA */}
            <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}>
              <div className="flex justify-between">
                <span>Folio:</span>
                <span>V-0000000123</span>
              </div>
              <div className="flex justify-between">
                <span>Fecha:</span>
                <span>05/11/2026 14:30</span>
              </div>
              <div className="flex justify-between">
                <span>Atendió:</span>
                <span>Aret Scarlett</span>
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
              <div style={{ marginBottom: "6px" }}>
                <div className="flex justify-between">
                  <span style={{ width: "15%" }}>1</span>
                  <span style={{ width: "60%" }}>Blusa satinada manga larga</span>
                  <span style={{ width: "25%", textAlign: "right" }}>450.00</span>
                </div>
                <div
                  className="text-[#82786E]"
                  style={{ fontSize: `${base * 0.6}px`, paddingLeft: "15%", lineHeight: 1.4 }}
                >
                  M / Negro
                </div>
                <div
                  className="text-[#82786E]"
                  style={{ fontSize: `${base * 0.55}px`, paddingLeft: "15%", lineHeight: 1.4 }}
                >
                  BLUS-MNEG-001 · $450.00 c/u
                </div>
              </div>

              <div style={{ marginBottom: "6px" }}>
                <div className="flex justify-between">
                  <span style={{ width: "15%" }}>2</span>
                  <span style={{ width: "60%" }}>Pantalón jogger</span>
                  <span style={{ width: "25%", textAlign: "right" }}>760.00</span>
                </div>
                <div
                  className="text-[#82786E]"
                  style={{ fontSize: `${base * 0.6}px`, paddingLeft: "15%", lineHeight: 1.4 }}
                >
                  CH / Beige
                </div>
                <div
                  className="text-[#82786E]"
                  style={{ fontSize: `${base * 0.55}px`, paddingLeft: "15%", lineHeight: 1.4 }}
                >
                  PANT-CBEI-002 · $380.00 c/u
                </div>
              </div>
            </div>

            <div
              className="border-t border-dashed border-[#C8BCAF]"
              style={{ marginTop: "2px", marginBottom: "6px" }}
            />

            {/* TOTALES */}
            <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>1210.00</span>
              </div>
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
              <span>1210.00</span>
            </div>

            <div style={{ fontSize: `${base * 0.7}px`, lineHeight: 1.6 }}>
              <div className="flex justify-between">
                <span>Efectivo</span>
                <span>1210.00</span>
              </div>
              <div className="flex justify-between">
                <span>Recibido</span>
                <span>1500.00</span>
              </div>
              <div className="flex justify-between font-bold text-[#B69A67]">
                <span>Cambio</span>
                <span>290.00</span>
              </div>
            </div>

            <div
              className="border-t border-dashed border-[#C8BCAF]"
              style={{ marginTop: "6px", marginBottom: "6px" }}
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
        </div>

        <div className="mt-4">
          <TicketPreviewActions settings={settings} />
        </div>
      </div>
    );
  }
);
