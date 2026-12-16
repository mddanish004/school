"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { apiRequest, showLoading } from "@/lib/client";
import { LEVELS, SECTIONS, type Settings } from "@/lib/types";

type Props = {
  settings: Settings;
  classKeys: string[];
  existingAdmissions: string[];
};

const FIELDS = [
  { key: "name", label: "Full Name", req: true, alias: ["full name", "name", "student name", "student"] },
  { key: "class_name", label: "Class", req: true, alias: ["class", "class name", "std", "standard", "grade"] },
  { key: "section", label: "Section", alias: ["section", "div", "division", "sec"] },
  { key: "roll_no", label: "Roll No", alias: ["roll no", "roll number", "roll", "roll no."] },
  { key: "admission_number", label: "Admission No", alias: ["admission no", "admission number", "adm no", "gr no", "admission no."] },
  { key: "date_of_birth", label: "Date of Birth", alias: ["date of birth dd/mm/yyyy", "date of birth", "dob", "birth date"] },
  { key: "gender", label: "Gender", alias: ["gender", "sex"] },
  { key: "father_name", label: "Father Name", alias: ["father name", "father", "father's name", "parent name"] },
  { key: "mother_name", label: "Mother Name", alias: ["mother name", "mother", "mother's name"] },
  { key: "primary_phone", label: "Primary Phone", alias: ["primary phone", "phone", "mobile", "parent phone", "contact", "mobile no"] },
  { key: "secondary_phone", label: "Secondary Phone", alias: ["secondary phone", "alternate phone", "phone 2", "other phone"] },
  { key: "email", label: "Email", alias: ["email", "parent email", "e-mail"] },
  { key: "address", label: "Address", alias: ["address"] },
  { key: "admission_date", label: "Admission Date", alias: ["admission date", "date of admission", "doa"] },
  { key: "previous_school", label: "Previous School", alias: ["previous school", "last school"] },
  { key: "blood_group", label: "Blood Group", alias: ["blood group", "blood"] },
  { key: "opening_dues", label: "Opening Dues", alias: ["opening dues", "previous dues", "opening balance", "old dues"] },
  { key: "transportation_opt_in", label: "Transportation (Yes/No)", alias: ["transportation", "transport", "transport opt in", "bus"] },
  { key: "transportation_fee", label: "Transportation Fee", alias: ["transportation fee", "transport fee", "bus fee"] },
];

type RawRow = { row: number; cells: string[] };

const STEPS = ["Download Sample", "Upload & Map", "Validate", "Finish"];

function parseDate(s: string): { ok: boolean; iso?: string } {
  s = String(s || "").trim();
  if (!s) return { ok: true, iso: "" };
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  let d: number, mo: number, y: number;
  if (m) {
    d = +m[1];
    mo = +m[2];
    y = +m[3];
    if (y < 100) y += 2000;
  } else if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
    y = +m[1];
    mo = +m[2];
    d = +m[3];
  } else return { ok: false };
  const dt = new Date(y, mo - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== mo - 1 ||
    dt.getDate() !== d ||
    y < 1950 ||
    y > 2100
  )
    return { ok: false };
  return {
    ok: true,
    iso: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
  };
}

function normClass(c: string) {
  c = String(c || "")
    .trim()
    .replace(/^class\s*/i, "")
    .replace(/(st|nd|rd|th)$/i, "")
    .trim();
  const compact = c.toLowerCase().replace(/[\s\-_.]/g, "");
  if (compact === "playgroup" || compact === "pg") return "Play Group";
  const hit = LEVELS.find((l) => l.toLowerCase() === c.toLowerCase());
  return hit || c;
}

export default function ImportClient({
  settings,
  classKeys,
  existingAdmissions,
}: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(1);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<RawRow[]>([]);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [uploadInfo, setUploadInfo] = useState("");
  const [createClasses, setCreateClasses] = useState(false);
  const [validRows, setValidRows] = useState<Record<string, unknown>[]>([]);
  const [invalidRows, setInvalidRows] = useState<
    { row: number; errors: string[]; cells: string[] }[]
  >([]);
  const [skippedAfterImport, setSkippedAfterImport] = useState<
    { row: number; errors: string[]; cells?: string[] }[]
  >([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const [finalData, setFinalData] = useState({
    created: 0,
    skipped: 0,
    heading: "Import complete",
    detail: "",
  });
  const existingSet = useMemo(() => new Set(existingAdmissions), [existingAdmissions]);

  function autoMap(cols: string[]) {
    const map: Record<string, number> = {};
    const lower = cols.map((h) => h.toLowerCase().replace(/\s+/g, " ").trim());
    for (const f of FIELDS) {
      let idx = lower.findIndex((h) => f.alias.includes(h));
      if (idx < 0) idx = lower.findIndex((h) => f.alias.some((a) => h.startsWith(a)));
      map[f.key] = idx;
    }
    setMapping(map);
  }

  function val(r: RawRow, key: string) {
    const i = mapping[key];
    if (i === undefined || i < 0) return "";
    return String(r.cells[i] ?? "").trim();
  }

  async function downloadSample(kind: "xlsx" | "csv") {
    const XLSX = await import("xlsx");
    const head = [
      "Full Name",
      "Class",
      "Section",
      "Roll No",
      "Date of Birth DD/MM/YYYY",
      "Gender",
      "Father Name",
      "Mother Name",
      "Primary Phone",
      "Secondary Phone",
      "Email",
      "Address",
      "Admission Date",
      "Previous School",
      "Opening Dues",
      "Transportation",
      "Transportation Fee",
    ];
    const rows = [
      ["Aarav Sharma", "5", "A", "1", "15/08/2015", "Male", "Sanjay Sharma", "Priya Sharma", "9998887776", "", "sanjay@example.com", "Jaipur", "01/04/2023", "DPS", "0", "No", "0"],
      ["Diya Sharma", "Play Group", "A", "1", "02/02/2020", "Female", "Sanjay Sharma", "Priya Sharma", "9998887776", "", "sanjay@example.com", "Jaipur", "01/04/2023", "", "0", "Yes", "500"],
    ];
    const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, kind === "csv" ? "sample_students.csv" : "sample_students.xlsx", kind === "csv" ? { bookType: "csv" } : {});
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    showLoading(true);
    try {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", cellDates: false, raw: false });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = XLSX.utils.sheet_to_json(ws, {
        header: 1,
        raw: false,
        dateNF: "dd/mm/yyyy",
        defval: "",
        blankrows: false,
      }) as unknown[][];
      showLoading(false);
      if (!aoa.length) {
        setUploadInfo("The file is empty.");
        return;
      }
      const cols = (aoa[0] || []).map((h) => String(h).trim());
      const rows: RawRow[] = aoa
        .slice(1)
        .filter((r) => r.some((c) => String(c ?? "").trim() !== ""))
        .map((r, i) => ({ row: i + 2, cells: r.map((c) => String(c ?? "")) }));
      setHeaders(cols);
      setRawRows(rows);
      setUploadInfo(
        `${file.name}: ${rows.length} rows, ${cols.length} columns found.` +
          (rows.length > 2000 ? " Only the first 2,000 rows will be imported." : "")
      );
      autoMap(cols);
    } catch {
      showLoading(false);
      setUploadInfo("Could not read this file. Save it as .xlsx or .csv and try again.");
    }
  }

  function computeValidation(create: boolean) {
    const valid: Record<string, unknown>[] = [];
    const invalid: { row: number; errors: string[]; cells: string[] }[] = [];
    const seenAdm = new Set<string>();
    for (const r of rawRows.slice(0, 2000)) {
      const errors: string[] = [];
      const row: Record<string, unknown> = { row_number: r.row };
      for (const f of FIELDS) row[f.key] = val(r, f.key);
      const name = String(row.name || "");
      if (!name) errors.push("Missing Full Name");
      const rawClass = String(row.class_name || "");
      const cls = normClass(rawClass);
      if (!rawClass) errors.push("Missing Class");
      else if (!LEVELS.includes(cls))
        errors.push(
          `Class "${rawClass}" not found (use Play Group, Nursery, LKG, UKG or 1 to 12)`
        );
      row.class_name = cls;
      row.section = String(row.section || "").toUpperCase();
      if (row.section && !SECTIONS.includes(String(row.section)))
        errors.push(`Section "${row.section}" is not A to F`);
      if (
        LEVELS.includes(cls) &&
        !create &&
        !classKeys.includes(`${cls}|${row.section}`)
      )
        errors.push(
          `Class ${cls}${row.section ? "-" + row.section : ""} is not set up (tick "Create classes" or add it in Classes)`
        );
      const phone = String(row.primary_phone || "").replace(/\D/g, "");
      if (!phone) errors.push("Missing Primary Phone");
      else if (phone.replace(/^(91|0)/, "").length !== 10)
        errors.push("Invalid Primary Phone");
      row.primary_phone = phone.length > 10 ? phone.slice(-10) : phone;
      if (
        row.secondary_phone &&
        String(row.secondary_phone).replace(/\D/g, "").replace(/^(91|0)/, "").length !== 10
      )
        errors.push("Invalid Secondary Phone");
      const dob = parseDate(String(row.date_of_birth || ""));
      if (!dob.ok) errors.push(`Invalid Date of Birth "${row.date_of_birth}"`);
      else row.date_of_birth = dob.iso;
      const doa = parseDate(String(row.admission_date || ""));
      if (!doa.ok) errors.push(`Invalid Admission Date "${row.admission_date}"`);
      else row.admission_date = doa.iso;
      if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(row.email)))
        errors.push("Invalid Email");
      if (row.admission_number) {
        const adm = String(row.admission_number);
        if (existingSet.has(adm)) errors.push(`Admission No ${adm} already exists`);
        else if (seenAdm.has(adm))
          errors.push(`Duplicate Admission No ${adm} in file`);
        seenAdm.add(adm);
      }
      if (errors.length) invalid.push({ row: r.row, errors, cells: r.cells });
      else valid.push(row);
    }
    return { valid, invalid };
  }

  function validateAndGo() {
    if (!rawRows.length) {
      alert("Choose a file first.");
      return;
    }
    if ((mapping.name ?? -1) < 0 || (mapping.class_name ?? -1) < 0) {
      alert("Match the Full Name and Class columns first.");
      return;
    }
    const res = computeValidation(createClasses);
    setValidRows(res.valid);
    setInvalidRows(res.invalid);
    setStep(3);
  }

  function onToggleCreate(checked: boolean) {
    setCreateClasses(checked);
    const res = computeValidation(checked);
    setValidRows(res.valid);
    setInvalidRows(res.invalid);
  }

  async function downloadSkipped() {
    const list = skippedAfterImport.length ? skippedAfterImport : invalidRows;
    if (!list.length) {
      alert("No skipped rows.");
      return;
    }
    const XLSX = await import("xlsx");
    const aoa = [
      ["Row", "Problem", ...headers],
      ...list.map((i) => [i.row, i.errors.join("; "), ...(i.cells || [])]),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Skipped");
    XLSX.writeFile(wb, "skipped_students.xlsx");
  }

  async function startImport() {
    if (!validRows.length) {
      alert("There are no valid rows to import.");
      return;
    }
    setImporting(true);
    setProgress(0);
    setProgressText("");
    const create = createClasses ? "yes" : "no";
    const chunk = 150;
    let created = 0;
    let parentsCreated = 0;
    let parentsReused = 0;
    let classesCreated: string[] = [];
    const skipped: { row: number; errors: string[]; cells?: string[] }[] =
      invalidRows.map((x) => ({ ...x }));
    const byRow: Record<number, string[]> = {};
    for (const r of rawRows) byRow[r.row] = r.cells;
    for (let i = 0; i < validRows.length; i += chunk) {
      const part = validRows.slice(i, i + chunk);
      setProgressText(
        `Importing rows ${i + 1} to ${Math.min(i + chunk, validRows.length)} of ${validRows.length}...`
      );
      const res = await apiRequest<{
        created?: number;
        parents_created?: number;
        parents_reused?: number;
        classes_created?: string[];
        failed?: { row: number; error: string }[];
      }>("/api/import/students", {
        method: "POST",
        body: JSON.stringify({ rows: part, create_missing_classes: create }),
      });
      if (res.ok && res.data.status !== "error") {
        created += Number(res.data.created) || 0;
        parentsCreated += Number(res.data.parents_created) || 0;
        parentsReused += Number(res.data.parents_reused) || 0;
        classesCreated = classesCreated.concat(res.data.classes_created || []);
        for (const f of res.data.failed || []) {
          skipped.push({
            row: Number(f.row),
            errors: [f.error],
            cells: byRow[Number(f.row)],
          });
        }
      } else {
        for (const p of part) {
          skipped.push({
            row: Number(p.row_number),
            errors: ["Not imported: server error"],
            cells: byRow[Number(p.row_number)],
          });
        }
      }
      const pct = Math.round(
        (Math.min(i + chunk, validRows.length) * 100) / validRows.length
      );
      setProgress(pct);
    }
    setSkippedAfterImport(skipped);
    setFinalData({
      created,
      skipped: skipped.length,
      heading: created ? "Import complete" : "Nothing was imported",
      detail: `${parentsCreated} parent records created, ${parentsReused} siblings linked to an existing parent${
        classesCreated.length
          ? `, classes created: ${[...new Set(classesCreated)].join(", ")}`
          : ""
      }.`,
    });
    setImporting(false);
    setStep(4);
    router.refresh();
  }

  const usedFields = FIELDS.filter((f) => (mapping[f.key] ?? -1) >= 0);

  return (
    <div className="ui-page" id="fuzen-import-wizard-container">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 md:p-8">
        <div className="fuzen-html-div mb-8" id="fuzen-wizard-header">
          <ol className="flex items-center w-full text-sm font-medium text-center text-slate-500 sm:text-base">
            {STEPS.map((label, i) => (
              <li
                key={label}
                className={`flex ${
                  i < STEPS.length - 1
                    ? "md:w-full items-center step-indicator sm:after:content-[''] after:w-full after:h-1 after:border-b after:border-slate-200 after:hidden sm:after:inline-block after:mx-4 xl:after:mx-8"
                    : "items-center step-indicator"
                } ${i + 1 <= step ? "text-blue-600" : "text-slate-500"}`}
              >
                <span className="flex items-center">
                  <span className="w-6 h-6 shrink-0 inline-flex items-center justify-center bg-slate-100 rounded-full mr-2 text-xs border border-current">
                    {i + 1}
                  </span>
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className={`fuzen-html-div wizard-step ${step === 1 ? "" : "hidden"}`} id="step-1">
          <h2 className="text-2xl font-semibold text-slate-800 mb-4">
            Step 1: Download the sample Excel file
          </h2>
          <p className="text-sm text-slate-600 mb-2">
            Fill one row per student. Columns: Full Name, Class (Play Group,
            Nursery, LKG, UKG, 1-12), Section, Roll No, Date of Birth
            (DD/MM/YYYY), Gender, Father Name, Mother Name, Primary Phone,
            Secondary Phone, Email, Address, Admission Date (DD/MM/YYYY),
            Previous School, Opening Dues, Transportation (Yes/No),
            Transportation Fee. Admission No and Blood Group are optional.
          </p>
          <p className="text-sm text-slate-600 mb-6">
            Your own sheet works too: you can match its column headings in the
            next step. Siblings with the same primary phone share one parent
            record.
          </p>
          <div className="flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => downloadSample("xlsx")}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              <i className="fa-solid fa-file-excel text-green-600 mr-2" /> Download sample Excel
            </button>
            <button
              type="button"
              onClick={() => downloadSample("csv")}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              <i className="fa-solid fa-download mr-2" /> Sample CSV
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              Next: Upload File <i className="fa-solid fa-arrow-right ml-2" />
            </button>
          </div>
        </div>

        <div className={`fuzen-html-div wizard-step ${step === 2 ? "" : "hidden"}`} id="step-2">
          <h2 className="text-2xl font-semibold text-slate-800 mb-4">
            Step 2: Upload and match columns
          </h2>
          <p className="text-sm text-slate-600 mb-4">
            Choose an Excel (.xlsx, .xls) or CSV file. Up to 2,000 rows.
          </p>
          <div className="mb-4">
            <input
              type="file"
              ref={fileRef}
              accept=".xlsx,.xls,.csv"
              onChange={handleFile}
              className="block w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-5 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
            />
            <p className="text-sm text-slate-600 mt-2" id="upload-info">
              {uploadInfo}
            </p>
          </div>
          <div className={`mb-6 ${headers.length ? "" : "hidden"}`} id="mapping-container">
            <h3 className="text-base font-semibold text-slate-800 mb-2">
              Match your columns
            </h3>
            <div
              id="mapping-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              {FIELDS.map((f) => (
                <label key={f.key} className="text-sm text-slate-700">
                  {f.label}
                  {f.req ? " *" : ""}
                  <select
                    value={String(mapping[f.key] ?? -1)}
                    onChange={(e) => {
                      const next = { ...mapping, [f.key]: parseInt(e.target.value, 10) };
                      setMapping(next);
                    }}
                    className="map-sel mt-1 bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg block w-full p-2"
                  >
                    <option value="-1">(not in file)</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Column ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
          {usedFields.length > 0 && (
            <>
              <h3 className="text-base font-semibold text-slate-800 mb-2" id="preview-heading">
                Preview (first 20 rows)
              </h3>
              <div className="mb-6 overflow-x-auto border border-slate-200 rounded-lg max-h-64 overflow-y-auto bg-slate-50">
                <table className="w-full text-left text-sm text-slate-700 whitespace-nowrap">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {usedFields.map((f) => (
                        <th key={f.key} className="px-3 py-2 font-semibold text-slate-500">
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rawRows.slice(0, 20).map((r) => (
                      <tr key={r.row} className="border-b border-slate-100">
                        {usedFields.map((f) => (
                          <td key={f.key} className="px-3 py-1.5">
                            {val(r, f.key)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              <i className="fa-solid fa-arrow-left mr-2" /> Back
            </button>
            <button
              type="button"
              onClick={validateAndGo}
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              Next: Validate Data <i className="fa-solid fa-arrow-right ml-2" />
            </button>
          </div>
        </div>

        <div className={`fuzen-html-div wizard-step ${step === 3 ? "" : "hidden"}`} id="step-3">
          <h2 className="text-2xl font-semibold text-slate-800 mb-4">
            Step 3: Validate
          </h2>
          <div className="mb-4 flex items-center">
            <input
              type="checkbox"
              id="create_classes"
              checked={createClasses}
              onChange={(e) => onToggleCreate(e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="create_classes" className="ml-2 text-sm font-medium text-slate-700">
              Create classes I have not set up yet
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-white border-l-4 border-l-blue-600 border border-slate-200 rounded-lg shadow-sm p-4">
              <p className="text-sm text-slate-500 uppercase font-semibold">Valid Rows</p>
              <h3 className="text-2xl font-bold text-slate-900" id="valid-count">
                {validRows.length}
              </h3>
            </div>
            <div className="bg-white border-l-4 border-l-red-600 border border-slate-200 rounded-lg shadow-sm p-4">
              <p className="text-sm text-slate-500 uppercase font-semibold">
                Rows with Problems
              </p>
              <h3 className="text-2xl font-bold text-red-600" id="invalid-count">
                {invalidRows.length}
              </h3>
            </div>
          </div>
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg font-medium text-slate-800">Problems by row</h3>
              {invalidRows.length > 0 && (
                <button
                  type="button"
                  onClick={downloadSkipped}
                  id="btn-dl-problems"
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  <i className="fa-solid fa-download mr-1" /> Download rows with problems
                </button>
              )}
            </div>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 max-h-56 overflow-y-auto">
              <ul id="error-list" className="list-disc pl-5">
                {invalidRows.length ? (
                  invalidRows.map((i) => (
                    <li key={i.row} className="text-sm text-red-600 mb-1">
                      Row {i.row}: {i.errors.join("; ")}
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-green-600 font-medium">
                    All rows are valid.
                  </li>
                )}
              </ul>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Fix these in your file and upload it again, or import the valid rows
              now and add the rest later.
            </p>
          </div>
          <div className="flex justify-between flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              <i className="fa-solid fa-arrow-left mr-2" /> Fix and re-upload
            </button>
            <button
              type="button"
              id="btn-start-import"
              onClick={startImport}
              disabled={!validRows.length || importing}
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              <i className="fa-solid fa-cloud-arrow-up mr-2" /> Import valid rows only
            </button>
          </div>
          {importing && (
            <div id="import-progress" className="mt-6">
              <div className="w-full bg-slate-100 rounded-full h-3">
                <div
                  id="import-bar"
                  className="bg-blue-600 h-3 rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-sm text-slate-600 mt-2" id="import-progress-text">
                {progressText}
              </p>
            </div>
          )}
        </div>

        <div
          className={`fuzen-html-div wizard-step text-center py-10 ${step === 4 ? "" : "hidden"}`}
          id="step-4"
        >
          <div className="text-green-500 text-5xl mb-4">
            <i className="fa-solid fa-check-circle" />
          </div>
          <h2 className="text-2xl font-semibold text-slate-800 mb-2" id="final-heading">
            {finalData.heading}
          </h2>
          <p className="text-sm text-slate-600 mb-6" id="final-detail">
            {finalData.detail}
          </p>
          <div className="inline-flex flex-wrap justify-center gap-4 mb-8">
            <div className="bg-green-50 text-green-800 px-4 py-2 rounded-lg font-medium text-sm border border-green-200">
              <span id="final-valid">{finalData.created}</span> students imported
            </div>
            <div className="bg-red-50 text-red-800 px-4 py-2 rounded-lg font-medium text-sm border border-red-200">
              <span id="final-invalid">{finalData.skipped}</span> skipped
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            {finalData.skipped > 0 && (
              <button
                type="button"
                id="btn-dl-skipped"
                onClick={downloadSkipped}
                className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
              >
                <i className="fa-solid fa-download mr-2" /> Download skipped rows
              </button>
            )}
            <Link
              href="/a/student-directory"
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm"
            >
              Go to Student Directory
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
