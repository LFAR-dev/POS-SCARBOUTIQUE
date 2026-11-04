import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function ConfiguracionPage() {
  const supabase = await createClient();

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

        <SettingsClient settings={settings} />
      </div>
    </div>
  );
}
