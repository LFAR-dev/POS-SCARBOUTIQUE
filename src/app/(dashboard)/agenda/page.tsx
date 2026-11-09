import { createClient } from "@/lib/supabase/server";
import { AgendaClient } from "./agenda-client";

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const supabase = await createClient();

  const { data: events } = await supabase
    .from("calendar_events")
    .select("id, title, description, event_date, event_time, category, priority, reminder_minutes, is_completed, created_at")
    .order("event_date", { ascending: true })
    .order("event_time", { ascending: true, nullsFirst: true });

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <AgendaClient initial={events ?? []} />
      </div>
    </div>
  );
}
