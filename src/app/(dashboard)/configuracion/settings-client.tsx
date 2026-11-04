"use client";

import { useState, useTransition } from "react";
import { Loader2, Check, Image as ImageIcon } from "lucide-react";
import { saveSettings } from "./actions";
import { TicketPreview } from "./ticket-preview";

type Settings = any;

export function SettingsClient({ settings }: { settings: Settings }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [formState, setFormState] = useState<Settings>(settings ?? {});

  function handleSubmit(formData: FormData) {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const result = await saveSettings(formData);
      if (result?.error) setError(result.error);
      else {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    });
  }

  function update<K extends keyof Settings>(key: K, value: any) {
    setFormState((prev: Settings) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6">
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-6 sm:p-8">
        <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-6">
          Datos del negocio
        </h2>

        <form action={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Nombre de la boutique *
            </label>
            <input
              name="business_name"
              type="text"
              required
              value={formState?.business_name ?? ""}
              onChange={(e) => update("business_name", e.target.value)}
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Lema
            </label>
            <input
              name="tagline"
              type="text"
              value={formState?.tagline ?? ""}
              onChange={(e) => update("tagline", e.target.value)}
              placeholder="Ej: My Style"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Teléfono
              </label>
              <input
                name="phone"
                type="tel"
                value={formState?.phone ?? ""}
                onChange={(e) => update("phone", e.target.value)}
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                WhatsApp
              </label>
              <input
                name="whatsapp_phone"
                type="tel"
                value={formState?.whatsapp_phone ?? ""}
                onChange={(e) => update("whatsapp_phone", e.target.value)}
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Instagram
              </label>
              <input
                name="social_instagram"
                type="text"
                value={formState?.social_instagram ?? ""}
                onChange={(e) => update("social_instagram", e.target.value)}
                placeholder="@scarlettboutique"
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Correo
              </label>
              <input
                name="email"
                type="email"
                value={formState?.email ?? ""}
                onChange={(e) => update("email", e.target.value)}
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Dirección
            </label>
            <input
              name="address"
              type="text"
              value={formState?.address ?? ""}
              onChange={(e) => update("address", e.target.value)}
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              RFC
            </label>
            <input
              name="rfc"
              type="text"
              value={formState?.rfc ?? ""}
              onChange={(e) => update("rfc", e.target.value)}
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Logo (URL)
            </label>
            <input
              name="logo_url"
              type="url"
              value={formState?.logo_url ?? ""}
              onChange={(e) => update("logo_url", e.target.value)}
              placeholder="https://.../logo.png"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Mensaje al pie del ticket
            </label>
            <textarea
              name="ticket_footer"
              rows={2}
              value={formState?.ticket_footer ?? ""}
              onChange={(e) => update("ticket_footer", e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Políticas de cambio
            </label>
            <textarea
              name="ticket_policies"
              rows={3}
              value={formState?.ticket_policies ?? ""}
              onChange={(e) => update("ticket_policies", e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F8F6F2]">
            <input
              type="checkbox"
              name="ticket_show_logo"
              id="show_logo"
              checked={formState?.ticket_show_logo ?? true}
              onChange={(e) => update("ticket_show_logo", e.target.checked)}
              className="w-4 h-4 accent-[#B69A67]"
            />
            <label htmlFor="show_logo" className="text-sm text-[#292725]">
              Mostrar logo en el ticket
            </label>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F8F6F2]">
            <input
              type="checkbox"
              name="ticket_iva_enabled"
              id="iva_enabled"
              checked={formState?.ticket_iva_enabled ?? false}
              onChange={(e) => update("ticket_iva_enabled", e.target.checked)}
              className="w-4 h-4 accent-[#B69A67]"
            />
            <label htmlFor="iva_enabled" className="text-sm text-[#292725]">
              Desglosar IVA en el ticket
            </label>
          </div>

          {formState?.ticket_iva_enabled && (
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Tasa de IVA (%)
              </label>
              <input
                name="ticket_iva_rate"
                type="number"
                step="0.01"
                value={formState?.ticket_iva_rate ?? 16}
                onChange={(e) => update("ticket_iva_rate", parseFloat(e.target.value))}
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 rounded-lg bg-[#7D8F6B]/10 border border-[#7D8F6B]/30 text-sm text-[#7D8F6B] flex items-center gap-2">
              <Check className="w-4 h-4" />
              Configuración guardada
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Guardar configuración
          </button>
        </form>
      </div>

      <div className="lg:sticky lg:top-4 h-fit">
        <TicketPreview settings={formState} />
      </div>
    </div>
  );
}
