import { Users } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function ClientesPage() {
  return (
    <ComingSoon
      icon={Users}
      title="Clientes"
      description="La gestión de clientes frecuentes y su historial de compras estará disponible muy pronto."
    />
  );
}
