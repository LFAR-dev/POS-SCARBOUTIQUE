"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  Users,
  Wallet,
  BarChart3,
  Settings,
  Menu,
  X,
  LogOut,
  Bookmark,
  CreditCard,
  CalendarDays,
} from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { HelpScarlett } from "@/components/help-scarlett";

const nav = [
  { href: "/", label: "Inicio", icon: LayoutDashboard },
  { href: "/pos", label: "Punto de venta", icon: ShoppingCart },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/categorias", label: "Categorías", icon: Tags },
  { href: "/apartados", label: "Apartados", icon: Bookmark },
  { href: "/creditos", label: "Créditos", icon: CreditCard },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/caja", label: "Caja", icon: Wallet },
  { href: "/reportes", label: "Reportes", icon: BarChart3 },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];

type Props = {
  children: React.ReactNode;
  userEmail: string;
  userName: string;
};

export function DashboardShell({ children, userEmail, userName }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const NavItems = ({ onClick }: { onClick?: () => void }) => (
    <>
      {nav.map((item) => {
        const isActive =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClick}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? "bg-[#B69A67] text-white"
                : "text-[#82786E] hover:text-[#292725] hover:bg-[#F0EBE3]"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </>
  );

  return (
    <div className="min-h-dvh bg-[#F8F6F2] flex">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-[#E8DFD3]">
        <div className="p-6 border-b border-[#E8DFD3]">
          <h1 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Scarlett Boutique
          </h1>
          <p className="text-[10px] tracking-[0.3em] text-[#B69A67] uppercase mt-1">
            My Style
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <NavItems />
        </nav>

        <div className="p-3 border-t border-[#E8DFD3]">
          <div className="px-3 py-2 mb-2">
            <p className="text-xs font-medium text-[#292725] truncate">{userName}</p>
            <p className="text-[10px] text-[#82786E] truncate">{userEmail}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div
            className="absolute inset-0 bg-[#292725]/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[80vw] h-full bg-white border-r border-[#E8DFD3] flex flex-col">
            <div className="p-5 border-b border-[#E8DFD3] flex items-center justify-between">
              <div>
                <h1 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
                  Scarlett Boutique
                </h1>
                <p className="text-[10px] tracking-[0.3em] text-[#B69A67] uppercase mt-0.5">
                  My Style
                </p>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F0EBE3]"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5 text-[#82786E]" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              <NavItems onClick={() => setMobileOpen(false)} />
            </nav>
            <div className="p-3 border-t border-[#E8DFD3]">
              <form action={logout}>
                <button
                  type="submit"
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar sesión
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-14 bg-white border-b border-[#E8DFD3] flex items-center justify-between px-4 shrink-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg hover:bg-[#F0EBE3]"
            aria-label="Abrir menú"
          >
            <Menu className="w-5 h-5 text-[#82786E]" />
          </button>
          <h1 className="font-[family-name:var(--font-playfair)] text-base text-[#292725]">
            Scarlett Boutique
          </h1>
          <div className="w-9" />
        </header>

        <main className="flex-1 min-w-0 max-w-[1400px] mx-auto w-full">{children}</main>
      </div>
      <HelpScarlett />
    </div>
  );
}
