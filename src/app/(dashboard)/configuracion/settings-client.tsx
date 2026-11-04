"use client";

import { useState, useTransition } from "react";
import { Loader2, Check, Info } from "lucide-react";
import { saveSettings } from "./actions";

type Settings = {
  business_name: string;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  rfc: string | null;
  ticket_footer: string | null;
  currency: string;
} | null;

export function SettingsClient({ settings }: { settings: Settings }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const result = await saveSettings(formData);
      if (result?.error) {
        setError(result.error);
      } else {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-6 sm:p-8">
      <div className="flex items-start gap-3 mb-6">
        <div className="w-10 h-10 rounded-full bg-[#B69A67]/10 flex items-center justify-center shrink-0">
          <Info className="w-5 h-5 text-[#B69A67]" />
        </div>
        <div>
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            Datos del negocio
          </h2>
          <p className="text-sm text-[#82786E] mt-0.5">
            Esta información aparece en tus tickets impresos
          </p>
        </div>
      </div>

      <form action={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            Nombre de la boutique *
          </label>
          <input
            name="business_name"
            type="text"
            required
            defaultValue={settings?.business_name ?? "Scarlett Boutique My Style"}
            className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            Lema o subtítulo
          </label>
          <input
            name="tagline"
            type="text"
            defaultValue={settings?.tagline ?? ""}
            placeholder="Ej: My Style"
            className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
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
              defaultValue={settings?.phone ?? ""}
              placeholder="Ej: 555-123-4567"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Correo
            </label>
            <input
              name="email"
              type="email"
              defaultValue={settings?.email ?? ""}
              placeholder="Opcional"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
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
            defaultValue={settings?.address ?? ""}
            placeholder="Calle, número, colonia, ciudad"
            className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            RFC
          </label>
          <input
            name="rfc"
            type="text"
            defaultValue={settings?.rfc ?? ""}
            placeholder="Opcional"
            className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] uppercase focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            Mensaje al pie del ticket
          </label>
          <textarea
            name="ticket_footer"
            rows={2}
            defaultValue={settings?.ticket_footer ?? "Gracias por tu compra"}
            placeholder="Ej: Gracias por tu compra. ¡Vuelve pronto!"
            className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
          />
        </div>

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
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4" />
          )}
          Guardar configuración
        </button>
      </form>
    </div>
  );
}
