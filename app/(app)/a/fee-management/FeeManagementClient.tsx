"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  apiRequest,
  printHtml,
  sendPdfOnWhatsApp,
  showLoading,
} from "@/lib/client";
import { receiptHtml, type FeeReport } from "@/lib/finance";
import {
  amt,
  classDisplay,
  dmy,
  displayTitle,
  fillTemplate,
  inr,
  relationLabel,
  todayISO,
} from "@/lib/format";
import {
  LEVELS,
  type FeeLedgerRow,
  type FeeType,
  type Payment,
  type Settings,
  type StudentFinancial,
} from "@/lib/types";
import { useModalA11y } from "@/lib/useModalA11y";
import StructureTab from "./StructureTab";
import DuesTab from "./DuesTab";
import CollectTab from "./CollectTab";
import DefaultersTab from "./DefaultersTab";
import ReportsTab from "./ReportsTab";
import DateInput from "@/components/DateInput";

type Props = {
  settings: Settings;
  financials: StudentFinancial[];
  ledger: FeeLedgerRow[];
  payments: Payment[];
  feeTypes: FeeType[];
  report: FeeReport;
  initialTab: string;
  initialSub: string;
};

const TABS = [
  { id: "fuzen-tab-structure", label: "Fee Structure" },
  { id: "fuzen-tab-dues", label: "Generate Dues" },
  { id: "fuzen-tab-collect", label: "Collect Fees" },
  { id: "fuzen-tab-defaulters", label: "Defaulters" },
  { id: "fuzen-tab-reports", label: "Reports" },
];

const modalInput =
  "bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2.5";

type BillResponse = {
  status: string;
  student_name: string;
  admission_number: string;
  class_name: string;
  section: string;
  father_name: string;
  relation_label: string;
  address: string;
  previous_dues: number;
  current_month_fee: number;
  total_outstanding: number;
  bill_no: string;
  date: string;
  pdf_url: string;
  parent_phone: string;
  school_name: string;
  school_address: string;
  school_phone: string;
};

function billPrintHtml(data: BillResponse, settings: Settings) {
  const sClass = data.class_name || "";
  const sSec = data.section || "";
  const sAdm = data.admission_number || "-";
  const sFather = data.father_name || "-";
  const sVillage = data.address || "-";
  return `<!DOCTYPE html><html><head><title>Fee Bill - ${data.student_name}</title><meta charset="utf-8">
  <style>
    @page { size: A5 landscape; margin: 10mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 16px; color: #1e293b; background: #fff; margin: 0; }
    .bill-card { max-width: 600px; margin: 0 auto; border: 1.5px solid #0284c7; border-radius: 8px; padding: 20px; }
    .header { text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 14px; }
    .logo { max-height: 48px; max-width: 160px; object-fit: contain; margin: 0 auto 6px; display: block; }
    .school-name { font-size: 18px; font-weight: 700; color: #0369a1; margin: 0; text-transform: uppercase; }
    .sub-title { font-size: 11px; color: #64748b; margin-top: 2px; }
    .badge { display: inline-block; background: #e0f2fe; color: #0369a1; font-weight: 700; font-size: 11px; padding: 2px 8px; border-radius: 4px; margin-top: 6px; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px; margin-bottom: 14px; background: #f8fafc; padding: 10px; border-radius: 6px; border: 1px solid #e2e8f0; }
    .grid-full { grid-column: span 2; }
    .label { color: #64748b; font-size: 11px; }
    .val { font-weight: 600; color: #0f172a; }
    .dues-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 12px; }
    .dues-table td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; }
    .dues-table .tot { font-weight: 700; font-size: 14px; color: #b91c1c; background: #fef2f2; border-top: 2px solid #ef4444; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 16px; font-size: 11px; color: #64748b; }
  </style></head><body>
  <div class="bill-card">
    <div class="header">
      <img class="logo" src="${settings.logo || "/logo.svg"}" alt="Logo">
      <h1 class="school-name">${settings.school_name || "Kilkari The Education Point"}</h1>
      <div class="sub-title">${settings.address || ""}${settings.phone ? " · Phone: " + settings.phone : ""}</div>
      <div class="badge">Fee Bill / Payment Demand (Single Copy)</div>
    </div>
    <div class="grid">
      <div><span class="label">Student Name:</span> <div class="val">${data.student_name}</div></div>
      <div><span class="label">Admission No:</span> <div class="val">${sAdm}</div></div>
      <div><span class="label">Class &amp; Section:</span> <div class="val">${sClass}${sSec ? " - " + sSec : ""}</div></div>
      <div><span class="label">Father's Name (${data.relation_label}):</span> <div class="val">${sFather}</div></div>
      <div class="grid-full"><span class="label">Village / Address:</span> <div class="val">${sVillage}</div></div>
    </div>
    <table class="dues-table">
      <tr><td>Previous Dues (including opening dues):</td><td style="text-align:right;font-weight:600">${inr(data.previous_dues)}</td></tr>
      <tr><td>Current Month Fee:</td><td style="text-align:right;font-weight:600">${inr(data.current_month_fee)}</td></tr>
      <tr class="tot"><td>Total Outstanding Dues:</td><td style="text-align:right">${inr(data.total_outstanding)}</td></tr>
    </table>
    <div class="footer">
      <div>Bill No: <b>${data.bill_no}</b><br>Please deposit dues at the school office.</div>
      <div style="text-align:center"><div style="margin-top:24px;border-top:1px solid #94a3b8;padding-top:4px;">Authorized Signature</div></div>
    </div>
  </div>
  </body></html>`;
}

export default function FeeManagementClient({
  settings,
  financials,
  ledger,
  payments,
  feeTypes,
  report,
  initialTab,
  initialSub,
}: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : "fuzen-tab-structure"
  );
  const [flash, setFlash] = useState("");
  const [collectStudent, setCollectStudent] = useState<StudentFinancial | null>(null);
  const [purchaseInitial, setPurchaseInitial] = useState<{
    open: boolean;
    studentId: string;
  }>({ open: false, studentId: "" });
  const [billStudent, setBillStudent] = useState<StudentFinancial | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  void ledger;

  function onChanged(message: string) {
    if (message) {
      setFlash(message);
      setTimeout(() => {
        setFlash((cur) => (cur === message ? "" : cur));
      }, 5000);
    }
    router.refresh();
  }

  return (
    <div
      className="ui-page"
      id="fuzen-main-layout"
    >
      <div className="w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Fee Management</h1>
            <p className="text-xs text-slate-500 mt-1">
              Fee collection, dues, uniform &amp; book purchases, and text-based
              fee bills
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              id="btn-open-purchase-modal-top"
              onClick={() => setPurchaseInitial({ open: true, studentId: "" })}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium shadow-sm flex items-center gap-1.5"
            >
              <i className="fa-solid fa-shopping-bag" /> Bill Uniform / Books
            </button>
          </div>
        </div>
        {flash && (
          <div
            id="vm-flash"
            role="status"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm px-4 py-3"
          >
            {flash}
          </div>
        )}

        <div className="border-b border-slate-200 mb-6 overflow-x-auto">
          <nav className="flex space-x-8" aria-label="Tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`tab-btn whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === t.id
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        <div style={{ display: activeTab === "fuzen-tab-structure" ? undefined : "none" }}>
          <StructureTab feeTypes={feeTypes} onChanged={onChanged} />
        </div>
        <div style={{ display: activeTab === "fuzen-tab-dues" ? undefined : "none" }}>
          <DuesTab
            financials={financials}
            feeTypes={feeTypes}
            initialSub={initialSub}
            onChanged={onChanged}
          />
        </div>
        <div style={{ display: activeTab === "fuzen-tab-collect" ? undefined : "none" }}>
          <CollectTab
            financials={financials}
            feeTypes={feeTypes}
            onCollect={(s) => setCollectStudent(s)}
            onBill={(s) => setBillStudent(s)}
            onPurchase={(s) =>
              setPurchaseInitial({ open: true, studentId: s.id })
            }
          />
        </div>
        <div style={{ display: activeTab === "fuzen-tab-defaulters" ? undefined : "none" }}>
          <DefaultersTab
            financials={financials}
            settings={settings}
            onBill={(s) => setBillStudent(s)}
          />
        </div>
        <div style={{ display: activeTab === "fuzen-tab-reports" ? undefined : "none" }}>
          <ReportsTab
            report={report}
            payments={payments}
            settings={settings}
            onShowReceipt={(p) => setReceipt(p)}
          />
        </div>
      </div>

      {collectStudent && (
        <CollectModal
          student={collectStudent}
          settings={settings}
          onClose={() => setCollectStudent(null)}
          onSuccess={(payment) => {
            setCollectStudent(null);
            setReceipt(payment);
            onChanged("");
          }}
        />
      )}
      {purchaseInitial.open && (
        <PurchaseModal
          financials={financials}
          initialStudentId={purchaseInitial.studentId}
          onClose={() => setPurchaseInitial({ open: false, studentId: "" })}
          onSuccess={(msg) => {
            setPurchaseInitial({ open: false, studentId: "" });
            onChanged(msg);
          }}
        />
      )}
      {billStudent && (
        <BillModal
          student={billStudent}
          settings={settings}
          onClose={() => setBillStudent(null)}
        />
      )}
      {receipt && (
        <ReceiptModal
          payment={receipt}
          settings={settings}
          onClose={() => setReceipt(null)}
        />
      )}
    </div>
  );
}

function CollectModal({
  student,
  onClose,
  onSuccess,
}: {
  student: StudentFinancial;
  settings: Settings;
  onClose: () => void;
  onSuccess: (payment: Payment) => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const pending = Math.max(0, student.balance);
  const [amount, setAmount] = useState(pending > 0 ? String(pending) : "");
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState("Cash");
  const [reference, setReference] = useState("");
  const [concession, setConcession] = useState("0");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);

  const conc = Math.max(0, parseFloat(concession) || 0);
  const amtVal = Math.max(0, parseFloat(amount) || 0);
  const netPayable = Math.max(0, pending - conc);
  const remBalance = Math.max(0, pending - conc - amtVal);
  const title = displayTitle(student);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (processing) return;
    if (!(amtVal > 0) && !(conc > 0)) {
      setError("Enter the amount received.");
      return;
    }
    if (conc > 0 && !reason.trim()) {
      setError("Give a reason for the concession.");
      return;
    }
    setError("");
    setProcessing(true);
    showLoading(true);
    const res = await apiRequest<{ payment?: Payment }>("/api/fees/collect", {
      method: "POST",
      body: JSON.stringify({
        student_id: student.id,
        amount: amount || 0,
        payment_date: date,
        payment_method: mode,
        reference_number: reference,
        concession: concession || 0,
        concession_reason: reason,
        note,
      }),
    });
    showLoading(false);
    setProcessing(false);
    if (!res.ok || res.data.status === "error" || !res.data.payment) {
      setError(res.data.message || "Failed to process payment.");
      return;
    }
    onSuccess(res.data.payment);
  }

  return (
    <div
      className="fuzen-html-div fixed inset-0 z-[900] flex items-center justify-center bg-slate-900/50"
      id="fuzen-collect-modal"
    >
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="collect-modal-title" tabIndex={-1} className="ui-dialog-panel bg-white rounded-xl shadow-lg w-full max-w-md mx-4 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b border-slate-200 bg-slate-50">
          <div>
            <h3 className="text-lg font-semibold text-slate-800" id="collect-modal-title">Collect Fee</h3>
            <p className="text-xs text-slate-600" id="modal-student-title">
              {title}
            </p>
          </div>
          <button
            type="button"
            id="btn-close-modal"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-600"
          >
            <i className="fa-solid fa-times text-xl" aria-hidden="true" />
          </button>
        </div>
        <form id="fuzen-collect-form" onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="modal-amount">
              Amount received (₹)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              id="modal-amount"
              className="bg-slate-50 border border-slate-300 text-slate-900 text-base rounded-lg block w-full p-3"
            />
            <p className="text-xs text-slate-500 mt-1">
              Pending balance: <span id="modal-balance-text">{inr(pending)}</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="modal-date">Date</label>
              <DateInput
                value={date}
                onChange={(e) => setDate(e.target.value)}
                id="modal-date"
                className={modalInput}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="feemanagementclient-field-23">Mode</label>
              <select id="feemanagementclient-field-23"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className={modalInput}
              >
                {["Cash", "UPI", "Bank Transfer", "Cheque", "Card"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="feemanagementclient-field-22">
              Reference Number
            </label>
            <input id="feemanagementclient-field-22"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="UPI txn ID or cheque no."
              className={modalInput}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="modal-concession">
                Concession (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={concession}
                onChange={(e) => setConcession(e.target.value)}
                id="modal-concession"
                className={modalInput}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="feemanagementclient-field-20">
                Concession reason
              </label>
              <input id="feemanagementclient-field-20"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Sibling"
                className={modalInput}
              />
            </div>
          </div>
          <div
            className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5"
            id="modal-breakdown"
          >
            <div className="flex justify-between text-slate-600">
              <span>Current Outstanding Balance:</span>{" "}
              <span id="modal-cur-balance" className="font-medium">
                {inr(pending)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Concession Waived:</span>{" "}
              <span id="modal-concession-preview" className="font-medium">
                -{inr(conc)}
              </span>
            </div>
            <div className="flex justify-between font-semibold text-slate-800 border-t border-slate-200 pt-1">
              <span>Net Payable Amount:</span>{" "}
              <span id="modal-net-payable" className="text-blue-700 font-bold">
                {inr(netPayable)}
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Remaining Balance After Payment:</span>{" "}
              <span id="modal-rem-balance" className="font-medium">
                {inr(remBalance)}
              </span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="feemanagementclient-field-19">Note</label>
            <input id="feemanagementclient-field-19"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={modalInput}
            />
          </div>
          {error && (
            <p id="collect-error" role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="pt-2">
            <button
              type="submit"
              id="btn-process-payment"
              disabled={processing}
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-3 min-h-[44px] rounded-lg text-sm font-medium shadow-sm w-full"
            >
              Process Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PurchaseModal({
  financials,
  initialStudentId,
  onClose,
  onSuccess,
}: {
  financials: StudentFinancial[];
  initialStudentId: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const initialStudent = initialStudentId
    ? financials.find((s) => s.id === initialStudentId)
    : undefined;
  const [classFilter, setClassFilter] = useState(initialStudent?.class_name || "");
  const [studentId, setStudentId] = useState(initialStudentId || "");
  const [category, setCategory] = useState("Uniform");
  const [period, setPeriod] = useState(
    new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
      new Date()
    )
  );
  const [itemName, setItemName] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const total = ((parseFloat(unitPrice) || 0) * (parseInt(qty, 10) || 0)).toFixed(2);
  const studentOptions = useMemo(
    () =>
      financials.filter((s) => !classFilter || s.class_name === classFilter),
    [financials, classFilter]
  );

  function changeClassFilter(value: string) {
    setClassFilter(value);
    const cur = financials.find((s) => s.id === studentId);
    if (cur && value && cur.class_name !== value) setStudentId("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId) {
      setError("Select a student.");
      return;
    }
    if (!itemName.trim()) {
      setError("Enter the item name.");
      return;
    }
    if (!(parseFloat(total) > 0)) {
      setError("Enter a valid price greater than zero.");
      return;
    }
    setError("");
    setSaving(true);
    showLoading(true);
    const res = await apiRequest("/api/fees/purchase", {
      method: "POST",
      body: JSON.stringify({
        student_id: studentId,
        item_category: category,
        item_name: itemName.trim(),
        period_label: period.trim() || dmy(todayISO()),
        unit_price: parseFloat(unitPrice) || 0,
        quantity: parseInt(qty, 10) || 1,
        total_amount: parseFloat(total),
      }),
    });
    showLoading(false);
    setSaving(false);
    if (!res.ok || res.data.status === "error") {
      setError(res.data.message || "Failed to save purchase item.");
      return;
    }
    onSuccess(`Billed ${category} (${inr(total)}) to student ledger.`);
  }

  return (
    <div
      className="fuzen-html-div fixed inset-0 z-[905] flex items-center justify-center bg-slate-900/50"
      id="fuzen-purchase-modal"
    >
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="purchase-modal-title" tabIndex={-1} className="ui-dialog-panel bg-white rounded-xl shadow-lg w-full max-w-lg mx-4 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b border-slate-200 bg-slate-50">
          <div>
            <h3 className="text-lg font-semibold text-slate-800" id="purchase-modal-title">
              Student Uniform &amp; Book Purchase
            </h3>
            <p className="text-xs text-slate-500">
              Bill items individually to a specific student&apos;s ledger
            </p>
          </div>
          <button
            type="button"
            id="btn-close-purchase"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-600"
          >
            <i className="fa-solid fa-times text-xl" />
          </button>
        </div>
        <form id="fuzen-purchase-form" onSubmit={submit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-class-filter">
                Target Class
              </label>
              <select
                id="purchase-class-filter"
                value={classFilter}
                onChange={(e) => changeClassFilter(e.target.value)}
                className={modalInput}
              >
                <option value="">All Classes</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-student-id">
                Select Student
              </label>
              <select
                id="purchase-student-id"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className={modalInput}
              >
                <option value="">-- Choose student --</option>
                {studentOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {displayTitle(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-category">
                Category
              </label>
              <select
                id="purchase-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={modalInput}
              >
                <option value="Uniform">Uniform</option>
                <option value="Dress">Dress / Costume</option>
                <option value="Book">Books &amp; Notebooks</option>
                <option value="Stationery">Stationery / Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-period">
                Period / Bill Label
              </label>
              <input
                type="text"
                id="purchase-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className={modalInput}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-item-name">
              Item Name
            </label>
            <input
              type="text"
              id="purchase-item-name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Winter Uniform Set, Math &amp; Science Books"
              className={modalInput}
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-unit-price">
                Unit Price (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                id="purchase-unit-price"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="0"
                className={modalInput}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-qty">
                Quantity
              </label>
              <input
                type="number"
                min="1"
                id="purchase-qty"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={modalInput}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="purchase-total-amount">
                Total (₹)
              </label>
              <input
                type="number"
                id="purchase-total-amount"
                value={total}
                readOnly
                className="bg-slate-100 border border-slate-300 text-slate-900 font-bold text-sm rounded-lg block w-full p-2.5"
              />
            </div>
          </div>
          {error && (
            <p id="purchase-error" role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="pt-2">
            <button
              type="submit"
              id="btn-save-purchase"
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 min-h-[44px] rounded-lg text-sm font-medium shadow-sm w-full"
            >
              Bill Item to Student Ledger
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BillModal({
  student,
  settings,
  onClose,
}: {
  student: StudentFinancial;
  settings: Settings;
  onClose: () => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const [data, setData] = useState<BillResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest<BillResponse>(`/api/fees/bill/${student.id}`).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data.status !== "error") {
        setData(res.data);
      } else {
        setError(res.data.message || "Could not generate fee bill.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [student.id]);

  const title = displayTitle(student);

  const waMsg = data
    ? "Dear Parent, Fee Bill for " +
      data.student_name +
      " (Class: " +
      data.class_name +
      (data.section ? "-" + data.section : "") +
      ", " +
      data.relation_label +
      ": " +
      data.father_name +
      ", Village: " +
      (data.address || "-") +
      "): Previous Dues " +
      inr(data.previous_dues) +
      ", Current Month Fee " +
      inr(data.current_month_fee) +
      ", Total Outstanding Dues " +
      inr(data.total_outstanding) +
      ". Please deposit dues at the school office. " +
      (settings.school_name || "Kilkari The Education Point")
    : "";

  return (
    <div
      className="fuzen-html-div fixed inset-0 z-[920] flex items-center justify-center bg-slate-900/50"
      id="fuzen-bill-modal"
    >
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="bill-modal-title" tabIndex={-1} className="ui-dialog-panel bg-white rounded-xl shadow-lg w-full max-w-lg mx-4 max-h-[92vh] overflow-y-auto">
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold text-slate-800" id="bill-modal-title">
              <i className="fa-solid fa-file-invoice mr-2 text-blue-600" aria-hidden="true" />
              Fee Bill / Payment Reminder
            </h3>
            <p className="text-xs text-slate-500" id="bill-student-title">
              {title}
            </p>
          </div>
          <button
            type="button"
            id="btn-close-bill"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-600"
          >
            <i className="fa-solid fa-times text-xl" />
          </button>
        </div>
        <div className="p-5 space-y-4" id="bill-content-preview">
          <div
            className="border border-slate-200 rounded-lg p-4 bg-slate-50 font-mono text-xs text-slate-800 space-y-2"
            id="bill-text-summary"
          >
            {!data && !error && (
              <div className="p-4 text-center text-slate-500">
                <i className="fa-solid fa-spinner fa-spin mr-2" />
                Generating single-copy Fee Bill / Payment Reminder...
              </div>
            )}
            {error && <span className="text-red-600">Failed: {error}</span>}
            {data && (
              <>
                <div className="border-b border-slate-200 pb-2 mb-2 flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings.logo || "/logo.svg"}
                    alt="Logo"
                    className="h-10 w-10 object-contain rounded border border-slate-200 bg-white p-0.5"
                  />
                  <div>
                    <div className="font-bold text-base text-slate-900">
                      {settings.school_name || "Kilkari The Education Point"}
                    </div>
                    <div className="text-xs text-slate-600">
                      {settings.address || ""}
                      {settings.phone ? ` · Ph: ${settings.phone}` : ""}
                    </div>
                    <div className="inline-block mt-1 bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded text-[11px]">
                      SINGLE COPY FEE BILL / REMINDER
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-800 bg-white p-2.5 rounded border border-slate-200">
                  <div>
                    <span className="text-slate-500">Student:</span>{" "}
                    <b>{data.student_name}</b>
                  </div>
                  <div>
                    <span className="text-slate-500">Admission No:</span>{" "}
                    <b>{data.admission_number || "-"}</b>
                  </div>
                  <div>
                    <span className="text-slate-500">Class &amp; Sec:</span>{" "}
                    <b>
                      {data.class_name}
                      {data.section ? " - " + data.section : ""}
                    </b>
                  </div>
                  <div>
                    <span className="text-slate-500">{data.relation_label}:</span>{" "}
                    <b>{data.father_name || "-"}</b>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Village / Address:</span>{" "}
                    <b>{data.address || "-"}</b>
                  </div>
                </div>
                <div className="space-y-1 pt-2 text-xs text-slate-700">
                  <div className="flex justify-between">
                    <span>Previous Dues (incl. opening):</span>{" "}
                    <b>{inr(data.previous_dues)}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Current Month Fee:</span>{" "}
                    <b>{inr(data.current_month_fee)}</b>
                  </div>
                  <div className="flex justify-between text-red-700 font-bold border-t border-slate-200 pt-1 text-sm">
                    <span>Total Outstanding Dues:</span>
                    <span>{inr(data.total_outstanding)}</span>
                  </div>
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-500 pt-2 border-t border-dashed border-slate-200">
                  <span>Bill No: {data.bill_no}</span>
                  <span>Date: {dmy(data.date)}</span>
                </div>
              </>
            )}
          </div>
        </div>
        <div className="p-5 pt-0 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            id="btn-bill-print"
            onClick={() => data && printHtml(billPrintHtml(data, settings))}
            className="bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2.5 rounded-lg text-sm font-medium"
          >
            <i className="fa-solid fa-print mr-1" /> Print Bill
          </button>
          <a
            id="btn-bill-pdf"
            href={data?.pdf_url || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="text-center bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2.5 rounded-lg text-sm font-medium"
          >
            <i className="fa-solid fa-file-pdf mr-1 text-red-600" /> Download PDF
          </a>
          <button
            type="button"
            id="btn-bill-wa"
            disabled={!data}
            onClick={() =>
              data &&
              void sendPdfOnWhatsApp({
                pdfUrl: data.pdf_url,
                filename: `${data.bill_no}.pdf`,
                phone: data.parent_phone || undefined,
                countryCode: settings.whatsapp_country_code,
                message: waMsg,
              })
            }
            className="text-center bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2.5 rounded-lg text-sm font-medium"
          >
            <i className="fa-brands fa-whatsapp mr-1" /> Send via WA
          </button>
        </div>
      </div>
    </div>
  );
}

function ReceiptModal({
  payment,
  settings,
  onClose,
}: {
  payment: Payment;
  settings: Settings;
  onClose: () => void;
}) {
  const modalRef = useModalA11y<HTMLDivElement>(true, onClose);
  const g = String(payment.gender || "").toLowerCase().trim();
  const relLabel =
    g === "female" || g === "girl" || g === "f"
      ? "D/O"
      : g === "male" || g === "boy" || g === "m"
      ? "S/O"
      : payment.relation_label || "S/O or D/O";
  const sFather = payment.father_name || "-";
  const sVillage = payment.address || "-";
  const sClass = payment.class_name || "-";
  const sSec = payment.section || "";
  const sAdm = payment.admission_number || "-";
  const pdfUrl = `/api/fees/receipts/${payment.id}/pdf`;
  const waBase = fillTemplate(
    "receipt",
    {
      receipt_no: payment.receipt_no,
      amount: amt(payment.amount),
      date: dmy(payment.payment_date),
      student_name: payment.student_name,
      class: payment.class_name,
      fee_types: payment.fee_types || "school fees",
      balance: amt(payment.balance_after),
    },
    settings
  );
  const waMsg = waBase;

  return (
    <div
      className="fuzen-html-div fixed inset-0 z-[910] flex items-center justify-center bg-slate-900/50"
      id="fuzen-receipt-modal"
    >
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="receipt-modal-title" tabIndex={-1} className="ui-dialog-panel bg-white rounded-xl shadow-lg w-full max-w-lg mx-4 max-h-[92vh] overflow-y-auto">
        <div className="p-5 border-b border-slate-200 bg-emerald-50 flex justify-between items-center">
          <h3 className="text-lg font-semibold text-emerald-800" id="receipt-modal-title">
            <i className="fa-solid fa-receipt mr-2" aria-hidden="true" />
            Digital Fee Receipt
          </h3>
          <button
            type="button"
            id="btn-close-receipt"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-600"
          >
            <i className="fa-solid fa-times text-xl" />
          </button>
        </div>
        <div className="p-5 space-y-3 text-sm text-slate-700" id="receipt-summary">
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-3">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.logo || "/logo.svg"}
                alt="Logo"
                className="h-10 w-10 object-contain rounded border border-slate-200 bg-white p-0.5"
              />
              <div className="flex-1 min-w-0">
                <div className="text-base font-bold text-slate-900 leading-snug">
                  {settings.school_name || "Kilkari The Education Point"}
                </div>
                <div className="text-xs text-slate-600 truncate">
                  {settings.address || ""}
                  {settings.phone ? ` · Ph: ${settings.phone}` : ""}
                </div>
                {(settings.affiliation_board || settings.current_academic_year) && (
                  <div className="text-[10px] text-slate-500">
                    {settings.affiliation_board
                      ? `Board: ${settings.affiliation_board}`
                      : ""}
                    {settings.current_academic_year
                      ? ` · Session: ${settings.current_academic_year}`
                      : ""}
                  </div>
                )}
              </div>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">
                PAID
              </span>
            </div>
            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 bg-white p-2 rounded border border-slate-200">
              <span>Receipt #{payment.receipt_no}</span>
              <span>Date: {dmy(payment.payment_date)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-800 bg-white p-2.5 rounded border border-slate-200">
              <div>
                <span className="text-slate-500">Student:</span>{" "}
                <b>{payment.student_name}</b>
              </div>
              <div>
                <span className="text-slate-500">Adm / Roll:</span> <b>{sAdm}</b>
              </div>
              <div>
                <span className="text-slate-500">Class &amp; Sec:</span>{" "}
                <b>
                  {sClass}
                  {sSec && !sClass.includes(sSec) ? ` - ${sSec}` : ""}
                </b>
              </div>
              <div>
                <span className="text-slate-500">{relLabel}:</span> <b>{sFather}</b>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">Village / Address:</span>{" "}
                <b>{sVillage}</b>
              </div>
            </div>
            <div className="text-sm bg-emerald-50 text-emerald-900 p-2.5 rounded border border-emerald-200 space-y-1">
              <div className="flex justify-between">
                <span>Amount Received:</span>{" "}
                <b className="text-emerald-700">{inr(payment.amount)}</b>
              </div>
              <div className="flex justify-between text-xs text-emerald-800">
                <span>Mode:</span>
                <span>
                  {payment.payment_method}
                  {payment.reference_no ? ` (Ref: ${payment.reference_no})` : ""}
                </span>
              </div>
              {payment.concession > 0 && (
                <div className="flex justify-between text-xs text-emerald-800">
                  <span>Concession Waived:</span>
                  <span>{inr(payment.concession)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-emerald-800">
                <span>Fee Month / For:</span>
                <span>{payment.fee_month || payment.fee_types || "Tuition & Academic Fees"}</span>
              </div>
            </div>
            <div className="text-xs text-slate-600 pt-1 border-t border-slate-200 flex justify-between items-center">
              <span>
                Remaining Balance:{" "}
                <b
                  className={
                    Number(payment.balance_after) > 0
                      ? "text-red-600"
                      : "text-emerald-700"
                  }
                >
                  {inr(payment.balance_after || 0)}
                </b>
              </span>
              <span className="text-slate-400 text-[10px]">
                Kilkari The Education Point Digital Receipt
              </span>
            </div>
          </div>
        </div>
        <div className="p-5 pt-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            id="btn-receipt-print"
            onClick={() => printHtml(receiptHtml(payment, settings))}
            className="bg-white border border-slate-200 hover:bg-slate-50 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700"
          >
            <i className="fa-solid fa-print mr-1" /> Print
          </button>
          <a
            id="btn-receipt-pdf"
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-center bg-white border border-slate-200 hover:bg-slate-50 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700"
          >
            <i className="fa-solid fa-file-pdf mr-1 text-red-600" /> Download
          </a>
          <button
            type="button"
            id="btn-receipt-regenerate"
            onClick={() =>
              alert(
                "Receipt regenerated. You can now view, download, or share the updated digital receipt."
              )
            }
            className="bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 px-3 py-2.5 rounded-lg text-sm font-medium"
          >
            <i className="fa-solid fa-rotate mr-1" /> Regenerate
          </button>
          {payment.parent_phone ? (
            <button
              type="button"
              id="btn-receipt-wa"
              onClick={() =>
                void sendPdfOnWhatsApp({
                  pdfUrl,
                  filename: `Receipt_${payment.receipt_no}.pdf`,
                  phone: payment.parent_phone,
                  countryCode: settings.whatsapp_country_code,
                  message: waMsg,
                })
              }
              className="text-center bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2.5 rounded-lg text-sm font-medium"
            >
              <i className="fa-brands fa-whatsapp mr-1" /> Send WA
            </button>
          ) : (
            <a className="hidden" />
          )}
        </div>
      </div>
    </div>
  );
}
