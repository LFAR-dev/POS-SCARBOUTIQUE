import { ShoppingCart } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function PosPage() {
  return (
    <ComingSoon
      icon={ShoppingCart}
      title="Punto de venta"
      description="El módulo de ventas con escáner QR, carrito y cobro estará disponible muy pronto."
    />
  );
}
