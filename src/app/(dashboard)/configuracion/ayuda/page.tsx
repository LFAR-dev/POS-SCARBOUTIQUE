import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AssistantAdminClient } from "./assistant-admin-client";
import type { HelpReport, HelpSettings } from "./actions";
import { ArrowLeft, BotMessageSquare, ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

const defaultHelpSettings: HelpSettings = {
  ai_enabled: false,
  voice_enabled: true,
  reports_enabled: true,
  allow_credit_adjustment: false,
  allow_product_archive: false,
  daily_question_limit: 20,
  monthly_question_limit: 100,
  max_output_tokens: 250,
};


export default async function AyudaScarlettSettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: supportOwner } = await supabase.from("assistant_support_owners")
    .select("user_id").eq("user_id", user.id).maybeSingle();
  if (!supportOwner) redirect("/configuracion");

  const [profileResult, settingsResult] = await Promise.all([
    supabase.from("profiles").select("role,is_active").eq("id",user.id).maybeSingle(),
    supabase.from("assistant_settings").select("*").eq("id",1).maybeSingle(),
  ]);
  const isAdmin = profileResult.data?.role === "admin" && profileResult.data?.is_active === true;
  const settings: HelpSettings = settingsResult.data ? {
    ai_enabled: settingsResult.data.ai_enabled,
    voice_enabled: settingsResult.data.voice_enabled,
    reports_enabled: settingsResult.data.reports_enabled,
    allow_credit_adjustment: settingsResult.data.allow_credit_adjustment,
    allow_product_archive: settingsResult.data.allow_product_archive,
    daily_question_limit: settingsResult.data.daily_question_limit,
    monthly_question_limit: settingsResult.data.monthly_question_limit,
    max_output_tokens: settingsResult.data.max_output_tokens ?? 250,
  } : defaultHelpSettings;

  const [reportsResult, creditsResult, productsResult, auditResult, usageResult] = await Promise.all([
    supabase.from("assistant_reports")
      .select("id,kind,title,description,status,developer_notes,created_at")
      .order("created_at",{ascending:false}).limit(80),
    isAdmin ? supabase.from("credits")
      .select("id,folio,customer_name,balance,paid,total,status")
      .neq("status","cancelled").order("created_at",{ascending:false}).limit(100)
      : Promise.resolve({data:[]}),
    isAdmin ? supabase.from("products").select("id,name,is_active")
      .eq("is_active",true).order("name").limit(150)
      : Promise.resolve({data:[]}),
    isAdmin ? supabase.from("assistant_admin_audit")
      .select("id,action_type,reason,created_at")
      .order("created_at",{ascending:false}).limit(12)
      : Promise.resolve({data:[]}),
    isAdmin ? supabase.from("assistant_ai_usage")
      .select("id,used_at").gte("used_at",new Date(Date.now()-31*24*3600000).toISOString())
      : Promise.resolve({data:[]}),
  ]);
  const usage = usageResult.data ?? [];
  const today = new Date().toLocaleDateString("en-CA",{timeZone:"America/Mexico_City"});
  const usedToday = usage.filter(r => new Date(r.used_at).toLocaleDateString("en-CA",{timeZone:"America/Mexico_City"})===today).length;

  return (
    <div className="mx-auto max-w-5xl p-4 pb-20 sm:p-6 lg:p-8">
      <Link href="/configuracion" className="inline-flex items-center gap-2 text-xs font-medium text-[#8C7049] hover:underline">
        <ArrowLeft className="h-4 w-4" /> Volver a Configuración
      </Link>
      <div className="mt-5 mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#B69A67]/15 text-[#8C7049]">
          <BotMessageSquare className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl text-[#292725]">Ayuda Scarlett</h1>
          <p className="text-sm text-[#82786E]">Soporte inteligente, solicitudes y permisos seguros</p>
        </div>
      </div>
      {!isAdmin && (
        <div className="mb-6 flex gap-3 rounded-xl border border-[#E8DFD3] bg-white p-4">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B69A67]" />
          <div>
            <p className="text-sm font-semibold text-[#292725]">Acceso administrativo pendiente</p>
            <p className="mt-1 text-xs leading-relaxed text-[#786D62]">
              Tu cuenta puede preguntar y enviar reportes. Para cambiar permisos o ejecutar ajustes
              sensibles, la cuenta administradora debe tener un rol admin asignado por una persona
              autorizada. Ayuda Scarlett nunca concede ese rol automáticamente.
            </p>
          </div>
        </div>
      )}
      <AssistantAdminClient
        isAdmin={isAdmin}
        aiKeyAvailable={Boolean(process.env.OPENAI_API_KEY)}
        settings={settings}
        reports={(reportsResult.data || []) as HelpReport[]}
        credits={(creditsResult.data || []) as Array<{
          id:string;folio:string;customer_name:string;balance:number;paid:number;total:number;status:string;
        }>}
        products={(productsResult.data || []) as Array<{id:string;name:string;is_active:boolean}>}
        recentAudit={(auditResult.data || []) as Array<{
          id:string;action_type:string;reason:string;created_at:string;
        }>}
        usedToday={usedToday}
        usedMonth={usage.length}
      />
    </div>
  );
}
