import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Building2,
  Calendar,
  Download,
  UploadCloud,
  FileSpreadsheet,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  X,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  FileCheck2,
  ArrowRight,
} from "lucide-react";
import { supabase, ThemeId } from "../lib/supabase";
import {
  calculateBatchTotals,
  calculateEmployeePayslip,
  ComputedPayslip,
  downloadExcelTemplate,
  EmployeePayrollInput,
  getSampleMoroccanEmployees,
  loadRamSessionFromBrowser,
  parseExcelFileToInputs,
  purgeRamSessionFromBrowser,
  saveRamSessionToBrowser,
} from "../lib/moroccanPayrollEngine";

interface CompanyOption {
  id: string;
  raison_sociale: string;
  ice: string;
  cnss_employer_number: string | null;
}

interface PayrollModuleProps {
  workspaceId: string;
  userId: string;
  userRole: string;
  theme: ThemeId;
  onSessionUpdated: () => void;
  onNavigate: (navId: string) => void;
}

const MONTHS_FR = [
  { value: 1, label: "Janvier" },
  { value: 2, label: "Février" },
  { value: 3, label: "Mars" },
  { value: 4, label: "Avril" },
  { value: 5, label: "Mai" },
  { value: 6, label: "Juin" },
  { value: 7, label: "Juillet" },
  { value: 8, label: "Août" },
  { value: 9, label: "Septembre" },
  { value: 10, label: "Octobre" },
  { value: 11, label: "Novembre" },
  { value: 12, label: "Décembre" },
];

function formatMad(value: number): string {
  return value.toLocaleString("fr-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PayrollModule({
  workspaceId,
  userId,
  theme,
  onSessionUpdated,
  onNavigate,
}: PayrollModuleProps) {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [periodYear, setPeriodYear] = useState<number>(2026);
  const [periodMonth, setPeriodMonth] = useState<number>(12);

  // RAM-only employee inputs (NEVER sent to Supabase)
  const [inputs, setInputs] = useState<EmployeePayrollInput[]>([]);
  const [runStatus, setRunStatus] = useState<
    "brouillon" | "en_attente_validation" | "validee"
  >("brouillon");

  const [selectedPayslip, setSelectedPayslip] = useState<ComputedPayslip | null>(
    null
  );
  const [dragActive, setDragActive] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load cabinet companies (metadata only)
  useEffect(() => {
    const loadCompanies = async () => {
      const { data } = await supabase
        .from("companies")
        .select("id, raison_sociale, ice, cnss_employer_number")
        .eq("workspace_id", workspaceId)
        .order("raison_sociale", { ascending: true });

      const list = (data as CompanyOption[]) || [];
      setCompanies(list);

      // Restore existing RAM session if available
      const existingRam = loadRamSessionFromBrowser();
      if (existingRam && list.some((c) => c.id === existingRam.companyId)) {
        setSelectedCompanyId(existingRam.companyId);
        setPeriodYear(existingRam.periodYear);
        setPeriodMonth(existingRam.periodMonth);
        setInputs(existingRam.payslips.map((p) => p.input));
        setRunStatus(existingRam.status);
      } else if (list.length > 0) {
        setSelectedCompanyId(list[0].id);
      }
    };

    loadCompanies();
  }, [workspaceId]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) || null,
    [companies, selectedCompanyId]
  );

  const periodLabel = `${
    MONTHS_FR.find((m) => m.value === periodMonth)?.label || "Décembre"
  } ${periodYear}`;

  // Real-time Moroccan Payroll Calculation in RAM
  const computedPayslips = useMemo(
    () =>
      inputs.map((emp) =>
        calculateEmployeePayslip(emp, periodYear, periodMonth)
      ),
    [inputs, periodYear, periodMonth]
  );

  const batchTotals = useMemo(
    () => calculateBatchTotals(computedPayslips),
    [computedPayslips]
  );

  // Sync RAM session to browser memory so Dashboard & Documents reflect real numbers immediately
  useEffect(() => {
    if (!selectedCompany || computedPayslips.length === 0) return;

    saveRamSessionToBrowser({
      companyId: selectedCompany.id,
      companyName: selectedCompany.raison_sociale,
      companyIce: selectedCompany.ice,
      companyCnss: selectedCompany.cnss_employer_number || "Non renseigné",
      periodYear,
      periodMonth,
      periodLabel,
      status: runStatus,
      updatedAt: new Date().toISOString(),
      payslips: computedPayslips,
      totals: batchTotals,
    });
    onSessionUpdated();
  }, [
    selectedCompany,
    computedPayslips,
    batchTotals,
    periodYear,
    periodMonth,
    periodLabel,
    runStatus,
  ]);

  const handleLoadDemoBatch = () => {
    if (!selectedCompany) {
      setFeedback({
        type: "error",
        text: "Veuillez d'abord créer ou sélectionner une entreprise.",
      });
      return;
    }
    const demo = getSampleMoroccanEmployees();
    setInputs(demo);
    setRunStatus("brouillon");
    setFeedback({
      type: "success",
      text: "5 salariés marocains de démonstration chargés et calculés en RAM (2026).",
    });
  };

  const handleFileImport = async (file: File) => {
    setFeedback(null);
    try {
      const parsed = await parseExcelFileToInputs(file);
      if (parsed.length === 0) {
        setFeedback({
          type: "error",
          text: "Aucune ligne valide trouvée. Utilisez le modèle Excel FIDEX.",
        });
        return;
      }
      setInputs(parsed);
      setRunStatus("brouillon");
      setFeedback({
        type: "success",
        text: `${parsed.length} salarié(s) importé(s) depuis « ${file.name} » et calculé(s) instantanément en RAM.`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `Erreur de lecture Excel : ${err?.message || "Format invalide"}`,
      });
    }
  };

  const handleAddEmptyEmployee = () => {
    const nextIndex = inputs.length + 1;
    const newEmp: EmployeePayrollInput = {
      id: `EMP-${Date.now()}`,
      matricule: `MAT-${String(nextIndex).padStart(3, "0")}`,
      nom_complet: `SALARIÉ ${nextIndex}`,
      cin: "",
      cnss_number: "",
      fonction: "Employé",
      date_embauche: "2024-01-01",
      situation_familiale: "Célibataire",
      enfants_charge: 0,
      rib: "",
      salaire_base: 5000,
      jours_travailles: 26,
      heures_supp_25: 0,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 0,
      indemnite_transport: 500,
      prime_panier: 0,
      taux_cimr_pct: 0,
      avances_acomptes: 0,
      prets_oppositions: 0,
    };
    setInputs((prev) => [...prev, newEmp]);
    setRunStatus("brouillon");
  };

  const handleUpdateField = (
    id: string,
    field: keyof EmployeePayrollInput,
    value: string | number
  ) => {
    setInputs((prev) =>
      prev.map((emp) => (emp.id === id ? { ...emp, [field]: value } : emp))
    );
    if (runStatus === "validee") {
      setRunStatus("brouillon");
    }
  };

  const handleRemoveEmployee = (id: string) => {
    setInputs((prev) => prev.filter((emp) => emp.id !== id));
  };

  const handlePurgeRam = () => {
    purgeRamSessionFromBrowser();
    setInputs([]);
    setRunStatus("brouillon");
    setSelectedPayslip(null);
    onSessionUpdated();
    setFeedback({
      type: "success",
      text: "Mémoire RAM purgée : toutes les données nominatives des salariés ont été effacées.",
    });
  };

  // Persist ONLY anonymized metadata & totals to Supabase (Zero-Retention compliant)
  const handlePersistWorkflowStatus = async (
    targetStatus: "en_attente_validation" | "validee"
  ) => {
    if (!selectedCompany || computedPayslips.length === 0) return;
    setSavingStatus(true);
    setFeedback(null);

    try {
      const payload = {
        workspace_id: workspaceId,
        company_id: selectedCompany.id,
        period_year: periodYear,
        period_month: periodMonth,
        status: targetStatus,
        employees_count: batchTotals.employeesCount,
        total_brut_mad: batchTotals.totalBrutGlobal,
        total_net_mad: batchTotals.totalNetAPayer,
        total_cnss_salarial_mad: batchTotals.totalCnssSalariale,
        total_cnss_patronal_mad: batchTotals.totalChargesPatronales,
        total_ir_mad: batchTotals.totalIrNet,
        anomalies_count: batchTotals.anomaliesCount,
        prepared_by: userId,
        ...(targetStatus === "validee"
          ? {
              validated_by: userId,
              validated_at: new Date().toISOString(),
            }
          : {}),
      };

      const { error } = await supabase
        .from("payroll_period_registry")
        .upsert(payload, {
          onConflict: "company_id,period_year,period_month",
        });

      if (error) throw error;

      await supabase.from("audit_logs").insert({
        workspace_id: workspaceId,
        company_id: selectedCompany.id,
        actor_id: userId,
        action_type:
          targetStatus === "validee"
            ? "PAYROLL_RUN_VALIDATED"
            : "PAYROLL_SUBMITTED_FOR_REVIEW",
        metadata: {
          period: periodLabel,
          employees_count: batchTotals.employeesCount,
          total_brut_mad: batchTotals.totalBrutGlobal,
          total_net_mad: batchTotals.totalNetAPayer,
        },
      });

      setRunStatus(targetStatus);
      onSessionUpdated();
      setFeedback({
        type: "success",
        text:
          targetStatus === "validee"
            ? `Paie de ${periodLabel} validée et verrouillée ! Les totaux agrégés sont enregistrés.`
            : `Lot soumis pour contrôle Checker (${periodLabel}).`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `Erreur d'enregistrement : ${err?.message}`,
      });
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Traitement de la paie (RAM)</h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Importation Excel, calcul temps réel (IR, CNSS, AMO, IPE, Ancienneté 2026) et validation Maker-Checker
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => downloadExcelTemplate(selectedCompany?.raison_sociale)}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold shadow-sm hover:opacity-90 transition"
          >
            <Download className="w-4 h-4 text-[#C59B5F]" />
            <span>Modèle Excel (.xlsx)</span>
          </button>

          {inputs.length > 0 && (
            <button
              onClick={handlePurgeRam}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Purger la RAM</span>
            </button>
          )}
        </div>
      </div>

      {/* Company & Period Selector Bar */}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="p-4 rounded-2xl border shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-5 space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider opacity-65 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            <span>Entreprise cliente</span>
          </label>
          {companies.length === 0 ? (
            <button
              onClick={() => onNavigate("companies")}
              style={{ backgroundColor: "var(--accent-primary)" }}
              className="w-full py-2.5 px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Créer d'abord une entreprise cliente</span>
            </button>
          ) : (
            <select
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 text-xs font-semibold bg-transparent outline-none"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.raison_sociale} (ICE : {c.ice})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="md:col-span-3 space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider opacity-65 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Mois de paie</span>
          </label>
          <select
            value={periodMonth}
            onChange={(e) => setPeriodMonth(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 text-xs font-semibold bg-transparent outline-none"
          >
            {MONTHS_FR.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2 space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
            Exercice
          </label>
          <select
            value={periodYear}
            onChange={(e) => setPeriodYear(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 text-xs font-semibold bg-transparent outline-none"
          >
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <div className="px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center">
            <div className="text-[10px] uppercase font-bold opacity-70">
              Statut du lot
            </div>
            <div className="text-xs font-bold">
              {runStatus === "validee"
                ? "✓ Validé"
                : runStatus === "en_attente_validation"
                ? "En validation"
                : "Brouillon RAM"}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Import Dropzone when no rows yet */}
      {inputs.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileImport(file);
          }}
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: dragActive ? "#10B981" : "var(--border-subtle)",
          }}
          className="p-12 rounded-2xl border-2 border-dashed shadow-sm text-center space-y-5 transition"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileImport(file);
            }}
          />

          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-8 h-8" />
          </div>

          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-lg font-bold">
              Importez votre fichier Excel de variables de paie
            </h2>
            <p className="text-xs opacity-70 leading-relaxed">
              Glissez-déposez un fichier <strong>.xlsx</strong> ou{" "}
              <strong>.csv</strong> ici. Tous les calculs (Salaire brut, Prime d'ancienneté, CNSS, IPE, AMO, Frais professionnels et IR 2026) s'exécutent instantanément en mémoire locale RAM.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              onClick={() => fileInputRef.current?.click()}
              style={{ backgroundColor: "var(--accent-primary)" }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow hover:opacity-95 transition"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Sélectionner un fichier Excel (.xlsx)</span>
            </button>

            <button
              onClick={handleLoadDemoBatch}
              style={{
                backgroundColor: "var(--bg-surface-muted)",
                borderColor: "var(--border-subtle)",
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-90 transition"
            >
              <Sparkles className="w-4 h-4 text-[#C59B5F]" />
              <span>Tester avec 5 salariés marocains (Démo)</span>
            </button>

            <button
              onClick={handleAddEmptyEmployee}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              <span>Saisie manuelle</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Live Aggregated Financial Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-4 rounded-2xl border shadow-sm"
            >
              <div className="text-[11px] opacity-65">Effectif calculé</div>
              <div className="text-xl font-bold tabular-nums mt-0.5">
                {batchTotals.employeesCount} salarié(s)
              </div>
              <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                {batchTotals.anomaliesCount === 0
                  ? "✓ 0 anomalie"
                  : `${batchTotals.anomaliesCount} alerte(s)`}
              </div>
            </div>

            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-4 rounded-2xl border shadow-sm"
            >
              <div className="text-[11px] opacity-65">Masse salariale brute</div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {formatMad(batchTotals.totalBrutGlobal)} MAD
              </div>
              <div className="text-[11px] opacity-60 mt-0.5">
                SBI : {formatMad(batchTotals.totalBrutImposable)}
              </div>
            </div>

            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-4 rounded-2xl border shadow-sm"
            >
              <div className="text-[11px] opacity-65">CNSS + IPE + AMO (Sal.)</div>
              <div className="text-lg font-bold tabular-nums mt-0.5 text-amber-800">
                {formatMad(
                  batchTotals.totalCnssSalariale +
                    batchTotals.totalIpeSalariale +
                    batchTotals.totalAmoSalariale
                )}{" "}
                MAD
              </div>
              <div className="text-[11px] opacity-60 mt-0.5">
                Patronal : {formatMad(batchTotals.totalChargesPatronales)}
              </div>
            </div>

            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-4 rounded-2xl border shadow-sm"
            >
              <div className="text-[11px] opacity-65">Impôt sur le Revenu (IR)</div>
              <div className="text-lg font-bold tabular-nums mt-0.5 text-slate-800">
                {formatMad(batchTotals.totalIrNet)} MAD
              </div>
              <div className="text-[11px] opacity-60 mt-0.5">Barème CGI 2026</div>
            </div>

            <div
              style={{ backgroundColor: "#0B2822" }}
              className="p-4 rounded-2xl text-white shadow-sm"
            >
              <div className="text-[11px] text-[#E6C792]/80">
                Total Net à Payer
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5 text-[#E6C792]">
                {formatMad(batchTotals.totalNetAPayer)} MAD
              </div>
              <div className="text-[11px] text-emerald-300 mt-0.5">
                Coût emp. : {formatMad(batchTotals.totalCoutEmployeur)}
              </div>
            </div>
          </div>

          {/* Interactive Payroll Table */}
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="rounded-2xl border shadow-sm overflow-hidden"
          >
            <div className="p-4 border-b border-black/5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#C59B5F]" />
                <span className="text-xs font-bold">
                  Grille de calcul interactive — {periodLabel} (Édition directe en RAM)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileImport(file);
                  }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-semibold"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Réimporter Excel</span>
                </button>

                <button
                  onClick={handleAddEmptyEmployee}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un salarié</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/5 bg-black/[0.02] text-[11px] uppercase tracking-wider opacity-70">
                    <th className="py-3 px-3">Salarié & CIN</th>
                    <th className="py-3 px-3">Base (MAD)</th>
                    <th className="py-3 px-3">Jours</th>
                    <th className="py-3 px-3">Anc.</th>
                    <th className="py-3 px-3">Brut Global</th>
                    <th className="py-3 px-3">CNSS + AMO</th>
                    <th className="py-3 px-3">IR Net</th>
                    <th className="py-3 px-3 font-bold">Net à Payer</th>
                    <th className="py-3 px-3 text-right">Détail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {computedPayslips.map((p) => (
                    <tr key={p.input.id} className="hover:bg-black/[0.015] transition">
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={p.input.nom_complet}
                          onChange={(e) =>
                            handleUpdateField(p.input.id, "nom_complet", e.target.value)
                          }
                          className="font-bold bg-transparent outline-none border-b border-transparent focus:border-emerald-600 w-44"
                        />
                        <div className="text-[11px] opacity-60 flex items-center gap-2 mt-0.5">
                          <span>CIN : {p.input.cin || "—"}</span>
                          <span>•</span>
                          <span>{p.input.situation_familiale}</span>
                          {p.anomalies.length > 0 && (
                            <span
                              title={p.anomalies.join(" | ")}
                              className="inline-flex items-center gap-0.5 text-amber-700 font-bold"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              Alerte
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          value={p.input.salaire_base}
                          onChange={(e) =>
                            handleUpdateField(
                              p.input.id,
                              "salaire_base",
                              Number(e.target.value)
                            )
                          }
                          className="w-24 px-2 py-1 rounded-lg border border-black/10 font-mono text-right bg-transparent"
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          max={26}
                          value={p.input.jours_travailles}
                          onChange={(e) =>
                            handleUpdateField(
                              p.input.id,
                              "jours_travailles",
                              Number(e.target.value)
                            )
                          }
                          className="w-14 px-2 py-1 rounded-lg border border-black/10 font-mono text-center bg-transparent"
                        />
                      </td>

                      <td className="py-3 px-3 tabular-nums opacity-75">
                        {p.taux_anciennete_pct}%
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                        {formatMad(p.salaire_brut_global)}
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums text-amber-800">
                        {formatMad(
                          p.cnss_salariale + p.ipe_salariale + p.amo_salariale
                        )}
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums">
                        {formatMad(p.ir_net)}
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums font-bold text-emerald-800">
                        {formatMad(p.net_a_payer)}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setSelectedPayslip(p)}
                            title="Voir le bulletin détaillé"
                            className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleRemoveEmployee(p.input.id)}
                            title="Retirer de la RAM"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Maker-Checker Validation Footer */}
            <div className="p-4 bg-black/[0.02] border-t border-black/5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs opacity-75">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>
                  Seuls les totaux agrégés anonymes sont enregistrés lors de la validation.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onNavigate("documents")}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-90 transition"
                >
                  <FileCheck2 className="w-4 h-4 text-[#C59B5F]" />
                  <span>Générer Bulletins & États</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                {runStatus !== "validee" && (
                  <button
                    onClick={() =>
                      handlePersistWorkflowStatus("en_attente_validation")
                    }
                    disabled={savingStatus || !selectedCompany}
                    className="px-4 py-2.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200 transition"
                  >
                    Soumettre (Maker)
                  </button>
                )}

                <button
                  onClick={() => handlePersistWorkflowStatus("validee")}
                  disabled={savingStatus || !selectedCompany}
                  style={{ backgroundColor: "var(--accent-primary)" }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {savingStatus
                      ? "Validation..."
                      : runStatus === "validee"
                      ? "✓ Période validée"
                      : "Valider la paie (Checker)"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Detailed Payslip Breakdown Modal */}
      {selectedPayslip && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="max-w-xl w-full rounded-2xl border shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  Détail de calcul • {periodLabel}
                </span>
                <h3 className="text-base font-bold mt-1">
                  {selectedPayslip.input.nom_complet}
                </h3>
                <p className="text-xs opacity-65">
                  {selectedPayslip.input.fonction} • CIN :{" "}
                  {selectedPayslip.input.cin || "N/A"} • CNSS :{" "}
                  {selectedPayslip.input.cnss_number || "N/A"}
                </p>
              </div>
              <button
                onClick={() => setSelectedPayslip(null)}
                className="p-1.5 rounded-lg hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedPayslip.anomalies.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                <div className="font-bold">Points de contrôle :</div>
                {selectedPayslip.anomalies.map((a, idx) => (
                  <div key={idx}>• {a}</div>
                ))}
              </div>
            )}

            <div className="divide-y divide-black/5 text-xs border rounded-xl overflow-hidden">
              <div className="p-3 flex justify-between bg-black/[0.02]">
                <span>Salaire de base proratisé ({selectedPayslip.input.jours_travailles}/26j)</span>
                <strong className="font-mono">{formatMad(selectedPayslip.salaire_base_proratise)} MAD</strong>
              </div>
              <div className="p-3 flex justify-between">
                <span>Prime d'ancienneté ({selectedPayslip.taux_anciennete_pct}% — {selectedPayslip.anciennete_annees} ans)</span>
                <strong className="font-mono">{formatMad(selectedPayslip.prime_anciennete)} MAD</strong>
              </div>
              <div className="p-3 flex justify-between">
                <span>Heures supplémentaires + Primes imposables</span>
                <strong className="font-mono">
                  {formatMad(selectedPayslip.total_heures_supp + selectedPayslip.input.prime_imposable)} MAD
                </strong>
              </div>
              <div className="p-3 flex justify-between">
                <span>Indemnités exonérées (Transport + Panier)</span>
                <strong className="font-mono">
                  {formatMad(
                    selectedPayslip.indemnite_transport_exoneree +
                      selectedPayslip.prime_panier_exoneree
                  )}{" "}
                  MAD
                </strong>
              </div>
              <div className="p-3 flex justify-between bg-emerald-50/60 font-bold">
                <span>Salaire Brut Global (SBG)</span>
                <span className="font-mono">{formatMad(selectedPayslip.salaire_brut_global)} MAD</span>
              </div>
              <div className="p-3 flex justify-between">
                <span>Cotisation CNSS salariale (4.29% plaf. 6000)</span>
                <span className="font-mono text-rose-700">- {formatMad(selectedPayslip.cnss_salariale)} MAD</span>
              </div>
              <div className="p-3 flex justify-between">
                <span>Cotisation IPE salariale (0.19% plaf. 6000)</span>
                <span className="font-mono text-rose-700">- {formatMad(selectedPayslip.ipe_salariale)} MAD</span>
              </div>
              <div className="p-3 flex justify-between">
                <span>Cotisation AMO salariale (2.26%)</span>
                <span className="font-mono text-rose-700">- {formatMad(selectedPayslip.amo_salariale)} MAD</span>
              </div>
              <div className="p-3 flex justify-between">
                <span>Frais professionnels ({selectedPayslip.taux_frais_pro_pct}%)</span>
                <span className="font-mono opacity-75">{formatMad(selectedPayslip.frais_professionnels)} MAD</span>
              </div>
              <div className="p-3 flex justify-between">
                <span>Salaire Net Imposable (SNI)</span>
                <strong className="font-mono">{formatMad(selectedPayslip.salaire_net_imposable)} MAD</strong>
              </div>
              <div className="p-3 flex justify-between">
                <span>Impôt sur le Revenu (IR net après charges de famille)</span>
                <span className="font-mono text-rose-700">- {formatMad(selectedPayslip.ir_net)} MAD</span>
              </div>
              <div className="p-3.5 flex justify-between bg-[#0B2822] text-[#E6C792] font-bold text-sm">
                <span>NET À PAYER</span>
                <span className="font-mono">{formatMad(selectedPayslip.net_a_payer)} MAD</span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedPayslip(null)}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="px-4 py-2 rounded-xl text-white text-xs font-semibold"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
