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
  User,
  Briefcase,
  Coins,
  Landmark,
  Edit3,
  ChevronRight,
  ChevronLeft,
  UserPlus,
} from "lucide-react";
import { supabase, ThemeId } from "../lib/supabase";
import {
  calculateBatchTotals,
  calculateEmployeePayslip,
  ComputedPayslip,
  ContractType,
  createDefaultEmployeeInput,
  downloadExcelTemplate,
  EmployeePayrollInput,
  FamilyStatus,
  getSampleMoroccanEmployees,
  IdDocumentType,
  loadRamSessionFromBrowser,
  parseExcelFileToInputs,
  PaymentMethod,
  ProfessionalCategory,
  purgeRamSessionFromBrowser,
  RemunerationRegime,
  saveRamSessionToBrowser,
  TransportZone,
  validateMoroccanRib,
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

type ModalTabId = "identite" | "contrat_fiscal" | "remuneration" | "banque_conges";

const MODAL_TABS: { id: ModalTabId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  {
    id: "identite",
    label: "1. Identité, Famille & Poste",
    shortLabel: "Identité & Poste",
    icon: <User className="w-3.5 h-3.5" />,
  },
  {
    id: "contrat_fiscal",
    label: "2. Contrat, CNSS & Fiscalité",
    shortLabel: "Contrat & Fiscalité",
    icon: <Briefcase className="w-3.5 h-3.5" />,
  },
  {
    id: "remuneration",
    label: "3. Rémunération & Indemnités",
    shortLabel: "Rémunération",
    icon: <Coins className="w-3.5 h-3.5" />,
  },
  {
    id: "banque_conges",
    label: "4. Retenues, Banque & Congés",
    shortLabel: "Banque & Congés",
    icon: <Landmark className="w-3.5 h-3.5" />,
  },
];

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

  // Comprehensive 4-Tab Employee Form Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ModalTabId>("identite");
  const [formData, setFormData] = useState<EmployeePayrollInput>(() =>
    createDefaultEmployeeInput(1)
  );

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

  // Live preview of the employee currently being edited in the modal
  const liveModalPreview = useMemo(
    () => calculateEmployeePayslip(formData, periodYear, periodMonth),
    [formData, periodYear, periodMonth]
  );

  const ribValidation = useMemo(
    () => validateMoroccanRib(formData.rib),
    [formData.rib]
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

  const handleOpenNewEmployeeModal = () => {
    const nextIndex = inputs.length + 1;
    setEditingEmployeeId(null);
    setFormData(createDefaultEmployeeInput(nextIndex));
    setActiveTab("identite");
    setIsFormOpen(true);
  };

  const handleOpenEditEmployeeModal = (emp: EmployeePayrollInput) => {
    setEditingEmployeeId(emp.id);
    setFormData({
      ...createDefaultEmployeeInput(1),
      ...emp,
    });
    setActiveTab("identite");
    setIsFormOpen(true);
  };

  const updateForm = <K extends keyof EmployeePayrollInput>(
    field: K,
    value: EmployeePayrollInput[K]
  ) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };

      // Smart defaults when contract type changes
      if (field === "type_contrat") {
        const ct = value as ContractType;
        if (ct === "ANAPEC") {
          updated.exonere_cnss = true;
          updated.exonere_amo = false;
          updated.exonere_ir = true;
        } else if (ct === "Stage") {
          updated.exonere_cnss = true;
          updated.exonere_amo = true;
          updated.exonere_ir = true;
        } else if (ct === "CDI" || ct === "CDD" || ct === "Saisonnier") {
          updated.exonere_cnss = false;
          updated.exonere_amo = false;
          updated.exonere_ir = false;
        }
      }

      // Auto-detect Moroccan bank from RIB
      if (field === "rib") {
        const check = validateMoroccanRib(String(value || ""));
        if (check.detectedBank) {
          updated.banque = check.detectedBank;
        }
      }

      return updated;
    });
  };

  const handleSaveEmployeeModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom_complet.trim()) {
      setActiveTab("identite");
      return;
    }

    const normalizedEmp: EmployeePayrollInput = {
      ...formData,
      nom_complet: formData.nom_complet.trim().toUpperCase(),
      cin: formData.cin.trim().toUpperCase(),
      rib: formData.rib.replace(/[\s-]/g, ""),
    };

    if (editingEmployeeId) {
      setInputs((prev) =>
        prev.map((item) => (item.id === editingEmployeeId ? normalizedEmp : item))
      );
      setFeedback({
        type: "success",
        text: `Fiche de « ${normalizedEmp.nom_complet} » mise à jour et recalculée.`,
      });
    } else {
      setInputs((prev) => [...prev, normalizedEmp]);
      setFeedback({
        type: "success",
        text: `Salarié « ${normalizedEmp.nom_complet} » ajouté et calculé en mémoire RAM.`,
      });
    }

    if (runStatus === "validee") {
      setRunStatus("brouillon");
    }
    setIsFormOpen(false);
  };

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
      text: "Salariés marocains de démonstration (CDI + ANAPEC + CIMR + Mutuelle) chargés en RAM.",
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
      text: "Session réinitialisée (RAM purgée) : prêt pour un nouveau client.",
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
            ? `Paie de ${periodLabel} validée et verrouillée ! Vous pouvez maintenant générer les documents ou purger la RAM pour le client suivant.`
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

  const currentTabIndex = MODAL_TABS.findIndex((t) => t.id === activeTab);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Traitement de la paie (RAM)</h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Saisie complète salarié, import Excel, calcul temps réel (IR, CNSS, AMO, IPE, CIMR 2026) et validation Maker-Checker
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleOpenNewEmployeeModal}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>Nouveau salarié</span>
          </button>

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
              title="Effacer les salariés actuels de la mémoire RAM pour traiter un nouveau client"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Nouveau client / Vider RAM</span>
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

      {/* Import / Entry Dropzone when no rows yet */}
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
              Saisissez un salarié ou importez un fichier Excel
            </h2>
            <p className="text-xs opacity-70 leading-relaxed">
              Créez une fiche complète (Identité, Contrat CDI/ANAPEC, CNSS/AMO/CIMR, Indemnités, Banque & Congés) ou glissez-déposez un fichier <strong>.xlsx</strong>. Calcul instantané en mémoire locale RAM.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              onClick={handleOpenNewEmployeeModal}
              style={{ backgroundColor: "var(--accent-primary)" }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow hover:opacity-95 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Saisir un salarié (Formulaire complet)</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              style={{
                backgroundColor: "var(--bg-surface-muted)",
                borderColor: "var(--border-subtle)",
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-90 transition"
            >
              <UploadCloud className="w-4 h-4 text-emerald-700" />
              <span>Importer un fichier Excel (.xlsx)</span>
            </button>

            <button
              onClick={handleLoadDemoBatch}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-semibold transition"
            >
              <Sparkles className="w-4 h-4 text-[#C59B5F]" />
              <span>Tester avec des salariés (Démo)</span>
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
                  Liste des salariés traités — {periodLabel} (Mémoire RAM)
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
                  <span>Importer Excel</span>
                </button>

                <button
                  onClick={handleOpenNewEmployeeModal}
                  style={{ backgroundColor: "var(--accent-primary)" }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95"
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
                    <th className="py-3 px-3">Salarié & Contrat</th>
                    <th className="py-3 px-3">Base (MAD)</th>
                    <th className="py-3 px-3">Temps</th>
                    <th className="py-3 px-3">Anc.</th>
                    <th className="py-3 px-3">Brut Global</th>
                    <th className="py-3 px-3">Cotis. Sal.</th>
                    <th className="py-3 px-3">IR Net</th>
                    <th className="py-3 px-3 font-bold">Net à Payer</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {computedPayslips.map((p) => {
                    const contract = p.input.type_contrat || "CDI";
                    const regime = p.input.regime_remuneration || "Mensuel";
                    return (
                      <tr key={p.input.id} className="hover:bg-black/[0.015] transition">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{p.input.nom_complet}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                contract === "ANAPEC" || contract === "Stage"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-emerald-50 text-emerald-800"
                              }`}
                            >
                              {contract}
                            </span>
                          </div>
                          <div className="text-[11px] opacity-65 flex flex-wrap items-center gap-2 mt-0.5">
                            <span>{p.input.type_piece || "CIN"} : {p.input.cin || "—"}</span>
                            <span>•</span>
                            <span>{p.input.fonction || "Salarié"}</span>
                            <span>•</span>
                            <span>
                              {p.input.situation_familiale}
                              {p.input.enfants_charge > 0
                                ? ` (${p.input.enfants_charge} enf.)`
                                : ""}
                            </span>
                            {p.anomalies.length > 0 && (
                              <span
                                title={p.anomalies.join(" | ")}
                                className="inline-flex items-center gap-0.5 text-amber-700 font-bold"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                {p.anomalies.length} alerte(s)
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums">
                          {formatMad(p.input.salaire_base)}
                          <div className="text-[10px] opacity-55 font-sans">
                            {regime}
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums">
                          {regime === "Horaire"
                            ? `${p.input.heures_travaillees ?? 191} h`
                            : `${p.input.jours_travailles} j`}
                        </td>

                        <td className="py-3 px-3 tabular-nums opacity-75">
                          {p.taux_anciennete_pct}%
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                          {formatMad(p.salaire_brut_global)}
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums text-amber-800">
                          {formatMad(p.total_cotisations_salariales)}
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
                              onClick={() => handleOpenEditEmployeeModal(p.input)}
                              title="Modifier la fiche complète du salarié"
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setSelectedPayslip(p)}
                              title="Aperçu du bulletin de paie"
                              className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10 transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleRemoveEmployee(p.input.id)}
                              title="Retirer de la RAM"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Maker-Checker Validation Footer */}
            <div className="p-4 bg-black/[0.02] border-t border-black/5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs opacity-75">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>
                  Architecture Zero-Retention : seules les masses agrégées anonymes sont enregistrées lors de la validation.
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
                      ? "Paie Validée ✓"
                      : "Valider la paie (Checker)"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* =====================================================================
          COMPREHENSIVE 4-TAB EMPLOYEE FORM MODAL
         ===================================================================== */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-5">
          <form
            onSubmit={handleSaveEmployeeModal}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="w-full max-w-4xl max-h-[92vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div
              style={{ backgroundColor: "#0B2822" }}
              className="px-6 py-4 text-white flex items-center justify-between shrink-0"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#C59B5F]/20 text-[#E6C792] text-[10px] font-bold uppercase tracking-wider">
                    Fiche Salarié & Paie 2026
                  </span>
                  <span className="text-xs text-white/70 font-mono">
                    {formData.matricule}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-1">
                  {editingEmployeeId
                    ? `Modifier : ${formData.nom_complet || "Salarié"}`
                    : "Saisie complète d'un nouveau salarié"}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4-Tab Navigation Bar */}
            <div className="px-4 pt-3 bg-black/[0.02] border-b border-black/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {MODAL_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-semibold whitespace-nowrap border-b-2 transition ${
                      isActive
                        ? "border-[#0B2822] text-[#0B2822] bg-white shadow-xs"
                        : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    {tab.icon}
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
              {/* TAB 1: IDENTITÉ, FAMILLE & POSTE */}
              {activeTab === "identite" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">Matricule</label>
                      <input
                        type="text"
                        value={formData.matricule}
                        onChange={(e) => updateForm("matricule", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="md:col-span-6 space-y-1">
                      <label className="font-semibold opacity-75">
                        Nom et Prénom complet (CIN) *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: ALAMI YOUSSEF"
                        value={formData.nom_complet}
                        onChange={(e) => updateForm("nom_complet", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-semibold uppercase"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">Sexe</label>
                      <select
                        value={formData.sexe || "M"}
                        onChange={(e) =>
                          updateForm("sexe", e.target.value as "M" | "F")
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      >
                        <option value="M">Masculin (M)</option>
                        <option value="F">Féminin (F)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">Type pièce ID</label>
                      <select
                        value={formData.type_piece || "CIN"}
                        onChange={(e) =>
                          updateForm("type_piece", e.target.value as IdDocumentType)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      >
                        <option value="CIN">CIN</option>
                        <option value="Carte de séjour">Carte de séjour</option>
                        <option value="Passeport">Passeport</option>
                      </select>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        N° Pièce d'identité *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: BK284910"
                        value={formData.cin}
                        onChange={(e) => updateForm("cin", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono uppercase"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Date de naissance
                      </label>
                      <input
                        type="date"
                        value={formData.date_naissance || ""}
                        onChange={(e) =>
                          updateForm("date_naissance", e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">Nationalité</label>
                      <input
                        type="text"
                        value={formData.nationalite || "Marocaine"}
                        onChange={(e) =>
                          updateForm("nationalite", e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Situation familiale (IR)
                      </label>
                      <select
                        value={formData.situation_familiale}
                        onChange={(e) =>
                          updateForm(
                            "situation_familiale",
                            e.target.value as FamilyStatus
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      >
                        <option value="Célibataire">Célibataire</option>
                        <option value="Marié(e)">Marié(e) (+1 charge IR)</option>
                        <option value="Divorcé(e)">Divorcé(e)</option>
                        <option value="Veuf(ve)">Veuf(ve)</option>
                      </select>
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Enfants à charge (Max 6 pers. avec conjoint)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={6}
                        value={formData.enfants_charge}
                        onChange={(e) =>
                          updateForm("enfants_charge", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">Ville</label>
                      <input
                        type="text"
                        placeholder="Casablanca, Rabat..."
                        value={formData.ville || ""}
                        onChange={(e) => updateForm("ville", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold opacity-75">
                      Adresse personnelle complète (Obligatoire pour État 9421)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: N° 42, Boulevard d'Anfa, Quartier Racine"
                      value={formData.adresse || ""}
                      onChange={(e) => updateForm("adresse", e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                    />
                  </div>

                  <div className="pt-2 border-t border-black/10 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Fonction / Qualification *
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Comptable, Commercial..."
                        value={formData.fonction}
                        onChange={(e) => updateForm("fonction", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>

                    <div className="md:col-span-2 space-y-1">
                      <label className="font-semibold opacity-75">Catégorie</label>
                      <select
                        value={formData.categorie_pro || "Employé"}
                        onChange={(e) =>
                          updateForm(
                            "categorie_pro",
                            e.target.value as ProfessionalCategory
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      >
                        <option value="Cadre">Cadre</option>
                        <option value="Employé">Employé</option>
                        <option value="Ouvrier">Ouvrier</option>
                      </select>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Date d'embauche
                      </label>
                      <input
                        type="date"
                        value={formData.date_embauche}
                        onChange={(e) =>
                          updateForm("date_embauche", e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Date départ (Optionnel)
                      </label>
                      <input
                        type="date"
                        value={formData.date_depart || ""}
                        onChange={(e) =>
                          updateForm("date_depart", e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: CONTRAT, PROTECTION SOCIALE & FISCALITÉ */}
              {activeTab === "contrat_fiscal" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Type de contrat
                      </label>
                      <select
                        value={formData.type_contrat || "CDI"}
                        onChange={(e) =>
                          updateForm(
                            "type_contrat",
                            e.target.value as ContractType
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-semibold"
                      >
                        <option value="CDI">CDI (Contrat à durée indéterminée)</option>
                        <option value="CDD">CDD (Contrat à durée déterminée)</option>
                        <option value="ANAPEC">ANAPEC / Idmaj (Exonéré CNSS & IR)</option>
                        <option value="Tahfiz">Programme Tahfiz</option>
                        <option value="Stage">Stage / Insertion</option>
                        <option value="Saisonnier">Occasionnel / Saisonnier</option>
                      </select>
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        N° Immatriculation CNSS (9 chiffres)
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: 148920451"
                        value={formData.cnss_number}
                        onChange={(e) =>
                          updateForm("cnss_number", e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Service / Département (Analytique)
                      </label>
                      <input
                        type="text"
                        value={formData.departement || "Administration"}
                        onChange={(e) =>
                          updateForm("departement", e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>
                  </div>

                  {/* Regime Toggles */}
                  <div className="p-3.5 rounded-xl bg-black/[0.025] border border-black/10 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.exonere_cnss)}
                        onChange={(e) =>
                          updateForm("exonere_cnss", e.target.checked)
                        }
                        className="rounded text-emerald-700"
                      />
                      <span className="font-medium">Exonéré CNSS & IPE</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.exonere_amo)}
                        onChange={(e) =>
                          updateForm("exonere_amo", e.target.checked)
                        }
                        className="rounded text-emerald-700"
                      />
                      <span className="font-medium">Exonéré AMO</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.exonere_ir)}
                        onChange={(e) =>
                          updateForm("exonere_ir", e.target.checked)
                        }
                        className="rounded text-emerald-700"
                      />
                      <span className="font-medium">Exonéré IR</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.calcul_anciennete_auto !== false}
                        onChange={(e) =>
                          updateForm("calcul_anciennete_auto", e.target.checked)
                        }
                        className="rounded text-emerald-700"
                      />
                      <span className="font-medium">
                        Ancienneté auto ({liveModalPreview.taux_anciennete_pct}%)
                      </span>
                    </label>
                  </div>

                  {/* CIMR & Mutuelle */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Taux CIMR Salarial (%)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={15}
                        value={formData.taux_cimr_pct}
                        onChange={(e) =>
                          updateForm("taux_cimr_pct", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Taux CIMR Patronal (%)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={20}
                        value={formData.taux_cimr_patronal_pct ?? formData.taux_cimr_pct}
                        onChange={(e) =>
                          updateForm(
                            "taux_cimr_patronal_pct",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Mutuelle Salariale (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.mutuelle_salariale || 0}
                        onChange={(e) =>
                          updateForm(
                            "mutuelle_salariale",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Mutuelle Patronale (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.mutuelle_patronale || 0}
                        onChange={(e) =>
                          updateForm(
                            "mutuelle_patronale",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>
                  </div>

                  {/* Frais pro & Intérêts prêt logement */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-black/10">
                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Frais professionnels (IR)
                      </label>
                      <select
                        value={formData.taux_frais_pro_mode || "auto"}
                        onChange={(e) =>
                          updateForm(
                            "taux_frais_pro_mode",
                            e.target.value as "auto" | "custom"
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      >
                        <option value="auto">
                          Régime général (35% ≤ 6500 DH, sinon 25%)
                        </option>
                        <option value="custom">Taux spécifique (Profession particulière)</option>
                      </select>
                    </div>

                    {formData.taux_frais_pro_mode === "custom" && (
                      <div className="space-y-1">
                        <label className="font-semibold opacity-75">
                          Taux Frais Pro spécifique (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={formData.taux_frais_pro_custom_pct ?? 35}
                          onChange={(e) =>
                            updateForm(
                              "taux_frais_pro_custom_pct",
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Intérêts prêt logement (MAD/mois)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Plafonné à 10% du SNI"
                        value={formData.interets_pret_logement || 0}
                        onChange={(e) =>
                          updateForm(
                            "interets_pret_logement",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: RÉMUNÉRATION, PRIMES & INDEMNITÉS */}
              {activeTab === "remuneration" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Régime de rémunération
                      </label>
                      <select
                        value={formData.regime_remuneration || "Mensuel"}
                        onChange={(e) =>
                          updateForm(
                            "regime_remuneration",
                            e.target.value as RemunerationRegime
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-semibold"
                      >
                        <option value="Mensuel">Mensuel (Base 26 jours)</option>
                        <option value="Horaire">Horaire (Taux × Heures)</option>
                        <option value="Journalier">Journalier (Taux × Jours)</option>
                      </select>
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        {formData.regime_remuneration === "Horaire"
                          ? "Taux horaire de base (MAD)"
                          : formData.regime_remuneration === "Journalier"
                          ? "Taux journalier de base (MAD)"
                          : "Salaire mensuel de base (MAD) *"}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        required
                        value={formData.salaire_base}
                        onChange={(e) =>
                          updateForm("salaire_base", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono font-bold text-emerald-900"
                      />
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      {formData.regime_remuneration === "Horaire" ? (
                        <>
                          <label className="font-semibold opacity-75">
                            Heures normales travaillées
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={260}
                            value={formData.heures_travaillees ?? 191}
                            onChange={(e) =>
                              updateForm(
                                "heures_travaillees",
                                Number(e.target.value)
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                          />
                        </>
                      ) : (
                        <>
                          <label className="font-semibold opacity-75">
                            Jours travaillés (Base 26j)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={31}
                            value={formData.jours_travailles}
                            onChange={(e) =>
                              updateForm(
                                "jours_travailles",
                                Number(e.target.value)
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {/* Heures supplémentaires */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Heures Supp. 25% (Jour ouvrable)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={formData.heures_supp_25}
                        onChange={(e) =>
                          updateForm("heures_supp_25", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Heures Supp. 50% (Nuit / Repos)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={formData.heures_supp_50}
                        onChange={(e) =>
                          updateForm("heures_supp_50", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Heures Supp. 100% (Nuit + Férié)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={formData.heures_supp_100}
                        onChange={(e) =>
                          updateForm("heures_supp_100", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>
                  </div>

                  {/* Primes & Avantages en nature */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-black/10">
                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Primes imposables (Rendement, Responsabilité...) (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.prime_imposable}
                        onChange={(e) =>
                          updateForm("prime_imposable", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Avantages en nature (Logement, Voiture...) (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.avantages_nature || 0}
                        onChange={(e) =>
                          updateForm("avantages_nature", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>
                  </div>

                  {/* Indemnités exonérées */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-black/10">
                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Indemnité Transport (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.indemnite_transport}
                        onChange={(e) =>
                          updateForm(
                            "indemnite_transport",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Plafond Transport
                      </label>
                      <select
                        value={formData.zone_transport || "urbain"}
                        onChange={(e) =>
                          updateForm(
                            "zone_transport",
                            e.target.value as TransportZone
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      >
                        <option value="urbain">Urbain (Plafond 500 DH)</option>
                        <option value="hors_urbain">
                          Hors urbain (Plafond 750 DH)
                        </option>
                      </select>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Prime de Panier (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.prime_panier}
                        onChange={(e) =>
                          updateForm("prime_panier", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Déplacement / Représent.
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.indemnite_deplacement || 0}
                        onChange={(e) =>
                          updateForm(
                            "indemnite_deplacement",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: RETENUES, BANQUE & CONGÉS */}
              {activeTab === "banque_conges" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Avances & Acomptes sur salaire (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.avances_acomptes}
                        onChange={(e) =>
                          updateForm("avances_acomptes", Number(e.target.value))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold opacity-75">
                        Prêts & Oppositions / Saisies-arrêts (MAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.prets_oppositions}
                        onChange={(e) =>
                          updateForm(
                            "prets_oppositions",
                            Number(e.target.value)
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-black/10 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-3 space-y-1">
                      <label className="font-semibold opacity-75">
                        Mode de paiement
                      </label>
                      <select
                        value={formData.mode_paiement || "Virement"}
                        onChange={(e) =>
                          updateForm(
                            "mode_paiement",
                            e.target.value as PaymentMethod
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-semibold"
                      >
                        <option value="Virement">Virement bancaire</option>
                        <option value="Chèque">Chèque</option>
                        <option value="Espèces">Espèces</option>
                      </select>
                    </div>

                    <div className="md:col-span-5 space-y-1">
                      <label className="font-semibold opacity-75 flex items-center justify-between">
                        <span>RIB Bancaire (24 chiffres)</span>
                        {formData.rib && (
                          <span
                            className={`text-[10px] font-bold ${
                              ribValidation.valid
                                ? "text-emerald-700"
                                : "text-rose-600"
                            }`}
                          >
                            {ribValidation.valid
                              ? "✓ 24 chiffres valides"
                              : ribValidation.error}
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        maxLength={28}
                        placeholder="007 780 0001489204510012 45"
                        value={formData.rib}
                        onChange={(e) => updateForm("rib", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                      />
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="font-semibold opacity-75">
                        Banque (Détection auto)
                      </label>
                      <input
                        type="text"
                        placeholder="Attijariwafa Bank, BP..."
                        value={formData.banque || ""}
                        onChange={(e) => updateForm("banque", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent"
                      />
                    </div>
                  </div>

                  {/* Congés payés */}
                  <div className="pt-2 border-t border-black/10 space-y-2">
                    <div className="font-bold opacity-80">
                      Suivi des congés payés (Affichage obligatoire sur le bulletin)
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <label className="opacity-75">Solde antérieur (j)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={formData.conges_solde_anterieur ?? 0}
                          onChange={(e) =>
                            updateForm(
                              "conges_solde_anterieur",
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="opacity-75">Acquis du mois (j)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={formData.conges_acquis_mois ?? 1.5}
                          onChange={(e) =>
                            updateForm(
                              "conges_acquis_mois",
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="opacity-75">Congés pris (j)</label>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          value={formData.conges_pris_mois ?? 0}
                          onChange={(e) =>
                            updateForm(
                              "conges_pris_mois",
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-black/15 bg-transparent font-mono"
                        />
                      </div>

                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-col justify-center">
                        <span className="text-[10px] uppercase font-bold opacity-70">
                          Nouveau solde congés
                        </span>
                        <span className="text-sm font-bold font-mono">
                          {liveModalPreview.conges_solde_restant} jours
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Real-Time Calculation Bar + Navigation Footer */}
            <div className="px-6 py-4 bg-black/[0.03] border-t border-black/10 space-y-3 shrink-0">
              {/* Live Preview Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-white border border-black/10 text-xs">
                <div>
                  <span className="text-[10px] uppercase opacity-60 block">
                    Salaire Brut Global
                  </span>
                  <span className="font-mono font-bold">
                    {formatMad(liveModalPreview.salaire_brut_global)} MAD
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-60 block">
                    Cotisations Salariales
                  </span>
                  <span className="font-mono font-bold text-amber-800">
                    -{formatMad(liveModalPreview.total_cotisations_salariales)} MAD
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-60 block">
                    IR Net (CGI 2026)
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    -{formatMad(liveModalPreview.ir_net)} MAD
                  </span>
                </div>
                <div className="text-right sm:text-left">
                  <span className="text-[10px] uppercase text-emerald-800 font-bold block">
                    Net à Payer Estimé
                  </span>
                  <span className="font-mono font-bold text-sm text-emerald-800">
                    {formatMad(liveModalPreview.net_a_payer)} MAD
                  </span>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {currentTabIndex > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTab(MODAL_TABS[currentTabIndex - 1].id)
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-black/15 text-xs font-semibold hover:bg-black/5"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Précédent</span>
                    </button>
                  )}

                  {currentTabIndex < MODAL_TABS.length - 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTab(MODAL_TABS[currentTabIndex + 1].id)
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-semibold"
                    >
                      <span>Onglet suivant</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-4 py-2 rounded-xl border border-black/15 text-xs font-semibold hover:bg-black/5"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    style={{ backgroundColor: "var(--accent-primary)" }}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-white text-xs font-semibold shadow hover:opacity-95"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {editingEmployeeId
                        ? "Enregistrer les modifications"
                        : "Ajouter et calculer la paie"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          DETAILED PAYSLIP PREVIEW MODAL
         ===================================================================== */}
      {selectedPayslip && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="w-full max-w-2xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
          >
            <div
              style={{ backgroundColor: "#0B2822" }}
              className="px-6 py-4 text-white flex items-center justify-between"
            >
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#E6C792]">
                  Aperçu Bulletin de Paie — {periodLabel}
                </div>
                <h3 className="text-base font-bold">
                  {selectedPayslip.input.nom_complet} ({selectedPayslip.input.matricule})
                </h3>
              </div>
              <button
                onClick={() => setSelectedPayslip(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-black/[0.025] border border-black/10">
                <div>
                  <span className="opacity-60 block">Pièce ID</span>
                  <span className="font-semibold">
                    {selectedPayslip.input.type_piece || "CIN"} :{" "}
                    {selectedPayslip.input.cin || "—"}
                  </span>
                </div>
                <div>
                  <span className="opacity-60 block">N° CNSS</span>
                  <span className="font-mono font-semibold">
                    {selectedPayslip.input.cnss_number || "Exonéré / Non renseigné"}
                  </span>
                </div>
                <div>
                  <span className="opacity-60 block">Contrat / Fonction</span>
                  <span className="font-semibold">
                    {selectedPayslip.input.type_contrat || "CDI"} —{" "}
                    {selectedPayslip.input.fonction}
                  </span>
                </div>
                <div>
                  <span className="opacity-60 block">Situation & Charges</span>
                  <span className="font-semibold">
                    {selectedPayslip.input.situation_familiale} (
                    {selectedPayslip.input.enfants_charge} enf.)
                  </span>
                </div>
                <div>
                  <span className="opacity-60 block">Mode de règlement</span>
                  <span className="font-semibold">
                    {selectedPayslip.input.mode_paiement || "Virement"}
                  </span>
                </div>
                <div>
                  <span className="opacity-60 block">Solde Congés Payés</span>
                  <span className="font-bold text-emerald-800">
                    {selectedPayslip.conges_solde_restant} jours
                  </span>
                </div>
              </div>

              {selectedPayslip.anomalies.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Points de contrôle détectés :</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5">
                    {selectedPayslip.anomalies.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border border-black/10 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-black/[0.03] border-b border-black/10 text-[11px] uppercase">
                      <th className="py-2 px-3">Rubrique</th>
                      <th className="py-2 px-3 text-right">Gains (+)</th>
                      <th className="py-2 px-3 text-right">Retenues (-)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 font-mono">
                    <tr>
                      <td className="py-2 px-3 font-sans">
                        Salaire de base ({selectedPayslip.input.regime_remuneration || "Mensuel"})
                      </td>
                      <td className="py-2 px-3 text-right">
                        {formatMad(selectedPayslip.salaire_base_proratise)}
                      </td>
                      <td className="py-2 px-3 text-right">—</td>
                    </tr>
                    {selectedPayslip.total_heures_supp > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Heures supplémentaires</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.total_heures_supp)}
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                      </tr>
                    )}
                    {selectedPayslip.prime_anciennete > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">
                          Prime d'ancienneté ({selectedPayslip.taux_anciennete_pct}%)
                        </td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.prime_anciennete)}
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                      </tr>
                    )}
                    {selectedPayslip.input.prime_imposable > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Primes imposables</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.input.prime_imposable)}
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                      </tr>
                    )}
                    {selectedPayslip.input.indemnite_transport > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Indemnité de transport</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.input.indemnite_transport)}
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                      </tr>
                    )}
                    {selectedPayslip.input.prime_panier > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Prime de panier</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.input.prime_panier)}
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                      </tr>
                    )}
                    {(selectedPayslip.input.indemnite_deplacement || 0) > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">
                          Indemnité déplacement / représentation
                        </td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.input.indemnite_deplacement || 0)}
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                      </tr>
                    )}
                    {selectedPayslip.avantages_nature > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Avantages en nature</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.avantages_nature)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.avantages_nature)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-black/[0.02] font-bold">
                      <td className="py-2 px-3 font-sans">Salaire Brut Global</td>
                      <td className="py-2 px-3 text-right">
                        {formatMad(selectedPayslip.salaire_brut_global)}
                      </td>
                      <td className="py-2 px-3 text-right">—</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-sans">
                        Cotisation CNSS (4.29%) + IPE (0.19%)
                      </td>
                      <td className="py-2 px-3 text-right">—</td>
                      <td className="py-2 px-3 text-right">
                        {formatMad(
                          selectedPayslip.cnss_salariale +
                            selectedPayslip.ipe_salariale
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-sans">Cotisation AMO (2.26%)</td>
                      <td className="py-2 px-3 text-right">—</td>
                      <td className="py-2 px-3 text-right">
                        {formatMad(selectedPayslip.amo_salariale)}
                      </td>
                    </tr>
                    {selectedPayslip.cimr_salariale > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">
                          Retraite CIMR ({selectedPayslip.input.taux_cimr_pct}%)
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.cimr_salariale)}
                        </td>
                      </tr>
                    )}
                    {selectedPayslip.mutuelle_salariale > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">
                          Mutuelle / Assurance groupe
                        </td>
                        <td className="py-2 px-3 text-right">—</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.mutuelle_salariale)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="py-2 px-3 font-sans">
                        Impôt sur le Revenu (IR Net)
                      </td>
                      <td className="py-2 px-3 text-right">—</td>
                      <td className="py-2 px-3 text-right">
                        {formatMad(selectedPayslip.ir_net)}
                      </td>
                    </tr>
                    {selectedPayslip.input.avances_acomptes > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Avances & Acomptes</td>
                        <td className="py-2 px-3 text-right">—</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.input.avances_acomptes)}
                        </td>
                      </tr>
                    )}
                    {selectedPayslip.input.prets_oppositions > 0 && (
                      <tr>
                        <td className="py-2 px-3 font-sans">Prêts & Oppositions</td>
                        <td className="py-2 px-3 text-right">—</td>
                        <td className="py-2 px-3 text-right">
                          {formatMad(selectedPayslip.input.prets_oppositions)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div
                style={{ backgroundColor: "#0B2822" }}
                className="p-4 rounded-xl text-white flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-[#E6C792]">
                    NET À PAYER AU SALARIÉ
                  </div>
                  <div className="text-[11px] text-white/70">
                    Coût total employeur :{" "}
                    {formatMad(selectedPayslip.cout_total_employeur)} MAD
                  </div>
                </div>
                <div className="text-xl font-bold font-mono text-[#E6C792]">
                  {formatMad(selectedPayslip.net_a_payer)} MAD
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
