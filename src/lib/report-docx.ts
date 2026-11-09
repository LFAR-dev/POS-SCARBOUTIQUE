import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  HeadingLevel,
  Header,
  Footer,
  PageNumber,
  ShadingType,
  ImageRun,
  TabStopType,
  TabStopPosition,
} from "docx";

const ACCENT = "B69A67";
const DARK = "292725";
const MUTED = "82786E";
const LIGHT_BG = "F8F6F2";
const TERRA = "C67B5C";
const SALVIA = "7D8F6B";

const METHOD_LABELS: Record<string, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  other: "Otro",
};

type ReportData = {
  business: {
    name: string;
    tagline?: string | null;
    address?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    rfc?: string | null;
    logoUrl?: string | null;
  };
  period: { from: string; to: string };
  generatedAt: string;
  totals: {
    sales: number;
    cash: number;
    card: number;
    transfer: number;
    other: number;
    total: number;
  };
  totalCost: number;
  grossProfit: number;
  expensesTotal: number;
  netProfit: number;
  creditTotal: number;
  layawayTotal: number;
  totalCollected: number;
  saleCount: number;
  topProducts: Array<{ name: string; qty: number; total: number }>;
  sales: Array<{
    folio: string;
    created_at: string;
    total: number;
    items: Array<{
      product_name: string;
      variant_description: string | null;
      sku: string;
      quantity: number;
      unit_price: number;
      line_total: number;
    }>;
    payments: Array<{ method: string; amount: number; cash_received: number | null; change_given: number | null }>;
  }>;
  creditPayments: Array<{
    id: string;
    amount: number;
    method: string;
    reference: string | null;
    created_at: string;
    credits?: { folio: string; customer_name: string; customer_phone: string | null };
  }>;
  layawayPayments: Array<{
    id: string;
    amount: number;
    method: string;
    reference: string | null;
    created_at: string;
    layaways?: { folio: string; customer_name: string; customer_phone: string | null };
  }>;
  expenses: Array<{
    id: string;
    concept: string;
    amount: number;
    date: string;
    method: string;
  }>;
};

// Helpers
function money(n: number): string {
  return `$${Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDateShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function headerCell(text: string): TableCell {
  return new TableCell({
    shading: { type: ShadingType.CLEAR, fill: ACCENT },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text, bold: true, color: "FFFFFF", size: 18 }),
        ],
      }),
    ],
  });
}

function cell(
  text: string,
  opts: { align?: (typeof AlignmentType)[keyof typeof AlignmentType]; bold?: boolean; color?: string } = {}
): TableCell {
  return new TableCell({
    children: [
      new Paragraph({
        alignment: opts.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: opts.bold ?? false,
            color: opts.color ?? DARK,
            size: 18,
          }),
        ],
      }),
    ],
  });
}

function sectionTitle(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 400, after: 200 },
    children: [
      new TextRun({
        text: text.toUpperCase(),
        bold: true,
        color: ACCENT,
        size: 22,
        characterSpacing: 60,
      }),
    ],
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 6 },
    },
  });
}

function body(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 20, color: DARK })],
    spacing: { after: 120 },
  });
}

function muted(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 16, color: MUTED, italics: true })],
    spacing: { after: 200 },
  });
}

async function fetchImageData(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

// Bloque de gráfico de barras horizontal usando tablas
function barChart(products: Array<{ name: string; qty: number; total: number }>): Table {
  const maxQty = Math.max(...products.map((p) => p.qty), 1);
  const rows: TableRow[] = [];

  rows.push(
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: ACCENT },
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: "Producto", bold: true, color: "FFFFFF", size: 18 }),
              ],
            }),
          ],
        }),
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: ACCENT },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: "Cantidad", bold: true, color: "FFFFFF", size: 18 }),
              ],
            }),
          ],
        }),
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: ACCENT },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: "Ventas", bold: true, color: "FFFFFF", size: 18 }),
              ],
            }),
          ],
        }),
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: ACCENT },
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: "Grafico", bold: true, color: "FFFFFF", size: 18 }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  products.forEach((p, i) => {
    const barBlocks = Math.round((p.qty / maxQty) * 20);
    const barText = "█".repeat(barBlocks).padEnd(20, "░");
    const bg = i % 2 === 0 ? "FFFFFF" : LIGHT_BG;

    rows.push(
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: bg },
            children: [new Paragraph({ children: [new TextRun({ text: p.name, size: 18, color: DARK })] })],
          }),
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: bg },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: String(p.qty), size: 18, color: DARK })],
              }),
            ],
          }),
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: bg },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: money(p.total), size: 18, bold: true, color: DARK }),
                ],
              }),
            ],
          }),
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: bg },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: barText, color: ACCENT, size: 16, font: "Courier New" }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}

export async function generateReportDocx(data: ReportData): Promise<Blob> {
  // Intentar cargar el logo
  let logoBuffer: ArrayBuffer | null = null;
  if (data.business.logoUrl) {
    logoBuffer = await fetchImageData(data.business.logoUrl);
  }

  const children: any[] = [];

  // ============ PORTADA ============
  if (logoBuffer) {
    try {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 400, after: 200 },
          children: [
            new ImageRun({
              data: logoBuffer,
              transformation: { width: 120, height: 120 },
              type: "png",
            }),
          ],
        })
      );
    } catch {}
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: data.business.name.toUpperCase(),
          bold: true,
          size: 36,
          color: DARK,
        }),
      ],
    })
  );

  if (data.business.tagline) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: data.business.tagline.toUpperCase(),
            size: 18,
            color: ACCENT,
            characterSpacing: 100,
          }),
        ],
      })
    );
  }

  const contactParts: string[] = [];
  if (data.business.address) contactParts.push(data.business.address);
  if (data.business.phone) contactParts.push(`Tel: ${data.business.phone}`);
  if (data.business.whatsapp) contactParts.push(`WhatsApp: ${data.business.whatsapp}`);
  if (data.business.email) contactParts.push(data.business.email);
  if (data.business.rfc) contactParts.push(`RFC: ${data.business.rfc}`);

  if (contactParts.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 300 },
        children: [
          new TextRun({
            text: contactParts.join(" · "),
            size: 16,
            color: MUTED,
          }),
        ],
      })
    );
  }

  // Título del reporte
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 600, after: 100 },
      children: [
        new TextRun({
          text: "REPORTE FINANCIERO",
          bold: true,
          size: 32,
          color: ACCENT,
          characterSpacing: 120,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: `${fmtDateShort(data.period.from)} — ${fmtDateShort(data.period.to)}`,
          size: 22,
          color: DARK,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: `Generado el ${data.generatedAt}`,
          size: 16,
          color: MUTED,
          italics: true,
        }),
      ],
    })
  );

  // ============ RESUMEN EJECUTIVO ============
  children.push(sectionTitle("Resumen ejecutivo"));

  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          headerCell("Concepto"),
          headerCell("Monto"),
        ],
      }),
      new TableRow({
        children: [
          cell("Ventas netas"),
          cell(money(data.totals.sales), { align: AlignmentType.RIGHT, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell(`Cantidad de ventas`),
          cell(String(data.saleCount), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("Costo de mercancia vendida"),
          cell(money(data.totalCost), { align: AlignmentType.RIGHT, color: TERRA }),
        ],
      }),
      new TableRow({
        children: [
          cell("Ganancia bruta", { bold: true }),
          cell(money(data.grossProfit), { align: AlignmentType.RIGHT, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell("Gastos registrados"),
          cell(money(data.expensesTotal), { align: AlignmentType.RIGHT, color: TERRA }),
        ],
      }),
      new TableRow({
        children: [
          cell("UTILIDAD NETA", { bold: true }),
          cell(money(data.netProfit), {
            align: AlignmentType.RIGHT,
            bold: true,
            color: data.netProfit >= 0 ? SALVIA : TERRA,
          }),
        ],
      }),
    ],
  });

  children.push(summaryTable);

  // ============ COBROS POR MÉTODO ============
  children.push(sectionTitle("Cobros por metodo"));

  const paymentsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [headerCell("Metodo"), headerCell("Monto")],
      }),
      new TableRow({
        children: [
          cell("Efectivo"),
          cell(money(data.totals.cash), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("Tarjeta"),
          cell(money(data.totals.card), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("Transferencia"),
          cell(money(data.totals.transfer), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("Otro"),
          cell(money(data.totals.other), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("Ventas cobradas", { bold: true }),
          cell(money(data.totals.total), { align: AlignmentType.RIGHT, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell("Abonos de creditos"),
          cell(money(data.creditTotal), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("Abonos de apartados"),
          cell(money(data.layawayTotal), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          cell("COBROS TOTALES", { bold: true }),
          cell(money(data.totalCollected), { align: AlignmentType.RIGHT, bold: true, color: ACCENT }),
        ],
      }),
    ],
  });

  children.push(paymentsTable);

  // ============ PRODUCTOS MÁS VENDIDOS ============
  if (data.topProducts.length > 0) {
    children.push(sectionTitle("Productos mas vendidos"));
    children.push(barChart(data.topProducts));
  }

  // ============ DETALLE DE VENTAS ============
  if (data.sales.length > 0) {
    children.push(sectionTitle(`Detalle de ventas (${data.sales.length})`));

    data.sales.forEach((sale, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 200, after: 100 },
          children: [
            new TextRun({
              text: `${idx + 1}. Folio ${sale.folio}`,
              bold: true,
              size: 20,
              color: DARK,
            }),
            new TextRun({
              text: `   ${fmtDate(sale.created_at)}`,
              size: 16,
              color: MUTED,
            }),
          ],
        })
      );

      const itemRows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: LIGHT_BG },
              children: [new Paragraph({ children: [new TextRun({ text: "Producto", bold: true, size: 16, color: MUTED })] })],
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: LIGHT_BG },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Cant.", bold: true, size: 16, color: MUTED })] })],
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: LIGHT_BG },
              children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "P. unit.", bold: true, size: 16, color: MUTED })] })],
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: LIGHT_BG },
              children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Importe", bold: true, size: 16, color: MUTED })] })],
            }),
          ],
        }),
      ];

      sale.items.forEach((it) => {
        itemRows.push(
          new TableRow({
            children: [
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: it.product_name, size: 16, color: DARK }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `${it.variant_description ?? ""}${it.variant_description ? " · " : ""}${it.sku}`,
                        size: 14,
                        color: MUTED,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: String(it.quantity), size: 16 })],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [new TextRun({ text: money(it.unit_price), size: 16 })],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({ text: money(it.line_total), size: 16, bold: true }),
                    ],
                  }),
                ],
              }),
            ],
          })
        );
      });

      const paymentText = sale.payments
        .map((p) => `${METHOD_LABELS[p.method] ?? p.method}: ${money(p.amount)}${p.change_given ? ` (cambio ${money(p.change_given)})` : ""}`)
        .join(" · ");

      itemRows.push(
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 3,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({ text: "Total de la venta:", bold: true, size: 16 }),
                  ],
                }),
              ],
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: LIGHT_BG },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: money(sale.total),
                      bold: true,
                      size: 18,
                      color: ACCENT,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: itemRows,
        })
      );

      children.push(
        new Paragraph({
          spacing: { before: 60, after: 200 },
          children: [
            new TextRun({ text: `Pago: ${paymentText}`, size: 14, color: MUTED, italics: true }),
          ],
        })
      );
    });
  }

  // ============ ABONOS A CRÉDITOS ============
  if (data.creditPayments.length > 0) {
    children.push(sectionTitle(`Abonos a creditos (${data.creditPayments.length})`));

    const creditRows: TableRow[] = [
      new TableRow({
        children: [
          headerCell("Fecha"),
          headerCell("Cliente"),
          headerCell("Folio"),
          headerCell("Metodo"),
          headerCell("Monto"),
        ],
      }),
    ];

    data.creditPayments.forEach((p) => {
      creditRows.push(
        new TableRow({
          children: [
            cell(fmtDate(p.created_at)),
            cell(p.credits?.customer_name ?? "—"),
            cell(p.credits?.folio ?? "—"),
            cell(METHOD_LABELS[p.method] ?? p.method),
            cell(money(p.amount), { align: AlignmentType.RIGHT, bold: true }),
          ],
        })
      );
    });

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: creditRows,
      })
    );
  }

  // ============ ABONOS A APARTADOS ============
  if (data.layawayPayments.length > 0) {
    children.push(sectionTitle(`Abonos a apartados (${data.layawayPayments.length})`));

    const layawayRows: TableRow[] = [
      new TableRow({
        children: [
          headerCell("Fecha"),
          headerCell("Cliente"),
          headerCell("Folio"),
          headerCell("Metodo"),
          headerCell("Monto"),
        ],
      }),
    ];

    data.layawayPayments.forEach((p) => {
      layawayRows.push(
        new TableRow({
          children: [
            cell(fmtDate(p.created_at)),
            cell(p.layaways?.customer_name ?? "—"),
            cell(p.layaways?.folio ?? "—"),
            cell(METHOD_LABELS[p.method] ?? p.method),
            cell(money(p.amount), { align: AlignmentType.RIGHT, bold: true }),
          ],
        })
      );
    });

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: layawayRows,
      })
    );
  }

  // ============ GASTOS ============
  if (data.expenses.length > 0) {
    children.push(sectionTitle(`Gastos (${data.expenses.length})`));

    const expenseRows: TableRow[] = [
      new TableRow({
        children: [
          headerCell("Fecha"),
          headerCell("Concepto"),
          headerCell("Metodo"),
          headerCell("Monto"),
        ],
      }),
    ];

    data.expenses.forEach((e) => {
      expenseRows.push(
        new TableRow({
          children: [
            cell(fmtDateShort(e.date)),
            cell(e.concept),
            cell(METHOD_LABELS[e.method] ?? e.method ?? "—"),
            cell(money(e.amount), { align: AlignmentType.RIGHT, color: TERRA }),
          ],
        })
      );
    });

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: expenseRows,
      })
    );
  }

  // ============ PIE ============
  children.push(
    new Paragraph({
      spacing: { before: 600, after: 200 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "— Fin del reporte —",
          size: 14,
          color: MUTED,
          italics: true,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `${data.business.name} · Reporte generado automaticamente`,
          size: 12,
          color: MUTED,
        }),
      ],
    })
  );

  const doc = new Document({
    creator: data.business.name,
    title: `Reporte financiero ${data.period.from} - ${data.period.to}`,
    description: `Reporte generado el ${data.generatedAt}`,
    styles: {
      default: {
        document: {
          run: { font: "Calibri", size: 20 },
          paragraph: { spacing: { line: 276 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: data.business.name,
                    size: 16,
                    color: MUTED,
                    italics: true,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: ["Pagina ", PageNumber.CURRENT, " de ", PageNumber.TOTAL_PAGES],
                    size: 14,
                    color: MUTED,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return await Packer.toBlob(doc);
}

export function downloadDocx(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
