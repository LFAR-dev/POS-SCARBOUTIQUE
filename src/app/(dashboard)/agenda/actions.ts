"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const eventSchema = z.object({
  title: z.string().min(2, "Título requerido").max(120),
  description: z.string().max(500).optional(),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  event_time: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  category: z.enum(["purchase", "delivery", "appointment", "payment", "personal", "other"]),
  priority: z.enum(["low", "medium", "high"]),
  reminder_minutes: z.coerce.number().min(0).max(10080).default(0),
});

export async function createEvent(formData: FormData) {
  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    event_date: formData.get("event_date"),
    event_time: formData.get("event_time") || "",
    category: formData.get("category"),
    priority: formData.get("priority"),
    reminder_minutes: formData.get("reminder_minutes") || 0,
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { error } = await supabase.from("calendar_events").insert({
    user_id: user.id,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    event_date: parsed.data.event_date,
    event_time: parsed.data.event_time || null,
    category: parsed.data.category,
    priority: parsed.data.priority,
    reminder_minutes: parsed.data.reminder_minutes,
  });

  if (error) return { error: error.message };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { success: true };
}

export async function updateEvent(id: string, formData: FormData) {
  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    event_date: formData.get("event_date"),
    event_time: formData.get("event_time") || "",
    category: formData.get("category"),
    priority: formData.get("priority"),
    reminder_minutes: formData.get("reminder_minutes") || 0,
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();

  const { error } = await supabase
    .from("calendar_events")
    .update({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      event_date: parsed.data.event_date,
      event_time: parsed.data.event_time || null,
      category: parsed.data.category,
      priority: parsed.data.priority,
      reminder_minutes: parsed.data.reminder_minutes,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { success: true };
}

export async function toggleEventComplete(id: string, isCompleted: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("calendar_events")
    .update({ is_completed: !isCompleted })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { success: true };
}

export async function deleteEvent(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("calendar_events").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { success: true };
}
