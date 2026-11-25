import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Voz natural opcional: únicamente se solicita tras un clic explícito.
 * 10 audios diarios, 60 mensuales entre las dos cuentas; texto <= 1000 chars.
 * Si no hay OPENAI_API_KEY, el frontend utiliza síntesis de voz del sistema.
 *
 * Nota: migrar gpt-4o-mini-tts antes del fin de soporte (2027-01-06).
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Origen no autorizado" }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sesión expirada" }, { status: 401 });
  const { data: profile } = await supabase.from("profiles")
    .select("is_active").eq("id", user.id).maybeSingle();
  if (profile?.is_active !== true) {
    return NextResponse.json({ error: "Usuario inactivo" }, { status: 403 });
  }
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "Voz avanzada no configurada" }, { status: 503 });
  }
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 }); }
  const text = typeof body === "object" && body !== null && "text" in body
    ? (body as { text?: unknown }).text : null;
  if (typeof text !== "string" || text.trim().length < 2 || text.length > 1000) {
    return NextResponse.json({ error: "Texto de voz inválido" }, { status: 400 });
  }
  const { data: enabled } = await supabase.from("assistant_settings")
    .select("voice_enabled").eq("id", 1).maybeSingle();
  if (enabled?.voice_enabled !== true) {
    return NextResponse.json({ error: "La función de voz está desactivada" }, { status: 403 });
  }
  const { data: reserved, error: quotaError } = await supabase.rpc("assistant_reserve_voice");
  if (quotaError || !reserved) {
    return NextResponse.json({ error: "Límite de voz natural alcanzado" }, { status: 429 });
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16000);
  try {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice: "marin",
        input: text.trim(),
        response_format: "mp3",
        speed: 0.97,
        instructions: "Habla en español de México con voz femenina muy natural, cálida, amable y elegante. Ritmo conversacional, entonación humana, pausas suaves, pronunciación clara, sin sonar robótica ni exagerada.",
      }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok || !response.body) {
      return NextResponse.json({ error: "Voz natural no disponible" }, { status: 503 });
    }
    return new Response(response.body, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "No se pudo generar el audio" }, { status: 503 });
  } finally {
    clearTimeout(timeout);
  }
}
