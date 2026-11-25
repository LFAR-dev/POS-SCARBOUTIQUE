import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function ConfiguracionPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: owner } = user ? await supabase.from("assistant_support_owners")
    .select("user_id").eq("user_id", user.id).maybeSingle() : { data: null };

  const { data: settings } = await supabase
    .from("business_settings")
    .select("*")
    .eq("id", 1)
    .single();

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Configuración
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Los datos de tu boutique aparecen en los tickets
          </p>
        </div>

        {owner && <Link href="/configuracion/ayuda" className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#B69A67]/40 bg-white p-4 transition-colors hover:bg-[#FBF8F3]">
          <span>
            <span className="block text-sm font-semibold text-[#292725]">✨ Ayuda Scarlett · Asistente inteligente</span>
            <span className="mt-1 block text-xs text-[#82786E]">Preguntas frecuentes, reportes, permisos y límites para administración.</span>
          </span>
          <span className="shrink-0 text-lg text-[#B69A67]" aria-hidden="true">›</span>
        </Link>}
        <SettingsClient settings={settings} />
      </div>
    </div>
  );
}
