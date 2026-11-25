/** Datos de solo lectura para la imagen del estado de cuenta de créditos. */
export type CreditStatementItem = {
  id: string;
  product_name: string;
  variant_description: string | null;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
  folio: string;
};

export type CreditStatementPayment = {
  id: string;
  amount: number;
  method: string;
  reference: string | null;
  created_at: string;
};

export type CreditStatementData = {
  customer: {
    id: string;
    full_name: string;
    phone: string | null;
  };
  settings: {
    business_name: string;
    tagline: string | null;
    logo_url: string | null;
    ticket_show_logo: boolean;
    whatsapp_phone: string | null;
  };
  scope: "active" | "paid";
  folios: string[];
  opened_at: string;
  due_date: string | null;
  issued_at: string;
  subtotal: number;
  discount: number;
  total: number;
  deposit: number;
  paid: number;
  balance: number;
  items: CreditStatementItem[];
  payments: CreditStatementPayment[];
};
