import type { CreditStatementData, CreditStatementItem, CreditStatementPayment } from "./credit-statement-types";

/**
 * Divide el comprobante en páginas físicas. No parte productos o pagos;
 * no reduce la escala de todo el documento por tener un historial largo.
 */
export type CreditStatementPage = {
  items: CreditStatementItem[];
  payments: CreditStatementPayment[];
  summary: boolean;
};

export function paginateCreditStatement(data: CreditStatementData): CreditStatementPage[] {
  const pages: CreditStatementPage[] = [{ items: [], payments: [], summary: false }];
  let used = 0;
  const capacity = () => pages.length === 1 ? 690 : 770;

  function newPage() {
    pages.push({ items: [], payments: [], summary: false });
    used = 0;
  }

  function addItem(item: CreditStatementItem) {
    const current = pages[pages.length - 1];
    const heading = current.items.length === 0 ? 62 : 0;
    const nameLines = Math.max(1, Math.ceil(item.product_name.length / 43));
    const variantLines = item.variant_description ? Math.ceil(item.variant_description.length / 58) : 0;
    const estimated = 81 + nameLines * 22 + variantLines * 17;
    if (current.items.length >= 5 || (used + heading + estimated > capacity() && used > 0)) {
      newPage();
    }
    const page = pages[pages.length - 1];
    if (!page.items.length) used += 62;
    page.items.push(item);
    used += estimated;
  }

  function addPayment(payment: CreditStatementPayment) {
    const current = pages[pages.length - 1];
    const heading = current.payments.length === 0 ? 62 : 0;
    const referenceLines = payment.reference ? Math.ceil(payment.reference.length / 65) : 0;
    const estimated = 61 + Math.min(referenceLines, 4) * 18;
    if (current.payments.length >= 9 || (used + heading + estimated > capacity() && used > 0)) {
      newPage();
    }
    const page = pages[pages.length - 1];
    if (!page.payments.length) used += 62;
    page.payments.push(payment);
    used += estimated;
  }

  data.items.forEach(addItem);
  data.payments.forEach(addPayment);

  if (used + 310 > capacity() && used > 0) newPage();
  pages[pages.length - 1].summary = true;

  return pages;
}
