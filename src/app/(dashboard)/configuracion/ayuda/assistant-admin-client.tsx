"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle, Archive, BotMessageSquare, CheckCircle2, CircleDollarSign,
  ClipboardList, LockKeyhole, Loader2, MessageSquareText, PackagePlus, Save, ShieldCheck,
  ShieldAlert, SlidersHorizontal, Sparkles,
} from "lucide-react";
import {
  confirmAdminCreditAdjustment,
  confirmAdminProductArchive,
  saveAssistantPreferences,
  updateAssistantReport,
  type HelpReport,
  type HelpSettings,
} from "./actions";

type CreditOption = {
  id:string; folio:string; customer_name:string; balance:number; paid:number; total:number; status:string;
};
type ProductOption = {id:string;name:string;is_active:boolean};
type AuditRow = {id:string;action_type:string;reason:string;created_at:string};
type Props = {
  isAdmin:boolean;
  aiKeyAvailable:boolean;
  settings:HelpSettings;
  reports:HelpReport[];
  credits:CreditOption[];
  products:ProductOption[];
  recentAudit:AuditRow[];
  usedToday:number;
  usedMonth:number;
};
const money=(n:number)=>new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"}).format(Number(n)||0);
const date=(d:string)=>new Date(d).toLocaleString("es-MX",{dateStyle:"medium",timeStyle:"short"});
const buttonBase="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";

function SwitchRow({ label, description, checked, disabled, onChange }: {
  label:string;description:string;checked:boolean;disabled?:boolean;onChange:(v:boolean)=>void;
}) {
  return (
    <label className={"flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-[#E8DFD3] p-3.5 " + (disabled?"opacity-55":"")}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[#292725]">{label}</span>
        <span className="mt-1 block text-xs leading-relaxed text-[#82786E]">{description}</span>
      </span>
      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#B69A67]"
        checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)} />
    </label>
  );
}

function ReportRow({ report, isAdmin }: { report:HelpReport; isAdmin:boolean }) {
  const [status,setStatus]=useState(report.status);
  const [note,setNote]=useState(report.developer_notes||"");
  const [busy,start]=useTransition();
  const [message,setMessage]=useState("");
  const [failure,setFailure]=useState("");
  const labels:Record<string,string>={issue:"Problema",improvement:"Mejora",question:"Pregunta"};
  const statuses:Record<string,string>={new:"Nuevo",reviewing:"En revisión",resolved:"Resuelto"};
  return (
    <article className="rounded-xl border border-[#E8DFD3] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B69A67]">{labels[report.kind]}</p>
          <h3 className="mt-1 break-words text-sm font-semibold text-[#292725]">{report.title}</h3>
        </div>
        <span className="rounded-full bg-[#F0EBE3] px-2.5 py-1 text-xs font-medium text-[#786D62]">{statuses[status]}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#655B51]">{report.description}</p>
      <p className="mt-3 text-[11px] text-[#82786E]">{date(report.created_at)} · Folio {report.id.slice(0,8).toUpperCase()}</p>
      {isAdmin ? (
        <div className="mt-4 grid gap-2 border-t border-[#E8DFD3] pt-4">
          <div className="grid gap-2 sm:grid-cols-[145px_1fr]">
            <select aria-label="Estado del reporte" value={status}
              onChange={e=>setStatus(e.target.value as HelpReport["status"])}
              className="min-h-10 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] p-2 text-xs text-[#292725]">
              <option value="new">Nuevo</option>
              <option value="reviewing">En revisión</option>
              <option value="resolved">Resuelto</option>
            </select>
            <input type="text" aria-label="Nota para el reporte" value={note} maxLength={2000}
              onChange={e=>setNote(e.target.value)}
              placeholder="Nota y siguiente paso…"
              className="min-h-10 min-w-0 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] p-2 text-xs text-[#292725]" />
          </div>
          <button type="button" disabled={busy}
            className={buttonBase+" w-fit border border-[#D9CCB8] bg-white text-[#8C7049]"}
            onClick={()=>start(async()=>{
              setMessage("");setFailure("");
              const result=await updateAssistantReport({id:report.id,status,note});
              if(result.error)setFailure(result.error);
              else setMessage("Reporte actualizado");
            })}>
            {busy?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>}
            Guardar seguimiento
          </button>
          {message&&<p className="text-xs text-[#536D48]">{message}</p>}
          {failure&&<p className="text-xs text-[#B45243]">{failure}</p>}
        </div>
      ) : report.developer_notes ? (
        <p className="mt-3 rounded-lg bg-[#F0EBE3] p-3 text-xs text-[#655B51]">
          Respuesta de administración: {report.developer_notes}
        </p>
      ) : null}
    </article>
  );
}

export function AssistantAdminClient({
  isAdmin,aiKeyAvailable,settings,reports,credits,products,recentAudit,usedToday,usedMonth,
}:Props) {
  const [values,setValues]=useState<HelpSettings>(settings);
  const [saving,startSaving]=useTransition();
  const [saveResult,setSaveResult]=useState("");
  const [saveError,setSaveError]=useState("");

  const [selectedCreditId,setSelectedCreditId]=useState("");
  const [newBalance,setNewBalance]=useState("");
  const [creditReason,setCreditReason]=useState("");
  const [creditConfirmation,setCreditConfirmation]=useState("");
  const [creditPreview,setCreditPreview]=useState(false);
  const [creditBusy,startCredit]=useTransition();
  const [creditStatus,setCreditStatus]=useState("");

  const [selectedProductId,setSelectedProductId]=useState("");
  const [productReason,setProductReason]=useState("");
  const [productConfirmation,setProductConfirmation]=useState("");
  const [productPreview,setProductPreview]=useState(false);
  const [productBusy,startProduct]=useTransition();
  const [productStatus,setProductStatus]=useState("");

  const credit=credits.find(c=>c.id===selectedCreditId);
  const product=products.find(p=>p.id===selectedProductId);
  const numericBalance=Number(newBalance);
  const validAmount=newBalance.trim()!==""&&Number.isFinite(numericBalance)&&numericBalance>=0
    && Math.abs(numericBalance*100-Math.round(numericBalance*100))<0.00001&&credit?.balance!==numericBalance;

  function update<K extends keyof HelpSettings>(key:K,value:HelpSettings[K]) {
    setValues(old=>({...old,[key]:value}));
  }
  function savePreferences() {
    setSaveError("");setSaveResult("");
    startSaving(async()=>{
      const result=await saveAssistantPreferences(values);
      if(result.error)setSaveError(result.error);
      else setSaveResult("Configuración guardada. Los permisos quedan sujetos a verificación administrativa.");
    });
  }

  return (
    <div className="space-y-7">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E8DFD3] bg-white p-4">
          <MessageSquareText className="mb-2 h-5 w-5 text-[#B69A67]" />
          <p className="text-xs text-[#82786E]">Reportes visibles</p>
          <p className="mt-1 text-2xl font-bold text-[#292725]">{reports.length}</p>
        </div>
        <div className="rounded-xl border border-[#E8DFD3] bg-white p-4">
          <BotMessageSquare className="mb-2 h-5 w-5 text-[#B69A67]" />
          <p className="text-xs text-[#82786E]">Modo actual</p>
          <p className="mt-1 text-sm font-bold text-[#292725]">
            {settings.ai_enabled&&aiKeyAvailable?"IA disponible":"Guía del sistema"}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8DFD3] bg-white p-4">
          <ShieldCheck className="mb-2 h-5 w-5 text-[#B69A67]" />
          <p className="text-xs text-[#82786E]">Permisos financieros</p>
          <p className="mt-1 text-sm font-bold text-[#292725]">
            {settings.allow_credit_adjustment?"Administrados":"Desactivados"}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-[#E8DFD3] bg-white p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-[#B69A67]" />
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">Configuración del asistente</h2>
        </div>
        {!aiKeyAvailable && (
          <p className="mb-3 rounded-lg border border-[#E8DFD3] bg-[#FAF8F4] p-3 text-xs leading-relaxed text-[#786D62]">
            <AlertTriangle className="mr-1 inline h-4 w-4" />
            No se detectó una clave OPENAI_API_KEY en el entorno actual.
            Ayuda Scarlett ofrece una guía local gratuita hasta que se configure
            la clave privada en Vercel (nunca en el navegador).
          </p>
        )}
        <div className="space-y-2">
          <SwitchRow label="Chat con inteligencia artificial"
            description="Activa las respuestas con OpenAI únicamente cuando exista una clave API en el servidor. Nunca controla datos directamente."
            checked={values.ai_enabled} disabled={!isAdmin||!aiKeyAvailable}
            onChange={v=>update("ai_enabled",v)} />
          <SwitchRow label="Ayuda por voz"
            description="Lectura de respuestas y dictado del navegador cuando el dispositivo lo soporte; puedes desactivarlo."
            checked={values.voice_enabled} disabled={!isAdmin}
            onChange={v=>update("voice_enabled",v)} />
          <SwitchRow label="Buzón de reportes y mejoras"
            description="La dueña podrá enviar incidencias, dudas y propuestas al panel de administración."
            checked={values.reports_enabled} disabled={!isAdmin}
            onChange={v=>update("reports_enabled",v)} />
          <SwitchRow label="Permitir ajustes administrativos de créditos"
            description="Cambia el total/saldo contablemente, conserva pagos y añade auditoría. Solo administradora, con motivo y confirmación literal."
            checked={values.allow_credit_adjustment} disabled={!isAdmin}
            onChange={v=>update("allow_credit_adjustment",v)} />
          <SwitchRow label="Permitir archivar productos"
            description="Retira productos y variantes de nuevas ventas sin borrar historial ni modificar el stock histórico. Requiere confirmación."
            checked={values.allow_product_archive} disabled={!isAdmin}
            onChange={v=>update("allow_product_archive",v)} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-[#786D62]">
            Preguntas IA máximas por día
            <input type="number" min={1} max={200} value={values.daily_question_limit}
              disabled={!isAdmin} onChange={e=>update("daily_question_limit",Number(e.target.value))}
              className="mt-1 block h-11 w-full rounded-lg border border-[#E8DFD3] p-3 text-sm text-[#292725] disabled:opacity-50" />
          </label>
          <label className="text-xs font-semibold text-[#786D62]">
            Preguntas IA máximas por mes
            <input type="number" min={1} max={5000} value={values.monthly_question_limit}
              disabled={!isAdmin} onChange={e=>update("monthly_question_limit",Number(e.target.value))}
              className="mt-1 block h-11 w-full rounded-lg border border-[#E8DFD3] p-3 text-sm text-[#292725] disabled:opacity-50" />
          </label>
        </div>
        <label className="mt-3 block text-xs font-semibold text-[#786D62]">
          Máximo de tokens de respuesta por consulta
          <select value={values.max_output_tokens} disabled={!isAdmin}
            onChange={e=>update("max_output_tokens",Number(e.target.value))}
            className="mt-1 block h-11 w-full rounded-lg border border-[#E8DFD3] bg-white p-3 text-sm text-[#292725] disabled:opacity-50">
            <option value={180}>Muy económico · 180 tokens</option>
            <option value={250}>Equilibrado · 250 tokens</option>
            <option value={350}>Más detallado · 350 tokens</option>
            <option value={450}>Máximo permitido · 450 tokens</option>
          </select>
        </label>
        <p className="mt-2 text-xs leading-relaxed text-[#82786E]">
          La memoria privada recuerda respuestas y reutiliza preguntas repetidas sin llamar a la IA.
          Las preguntas frecuentes usan una guía gratuita. Solo las dudas nuevas o complejas
          consumen consultas de IA cuando está activada.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-[#82786E]">
          Los límites de preguntas reducen el riesgo de gastos inesperados, pero
          no constituyen un presupuesto monetario exacto. Para un tope de dinero,
          configura también las alertas y límites de gasto de tu cuenta OpenAI.
        </p>
        {isAdmin&&<p className="mt-2 text-xs text-[#82786E]">
          Preguntas registradas: hoy {usedToday} · últimos 31 días {usedMonth}.
        </p>}
        {saveResult&&<p role="status" className="mt-3 text-xs text-[#536D48]">{saveResult}</p>}
        {saveError&&<p role="alert" className="mt-3 text-xs text-[#A34E3B]">{saveError}</p>}
        <button type="button" onClick={savePreferences} disabled={!isAdmin||saving}
          className={buttonBase+" mt-4 w-full bg-[#B69A67] text-white"}>
          {saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} Guardar permisos y límites
        </button>
      </section>

      {isAdmin && (
        <section className="rounded-2xl border border-[#E8DFD3] bg-white p-4 sm:p-6">
          <div className="mb-2 flex items-center gap-2">
            <LockKeyhole className="h-5 w-5 text-[#B69A67]" />
            <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">Operaciones sensibles</h2>
          </div>
          <p className="mb-5 text-xs leading-relaxed text-[#82786E]">
            Las operaciones son manuales y están separadas del chat. Ninguna respuesta de IA
            puede ejecutar ajustes. Revisa la vista previa, las consecuencias
            y confirma escribiendo la frase exacta.
          </p>
          <Link href="/productos" className="mb-5 flex min-h-12 items-center justify-between gap-3 rounded-xl border border-[#D9CCB8] bg-[#FAF8F5] px-4 py-3 text-xs text-[#292725] transition-colors hover:border-[#B69A67]">
            <span className="flex items-center gap-2 font-semibold">
              <PackagePlus className="h-5 w-5 text-[#8C7049]" />
              Dar de alta un producto
            </span>
            <span className="text-right text-[11px] text-[#82786E]">Abrir Productos para crear con el formulario del POS</span>
          </Link>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292725]">
                <CircleDollarSign className="h-4 w-4 text-[#B69A67]" /> Corregir saldo de un crédito
              </h3>
              <label className="block text-xs text-[#786D62]">Cuenta
                <select value={selectedCreditId}
                  onChange={e=>{setSelectedCreditId(e.target.value);setCreditPreview(false);setCreditStatus("");}}
                  className="mt-1 block w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-xs">
                  <option value="">Seleccionar crédito</option>
                  {credits.map(c=><option key={c.id} value={c.id}>{c.folio} · {c.customer_name} · {money(c.balance)}</option>)}
                </select>
              </label>
              <label className="block text-xs text-[#786D62]">Nuevo saldo exacto
                <input type="number" min="0" step="0.01" value={newBalance}
                  onChange={e=>{setNewBalance(e.target.value);setCreditPreview(false);}}
                  className="mt-1 block h-10 w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-sm" />
              </label>
              <label className="block text-xs text-[#786D62]">Motivo de la corrección
                <textarea value={creditReason} onChange={e=>{setCreditReason(e.target.value);setCreditPreview(false);}}
                  rows={2} maxLength={500} placeholder="Explica la corrección y la evidencia"
                  className="mt-1 block w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-xs" />
              </label>
              <button type="button" disabled={!values.allow_credit_adjustment||!credit||!validAmount||creditReason.trim().length<10}
                onClick={()=>{setCreditPreview(true);setCreditConfirmation("");setCreditStatus("");}}
                className={buttonBase+" w-full border border-[#D9CCB8] bg-white text-[#8C7049]"}>Revisar consecuencias</button>
              {!values.allow_credit_adjustment&&<p className="text-[11px] text-[#82786E]">Activa y guarda primero el permiso de ajustes.</p>}
              {creditPreview&&credit&&(
                <div className="space-y-2 rounded-lg border border-[#C67B5C]/30 bg-white p-3">
                  <p className="flex gap-2 text-xs font-bold text-[#A34E3B]"><ShieldAlert className="h-4 w-4 shrink-0"/> ¿Estás segura de realizar este ajuste?</p>
                  <p className="text-xs">Cuenta: <strong>{credit.folio}</strong></p>
                  <p className="text-xs">Saldo anterior: <strong>{money(credit.balance)}</strong></p>
                  <p className="text-xs">Saldo nuevo: <strong>{money(numericBalance)}</strong></p>
                  <p className="text-xs">Diferencia: <strong>{money(numericBalance-Number(credit.balance))}</strong></p>
                  <p className="text-xs leading-relaxed text-[#786D62]">
                    Se modifican el total y el saldo del crédito; los abonos históricos se conservan.
                    Puede cambiar el estado de la cuenta, reportes y montos por cobrar.
                    Se registrará quién hizo la corrección, cuándo y por qué.
                  </p>
                  <label className="block text-xs font-semibold">Escribe CONFIRMAR AJUSTE
                    <input value={creditConfirmation} onChange={e=>setCreditConfirmation(e.target.value)}
                      className="mt-1 block h-10 w-full rounded-lg border border-[#C67B5C]/40 p-2" />
                  </label>
                  <button type="button" disabled={creditBusy||creditConfirmation!=="CONFIRMAR AJUSTE"}
                    onClick={()=>startCredit(async()=>{
                      setCreditStatus("");
                      const res=await confirmAdminCreditAdjustment({
                        creditId:credit.id,newBalance:numericBalance,expectedBalance:Number(credit.balance),
                        reason:creditReason,confirmation:creditConfirmation,
                      });
                      setCreditStatus(res.error||"Ajuste confirmado y registrado en auditoría. Actualiza para ver el saldo nuevo.");
                      if(res.success)setCreditPreview(false);
                    })}
                    className={buttonBase+" w-full bg-[#A34E3B] text-white"}>
                    {creditBusy?<Loader2 className="h-4 w-4 animate-spin"/>:<ShieldCheck className="h-4 w-4"/>}
                    Confirmar ajuste de saldo
                  </button>
                </div>
              )}
              {creditStatus&&<p role="status" className="text-xs text-[#786D62]">{creditStatus}</p>}
            </div>

            <div className="space-y-3 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292725]">
                <Archive className="h-4 w-4 text-[#B69A67]" /> Archivar producto
              </h3>
              <label className="block text-xs text-[#786D62]">Producto
                <select value={selectedProductId}
                  onChange={e=>{setSelectedProductId(e.target.value);setProductPreview(false);setProductStatus("");}}
                  className="mt-1 block w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-xs">
                  <option value="">Seleccionar producto</option>
                  {products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-[#786D62]">Motivo del archivo
                <textarea rows={2} maxLength={500} value={productReason}
                  onChange={e=>{setProductReason(e.target.value);setProductPreview(false);}}
                  placeholder="Por qué se desactiva este producto"
                  className="mt-1 block w-full rounded-lg border border-[#E8DFD3] bg-white p-2.5 text-xs" />
              </label>
              <button type="button" disabled={!values.allow_product_archive||!product||productReason.trim().length<10}
                onClick={()=>{setProductPreview(true);setProductConfirmation("");setProductStatus("");}}
                className={buttonBase+" w-full border border-[#D9CCB8] bg-white text-[#8C7049]"}>Revisar consecuencias</button>
              {!values.allow_product_archive&&<p className="text-[11px] text-[#82786E]">Activa y guarda primero el permiso de archivo.</p>}
              {productPreview&&product&&(
                <div className="space-y-2 rounded-lg border border-[#C67B5C]/30 bg-white p-3">
                  <p className="flex gap-2 text-xs font-bold text-[#A34E3B]"><AlertTriangle className="h-4 w-4 shrink-0"/> ¿Estás segura de archivar este producto?</p>
                  <p className="text-xs">Producto: <strong>{product.name}</strong></p>
                  <p className="text-xs leading-relaxed text-[#786D62]">
                    El producto y sus variantes dejarán de aparecer en nuevas ventas y búsquedas.
                    Sus registros históricos y cantidades de inventario se conservan. Para volver
                    a venderlo habrá que reactivarlo y comprobar las variantes.
                    Se registrará quién lo archivó y el motivo.
                  </p>
                  <label className="block text-xs font-semibold">Escribe ARCHIVAR PRODUCTO
                    <input value={productConfirmation} onChange={e=>setProductConfirmation(e.target.value)}
                      className="mt-1 block h-10 w-full rounded-lg border border-[#C67B5C]/40 p-2" />
                  </label>
                  <button type="button" disabled={productBusy||productConfirmation!=="ARCHIVAR PRODUCTO"}
                    onClick={()=>startProduct(async()=>{
                      setProductStatus("");
                      const result=await confirmAdminProductArchive({
                        productId:product.id,reason:productReason,confirmation:productConfirmation,
                      });
                      setProductStatus(result.error||"Producto archivado y operación registrada en auditoría.");
                      if(result.success)setProductPreview(false);
                    })}
                    className={buttonBase+" w-full bg-[#A34E3B] text-white"}>
                    {productBusy?<Loader2 className="h-4 w-4 animate-spin"/>:<Archive className="h-4 w-4"/>}
                    Confirmar archivo
                  </button>
                </div>
              )}
              {productStatus&&<p role="status" className="text-xs text-[#786D62]">{productStatus}</p>}
            </div>
          </div>
          {recentAudit.length>0&&(
            <div className="mt-6 border-t border-[#E8DFD3] pt-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292725]"><ClipboardList className="h-4 w-4"/> Auditoría reciente</h3>
              <div className="mt-3 space-y-2">
                {recentAudit.map(a=>(
                  <div key={a.id} className="rounded-lg bg-[#F8F6F2] p-3 text-xs text-[#655B51]">
                    <strong>{a.action_type==="credit_balance_adjustment"?"Ajuste de crédito":"Archivo de producto"}</strong>
                    <span className="ml-2 text-[#82786E]">{date(a.created_at)}</span>
                    <p className="mt-1 break-words">{a.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-[#E8DFD3] bg-[#F8F6F2] p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-[#B69A67]" />
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            {isAdmin?"Buzón de reportes y mejoras":"Mis solicitudes de ayuda"}
          </h2>
        </div>
        {reports.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {reports.map(report=><ReportRow key={report.id} report={report} isAdmin={isAdmin}/>)}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#D9CCB8] bg-white p-7 text-center text-sm text-[#82786E]">
            <Sparkles className="mx-auto mb-2 h-5 w-5 text-[#B69A67]"/>
            Todavía no hay solicitudes de soporte.
          </div>
        )}
      </section>
    </div>
  );
}
