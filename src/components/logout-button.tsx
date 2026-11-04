"use client";

import { LogOut } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { useTransition } from "react";

export function LogoutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      onClick={() => startTransition(() => logout())}
      disabled={isPending}
      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[#E8DFD3] bg-white text-[#82786E] hover:text-[#292725] hover:border-[#B69A67] text-sm transition-colors disabled:opacity-50"
    >
      <LogOut className="w-4 h-4" />
      Salir
    </button>
  );
}
