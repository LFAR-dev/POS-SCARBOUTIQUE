import { Wallet } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function CajaPage() {
  return (
    <ComingSoon
      icon={Wallet}
      title="Caja"
      description="La apertura y cierre de jornada con corte de caja estará disponible muy pronto."
    />
  );
}
