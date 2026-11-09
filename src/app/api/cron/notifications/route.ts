import * as webpushModule from "web-push";
const webpush = (webpushModule as any).default || webpushModule;
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Verificar CRON_SECRET
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Configurar web-push
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:scarlett@boutique.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );

  // Cliente admin de Supabase
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  const today = new Date().toISOString().slice(0, 10);
  const in7Days = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const notifications: Array<{
    type: string;
    reference_id: string;
    title: string;
    body: string;
    url: string;
  }> = [];

  // 1. Créditos que vencen hoy
  const { data: dueToday } = await supabase
    .from("credits")
    .select("id, customer_name, balance")
    .eq("status", "active")
    .eq("due_date", today);

  (dueToday ?? []).forEach((c: any) => {
    notifications.push({
      type: "credit_due_today",
      reference_id: c.id,
      title: "Crédito vence hoy",
      body: `${c.customer_name} tiene un saldo de $${Number(c.balance).toFixed(2)} que vence hoy.`,
      url: "/creditos",
    });
  });

  // 2. Créditos vencidos (no notificados hoy)
  const { data: overdue } = await supabase
    .from("credits")
    .select("id, customer_name, balance, due_date")
    .eq("status", "active")
    .lt("due_date", today);

  (overdue ?? []).forEach((c: any) => {
    notifications.push({
      type: "credit_overdue",
      reference_id: c.id,
      title: "Crédito vencido",
      body: `${c.customer_name} debe $${Number(c.balance).toFixed(2)} desde el ${c.due_date}.`,
      url: "/creditos",
    });
  });

  // 3. Créditos que vencen en 7 días (recordatorio semanal)
  const { data: dueSoon } = await supabase
    .from("credits")
    .select("id, customer_name, balance, due_date")
    .eq("status", "active")
    .eq("due_date", in7Days);

  (dueSoon ?? []).forEach((c: any) => {
    notifications.push({
      type: "credit_due_soon",
      reference_id: c.id,
      title: "Crédito próximo a vencer",
      body: `${c.customer_name} debe $${Number(c.balance).toFixed(2)}. Vence en 7 días.`,
      url: "/creditos",
    });
  });

  // 4. Eventos de hoy
  const { data: events } = await supabase
    .from("calendar_events")
    .select("id, title, event_time")
    .eq("event_date", today)
    .eq("is_completed", false);

  (events ?? []).forEach((e: any) => {
    notifications.push({
      type: "event_today",
      reference_id: e.id,
      title: "Evento hoy",
      body: e.event_time ? `${e.title} a las ${e.event_time.slice(0, 5)}` : e.title,
      url: "/agenda",
    });
  });

  if (notifications.length === 0) {
    return NextResponse.json({ sent: 0, message: "Sin notificaciones pendientes" });
  }

  // Obtener suscripciones
  const { data: subs } = await supabase.from("push_subscriptions").select("*");

  if (!subs || subs.length === 0) {
    return NextResponse.json({ sent: 0, message: "Sin suscripciones" });
  }

  let sent = 0;
  const errors: string[] = [];

  for (const notif of notifications) {
    // Verificar si ya se envió hoy
    const { data: existing } = await supabase
      .from("notification_log")
      .select("id")
      .eq("type", notif.type)
      .eq("reference_id", notif.reference_id)
      .gte("sent_at", `${today}T00:00:00`)
      .maybeSingle();

    if (existing) continue; // Ya enviada hoy

    // Enviar a todas las suscripciones
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({
            title: notif.title,
            body: notif.body,
            url: notif.url,
            icon: "/icon-192.png",
          })
        );
        sent++;
      } catch (err: any) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          // Suscripción muerta, eliminar
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        } else {
          errors.push(`${sub.endpoint.slice(0, 30)}: ${err.message}`);
        }
      }
    }

    // Registrar envío
    await supabase.from("notification_log").insert({
      user_id: sub_user_id(subs),
      type: notif.type,
      reference_id: notif.reference_id,
    });
  }

  return NextResponse.json({
    sent,
    total: notifications.length,
    errors: errors.length > 0 ? errors : undefined,
  });
}

function sub_user_id(subs: any[]): string {
  return subs[0]?.user_id ?? "00000000-0000-0000-0000-000000000000";
}
