import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lectura autenticada para abrir el intercambio desde Ayuda Scarlett.
 * No envía información de clientas a ningún modelo de IA ni escribe datos.
 * Solo el RPC ya existente realiza cambios, tras confirmar en el formulario.
 */
export async function GET(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({error: "Origen no autorizado"}, {status: 403});
  }

  const supabase = await createClient();
  const {data: {user}} = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error: "Sesión expirada"}, {status: 401});

  const {data: profile, error: profileError} = await supabase.from("profiles")
    .select("role,is_active").eq("id",user.id).maybeSingle();
  if (profileError || profile?.role !== "admin" || profile.is_active !== true) {
    return NextResponse.json({error: "Sin permisos para cambios de prenda"}, {status: 403});
  }

  const [layaways, variants] = await Promise.all([
    supabase.from("layaways")
      .select("id,folio,customer_name,status,subtotal,discount,total,deposit,paid,balance,layaway_items(id,variant_id,product_name,variant_description,sku,quantity,unit_price,line_total)")
      .in("status",["active","paid"])
      .order("created_at",{ascending:false})
      .limit(100),
    supabase.from("product_variants")
      .select("id,product_id,sku,size,color,price,stock,products!inner(name,is_active)")
      .eq("is_active",true).eq("products.is_active",true)
      .gt("stock",0).order("sku").limit(600),
  ]);

  if (layaways.error || variants.error) {
    return NextResponse.json(
      {error:"No se pudieron consultar apartados o existencias. Revisa la conexión y vuelve a intentar."},
      {status:503}
    );
  }

  return NextResponse.json(
    {layaways:layaways.data??[], variants:variants.data??[]},
    {headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}}
  );
}
