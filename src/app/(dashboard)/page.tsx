import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Package, Tags, ShoppingCart, Wallet, BarChart3, Users, CreditCard, CalendarDays } from "lucide-react";
import { PushManager } from "@/components/push-manager";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user?.id)
    .single();

  const quickLinks = [
    { href: "/pos", label: "Punto de venta", icon: ShoppingCart, desc: "Registrar una venta" },
    { href: "/productos", label: "Productos", icon: Package, desc: "Ver inventario" },
    { href: "/categorias", label: "Categorías", icon: Tags, desc: "Organizar catálogo" },
    { href: "/apartados", label: "Apartados", icon: Package, desc: "Reservas con anticipo" },
    { href: "/creditos", label: "Créditos", icon: CreditCard, desc: "Cuentas por cobrar" },
    { href: "/agenda", label: "Agenda", icon: CalendarDays, desc: "Eventos y recordatorios" },
    { href: "/clientes", label: "Clientes", icon: Users, desc: "Historial y saldos" },
    { href: "/caja", label: "Caja", icon: Wallet, desc: "Abrir jornada" },
    { href: "/reportes", label: "Reportes", icon: BarChart3, desc: "Ver reportes" },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Bienvenida, {profile?.full_name?.split(" ")[0] ?? "Usuario"}
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Panel de administración de la boutique
          </p>
        </div>

        <div className="mb-6">
          <PushManager />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="group p-5 bg-white rounded-xl border border-[#E8DFD3] hover:border-[#B69A67] transition-colors"
              >
                <Icon className="w-6 h-6 text-[#B69A67] mb-3" />
                <p className="font-medium text-[#292725]">{link.label}</p>
                <p className="text-xs text-[#82786E] mt-1">{link.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
