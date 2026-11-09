"use client";

type Settings = {
  business_name: string;
  tagline: string | null;
  address: string | null;
  email: string | null;
  rfc: string | null;
  ticket_footer: string | null;
  ticket_policies: string | null;
  ticket_iva_enabled: boolean | null;
  ticket_iva_rate: number | null;
  ticket_show_logo: boolean | null;
  logo_url: string | null;
  social_instagram: string | null;
  social_facebook: string | null;
  whatsapp_phone: string | null;
  ticket_font_scale: number | null;
};

export function TicketPreviewHTML({ settings }: { settings: Settings }) {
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
          className="bg-white w-full max-w-[280px] p-4 text-[#292725] font-mono leading-tight border border-[#E8DFD3] shadow-sm"
          style={{ fontSize: `${base}px` }}
        >
          {settings.ticket_show_logo && settings.logo_url && (
            <div className="flex justify-center mb-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.logo_url}
                alt="Logo"
                className="h-12 w-auto object-contain"
              />
            </div>
          )}

          <div className="text-center font-bold" style={{ fontSize: `${base * 1.1}px` }}>
            {settings.business_name || "Scarlett Boutique"}
          </div>

          {settings.tagline && (
            <div
              className="text-center text-[#B69A67] tracking-widest mb-1"
              style={{ fontSize: `${base * 0.7}px` }}
            >
              {settings.tagline.toUpperCase()}
            </div>
          )}

          <div
            className="text-center text-[#82786E] mb-2 space-y-0.5"
            style={{ fontSize: `${base * 0.7}px` }}
          >
            {settings.address && <div>{settings.address}</div>}
            {settings.whatsapp_phone && <div>WhatsApp: {settings.whatsapp_phone}</div>}
            {settings.social_instagram && <div>{settings.social_instagram}</div>}
            {settings.rfc && <div>RFC: {settings.rfc}</div>}
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          <div className="flex justify-between" style={{ fontSize: `${base * 0.7}px` }}>
            <span>Folio:</span>
            <span>V-0000000123</span>
          </div>
          <div className="flex justify-between" style={{ fontSize: `${base * 0.7}px` }}>
            <span>Fecha:</span>
            <span>05/11/2026 14:30</span>
          </div>
          <div className="flex justify-between mb-1" style={{ fontSize: `${base * 0.7}px` }}>
            <span>Atendió:</span>
            <span>Aret Scarlett</span>
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          <div
            className="flex justify-between font-bold text-[#82786E]"
            style={{ fontSize: `${base * 0.7}px` }}
          >
            <span>CANT</span>
            <span>DESCRIPCIÓN</span>
            <span>IMPORTE</span>
          </div>
          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          <div className="space-y-1.5 mb-1" style={{ fontSize: `${base * 0.7}px` }}>
            <div>
              <div className="flex justify-between">
                <span>1</span>
                <span className="flex-1 ml-2">Blusa satinada manga larga</span>
                <span>450.00</span>
              </div>
              <div className="text-[#82786E] ml-4" style={{ fontSize: `${base * 0.6}px` }}>
                M / Negro
              </div>
              <div className="text-[#82786E] ml-4" style={{ fontSize: `${base * 0.6}px` }}>
                BLUS-MNEG-001 · $450.00 c/u
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span>2</span>
                <span className="flex-1 ml-2">Pantalón jogger</span>
                <span>760.00</span>
              </div>
              <div className="text-[#82786E] ml-4" style={{ fontSize: `${base * 0.6}px` }}>
                CH / Beige
              </div>
              <div className="text-[#82786E] ml-4" style={{ fontSize: `${base * 0.6}px` }}>
                PANT-CBEI-002 · $380.00 c/u
              </div>
            </div>
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          <div className="flex justify-between" style={{ fontSize: `${base * 0.7}px` }}>
            <span>Subtotal</span>
            <span>1210.00</span>
          </div>
          <div
            className="flex justify-between font-bold border-t border-[#C8BCAF] pt-1 mt-1"
            style={{ fontSize: `${base * 0.9}px` }}
          >
            <span>TOTAL</span>
            <span>1210.00</span>
          </div>

          <div className="mt-1 space-y-0.5" style={{ fontSize: `${base * 0.7}px` }}>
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

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          {settings.ticket_policies && (
            <div
              className="text-center text-[#82786E] leading-tight"
              style={{ fontSize: `${base * 0.6}px` }}
            >
              <div className="font-bold text-[#292725] mb-0.5" style={{ fontSize: `${base * 0.7}px` }}>
                POLÍTICAS DE CAMBIO
              </div>
              {settings.ticket_policies}
            </div>
          )}

          {settings.ticket_footer && (
            <div
              className="text-center text-[#B69A67] font-bold italic mt-2"
              style={{ fontSize: `${base * 0.7}px` }}
            >
              {settings.ticket_footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
