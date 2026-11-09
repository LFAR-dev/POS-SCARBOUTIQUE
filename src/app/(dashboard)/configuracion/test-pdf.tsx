"use client";

import { Download } from "lucide-react";
import jsPDF from "jspdf";

export function TestPDF() {
  function handleTest() {
    const doc = new jsPDF({ unit: "mm", format: [58, 200] });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(41, 39, 37);
    doc.text("PRUEBA DE PDF", 29, 20, { align: "center" });
    doc.setFontSize(10);
    doc.text("Si ves este texto, jsPDF funciona.", 29, 30, { align: "center" });
    doc.text("TOTAL: $1,210.00", 29, 40, { align: "center" });
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "test.pdf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return (
    <button
      onClick={handleTest}
      className="h-10 px-4 rounded-lg bg-red-500 text-white text-sm"
    >
      <Download className="w-4 h-4 inline mr-2" />
      Probar PDF simple
    </button>
  );
}
