import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Deshabilitado deliberadamente: Ayuda Scarlett utiliza exclusivamente
 * síntesis de voz gratuita del navegador. Esta ruta se conserva para
 * compatibilidad con versiones antiguas, pero jamás genera audio facturable.
 */
export async function POST() {
  return NextResponse.json(
    { error: "La voz de Ayuda Scarlett es gratuita y se reproduce en el dispositivo." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
