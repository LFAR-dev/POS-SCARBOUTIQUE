"use client";

type Settings = {
  business_name: string;
  tagline: string | null;
  address: string | null;
  phone: string | null;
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
};

export function TicketPreviewHTML({ settings }: { settings: Settings }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
      <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-1">
        Vista previa del ticket
      </h3>
      <p className="text-xs text-[#82786E] mb-4">
        Así se verá impreso o enviado por WhatsApp
      </p>

      <div className="bg-[#F8F6F2] rounded-lg p-3 flex justify-center">
        <div className="bg-white w-full max-w-[280px] p-4 text-[10px] text-[#292725] font-mono leading-tight border border-[#E8DFD3] shadow-sm">
          {/* Logo */}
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

          {/* Nombre */}
          <div className="text-center font-bold text-[11px] mb-0.5">
            {settings.business_name || "Scarlett Boutique"}
          </div>

          {/* Tagline */}
          {settings.tagline && (
            <div className="text-center text-[7px] text-[#B69A67] tracking-widest mb-1">
              {settings.tagline.toUpperCase()}
            </div>
          )}

          {/* Datos */}
          <div className="text-center text-[7px] text-[#82786E] mb-2 space-y-0.5">
            {settings.address && <div>{settings.address}</div>}
            {settings.phone && <div>Tel: {settings.phone}</div>}
            {settings.whatsapp_phone && <div>WhatsApp: {settings.whatsapp_phone}</div>}
            {settings.social_instagram && <div>{settings.social_instagram}</div>}
            {settings.rfc && <div>RFC: {settings.rfc}</div>}
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          {/* Info venta */}
          <div className="flex justify-between text-[7px] mb-0.5">
            <span>Folio:</span>
            <span>V-0000000123</span>
          </div>
          <div className="flex justify-between text-[7px] mb-0.5">
            <span>Fecha:</span>
            <span>05/11/2026 14:30</span>
          </div>
          <div className="flex justify-between text-[7px] mb-1">
            <span>Atendió:</span>
            <span>Aret Scarlett</span>
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          {/* Items */}
          <div className="flex justify-between text-[7px] font-bold text-[#82786E] mb-0.5">
            <span>CANT</span>
            <span>DESCRIPCIÓN</span>
            <span>IMPORTE</span>
          </div>
          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          <div className="space-y-1.5 mb-1">
            <div>
              <div className="flex justify-between text-[7px]">
                <span>1</span>
                <span className="flex-1 ml-2">Blusa satinada manga larga</span>
                <span>450.00</span>
              </div>
              <div className="text-[6px] text-[#82786E] ml-4">M / Negro</div>
              <div className="text-[6px] text-[#82786E] ml-4">BLUS-MNEG-001 · $450.00 c/u</div>
            </div>
            <div>
              <div className="flex justify-between text-[7px]">
                <span>2</span>
                <span className="flex-1 ml-2">Pantalón jogger</span>
                <span>760.00</span>
              </div>
              <div className="text-[6px] text-[#82786E] ml-4">CH / Beige</div>
              <div className="text-[6px] text-[#82786E] ml-4">PANT-CBEI-002 · $380.00 c/u</div>
            </div>
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          {/* Totales */}
          <div className="flex justify-between text-[7px] mb-0.5">
            <span>Subtotal</span>
            <span>1210.00</span>
          </div>
          <div className="flex justify-between text-[9px] font-bold border-t border-[#C8BCAF] pt-1 mt-1">
            <span>TOTAL</span>
            <span>1210.00</span>
          </div>

          <div className="mt-1 space-y-0.5">
            <div className="flex justify-between text-[7px]">
              <span>Efectivo</span>
              <span>1210.00</span>
            </div>
            <div className="flex justify-between text-[7px]">
              <span>Recibido</span>
              <span>1500.00</span>
            </div>
            <div className="flex justify-between text-[7px] font-bold text-[#B69A67]">
              <span>Cambio</span>
              <span>290.00</span>
            </div>
          </div>

          <div className="border-t border-dashed border-[#C8BCAF] my-1" />

          {/* Políticas */}
          {settings.ticket_policies && (
            <div className="text-center text-[6px] text-[#82786E] leading-tight">
              <div className="font-bold text-[#292725] text-[7px] mb-0.5">
                POLÍTICAS DE CAMBIO
              </div>
              {settings.ticket_policies}
            </div>
          )}

          {/* Footer */}
          {settings.ticket_footer && (
            <div className="text-center text-[7px] text-[#B69A67] font-bold italic mt-2">
              {settings.ticket_footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
