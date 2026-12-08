import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  FileText,
  Printer,
  Download,
  BookOpen,
  Landmark,
  Calculator,
  AlertCircle,
  CheckCircle2,
  User,
  AlertTriangle,
  Sparkles,
  Droplets,
  Check,
  Search,
} from "lucide-react";
import {
  ComputedPayslip,
  loadRamSessionFromBrowser,
  validateMoroccanRib,
} from "../lib/moroccanPayrollEngine";

interface DocumentsModuleProps {
  onNavigate: (navId: string) => void;
}

type PayslipTemplateStyle = "prestige" | "eco";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function formatMad(value: number): string {
  return value.toLocaleString("fr-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function DocumentsModule({ onNavigate }: DocumentsModuleProps) {
  const session = useMemo(() => loadRamSessionFromBrowser(), []);
  const [activeTab, setActiveTab] = useState<
    "bulletins" | "livre" | "virements"
  >("bulletins");
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    session?.payslips[0]?.input.id || ""
  );
  const [selectedForPrintIds, setSelectedForPrintIds] = useState<string[]>(
    () => session?.payslips.map((p) => p.input.id) || []
  );
  const [empSearchQuery, setEmpSearchQuery] = useState<string>("");
  const [printScope, setPrintScope] = useState<"single" | "selected">("single");
  const [payslipStyle, setPayslipStyle] = useState<PayslipTemplateStyle>(
    () => {
      const saved = localStorage.getItem(
        "fidex_payslip_style"
      ) as PayslipTemplateStyle | null;
      return saved === "eco" ? "eco" : "prestige";
    }
  );

  const handleSelectPayslipStyle = (style: PayslipTemplateStyle) => {
    setPayslipStyle(style);
    localStorage.setItem("fidex_payslip_style", style);
  };

  if (!session || session.payslips.length === 0) {
    return (
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="p-10 rounded-2xl border shadow-sm text-center space-y-4 max-w-xl mx-auto mt-6"
      >
        <AlertCircle className="w-10 h-10 mx-auto text-[#C59B5F]" />
        <h2 className="text-lg font-bold">
          Aucune paie calculée en mémoire
        </h2>
        <p className="text-xs opacity-70 leading-relaxed">
          Veuillez d'abord saisir un salarié ou importer un fichier Excel dans le module « Traitement de la paie » pour générer les bulletins A4, le livre de paie et l'ordre de virement.
        </p>
        <button
          onClick={() => onNavigate("payroll")}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold"
        >
          <Calculator className="w-4 h-4" />
          <span>Aller au traitement de la paie →</span>
        </button>
      </div>
    );
  }

  const activePayslip: ComputedPayslip =
    session.payslips.find((p) => p.input.id === selectedEmpId) ||
    session.payslips[0];

  const selectedPayslips = useMemo(
    () =>
      session.payslips.filter((p) =>
        selectedForPrintIds.includes(p.input.id)
      ),
    [session.payslips, selectedForPrintIds]
  );

  const filteredPayslipsForChecklist = useMemo(() => {
    const q = empSearchQuery.trim().toLowerCase();
    if (!q) return session.payslips;
    return session.payslips.filter(
      (p) =>
        p.input.nom_complet.toLowerCase().includes(q) ||
        p.input.matricule.toLowerCase().includes(q) ||
        (p.input.departement || "").toLowerCase().includes(q)
    );
  }, [session.payslips, empSearchQuery]);

  const payslipsToRender =
    printScope === "selected" && selectedPayslips.length > 0
      ? selectedPayslips
      : [activePayslip];

  const virementPayslips = useMemo(
    () =>
      session.payslips.filter(
        (p) => (p.input.mode_paiement || "Virement") === "Virement"
      ),
    [session.payslips]
  );

  const otherPaymentPayslips = useMemo(
    () =>
      session.payslips.filter(
        (p) => (p.input.mode_paiement || "Virement") !== "Virement"
      ),
    [session.payslips]
  );

  const totalVirementsMad = useMemo(
    () => virementPayslips.reduce((sum, p) => sum + p.net_a_payer, 0),
    [virementPayslips]
  );

  const totalMutuelleSalariale = useMemo(
    () => session.payslips.reduce((sum, p) => sum + p.mutuelle_salariale, 0),
    [session.payslips]
  );

  const toggleEmployeeForPrint = (id: string) => {
    setSelectedForPrintIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllForPrint = () => {
    setSelectedForPrintIds(session.payslips.map((p) => p.input.id));
  };

  const handleClearAllForPrint = () => {
    setSelectedForPrintIds([]);
  };

  const handlePrint = (scope: "single" | "selected") => {
    if (scope === "selected" && selectedPayslips.length === 0) return;
    setPrintScope(scope);
    setTimeout(() => {
      window.print();
    }, 120);
  };

  const handleExportLivreDePaieExcel = () => {
    const rows = session.payslips.map((p) => ({
      Matricule: p.input.matricule,
      Nom_Complet: p.input.nom_complet,
      Type_Piece: p.input.type_piece || "CIN",
      Numero_Piece: p.input.cin,
      Numero_CNSS: p.input.cnss_number,
      Contrat: p.input.type_contrat || "CDI",
      Categorie: p.input.categorie_pro || "Employé",
      Departement: p.input.departement || "Administration",
      Fonction: p.input.fonction,
      Regime: p.input.regime_remuneration || "Mensuel",
      Jours_Ou_Heures:
        (p.input.regime_remuneration || "Mensuel") === "Horaire"
          ? `${p.input.heures_travaillees ?? 191} h`
          : `${p.input.jours_travailles} j`,
      Salaire_Base_Proratise: p.salaire_base_proratise,
      Prime_Anciennete: p.prime_anciennete,
      Heures_Supp: p.total_heures_supp,
      Primes_Imposables: p.input.prime_imposable,
      Avantages_Nature: p.avantages_nature,
      Indemnites_Exonerees:
        p.indemnite_transport_exoneree +
        p.prime_panier_exoneree +
        p.indemnite_deplacement_exoneree,
      Salaire_Brut_Global: p.salaire_brut_global,
      Salaire_Brut_Imposable: p.salaire_brut_imposable,
      CNSS_Salariale: p.cnss_salariale,
      IPE_Salariale: p.ipe_salariale,
      AMO_Salariale: p.amo_salariale,
      CIMR_Salariale: p.cimr_salariale,
      Mutuelle_Salariale: p.mutuelle_salariale,
      Frais_Professionnels: p.frais_professionnels,
      Deduction_Pret_Logement: p.deduction_pret_logement,
      Salaire_Net_Imposable: p.salaire_net_imposable,
      IR_Net: p.ir_net,
      Avances_Prets_Oppositions:
        p.input.avances_acomptes + p.input.prets_oppositions,
      Net_A_Payer: p.net_a_payer,
      Charges_Patronales: p.total_charges_patronales,
      Cout_Total_Employeur: p.cout_total_employeur,
      Mode_Paiement: p.input.mode_paiement || "Virement",
      Solde_Conges_Restant: p.conges_solde_restant,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Livre_de_Paie");
    XLSX.writeFile(
      wb,
      `Livre_de_Paie_${session.companyName.replace(/\s+/g, "_")}_${
        session.periodYear
      }_${String(session.periodMonth).padStart(2, "0")}.xlsx`
    );
  };

  const handleExportVirementsExcel = () => {
    const rows = virementPayslips.map((p) => ({
      Matricule: p.input.matricule,
      Beneficiaire: p.input.nom_complet,
      Piece_ID: `${p.input.type_piece || "CIN"}: ${p.input.cin}`,
      Banque: p.input.banque || "Non précisée",
      RIB_24_Chiffres: p.input.rib || "RIB_A_COMPLETER",
      Montant_Net_MAD: p.net_a_payer,
      Motif: `SALAIRE ${session.periodLabel.toUpperCase()} - ${session.companyName}`,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ordre_Virement");
    XLSX.writeFile(
      wb,
      `Ordre_Virements_${session.companyName.replace(/\s+/g, "_")}_${
        session.periodYear
      }_${String(session.periodMonth).padStart(2, "0")}.xlsx`
    );
  };

  const isEco = payslipStyle === "eco";

  return (
    <div className="space-y-6">
      {/* Full-Bleed Edge-to-Edge 1-Page A4 Print Rules for Bulletins */}
      {activeTab === "bulletins" && (
        <style>{`
          @media print {
            @page {
              size: A4 portrait;
              margin: 6mm;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              width: 100% !important;
            }
            body * {
              visibility: hidden !important;
            }
            .payslip-print-zone,
            .payslip-print-zone * {
              visibility: visible !important;
            }
            .payslip-print-zone {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            .payslip-a4-sheet {
              width: 100% !important;
              max-width: 100% !important;
              height: 284mm !important;
              min-height: 284mm !important;
              margin: 0 !important;
              box-shadow: none !important;
              border-radius: 0 !important;
              display: flex !important;
              flex-direction: column !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
          }
        `}</style>
      )}

      {/* Header & Tabs (Hidden when printing A4) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Documents & États légaux</h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            {session.companyName} • Période : {session.periodLabel} ({session.totals.employeesCount} salarié(s))
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab("bulletins")}
            style={
              activeTab === "bulletins"
                ? { backgroundColor: "var(--accent-primary)", color: "#fff" }
                : {
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition"
          >
            <FileText className="w-4 h-4" />
            <span>Bulletins de paie (A4)</span>
          </button>

          <button
            onClick={() => setActiveTab("livre")}
            style={
              activeTab === "livre"
                ? { backgroundColor: "var(--accent-primary)", color: "#fff" }
                : {
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition"
          >
            <BookOpen className="w-4 h-4" />
            <span>Livre de paie légal</span>
          </button>

          <button
            onClick={() => setActiveTab("virements")}
            style={
              activeTab === "virements"
                ? { backgroundColor: "var(--accent-primary)", color: "#fff" }
                : {
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition"
          >
            <Landmark className="w-4 h-4" />
            <span>État des virements ({virementPayslips.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: BULLETINS DE PAIE A4 — MODÈLE PRESTIGE OU MODÈLE ÉCO-ENCRE */}
      {activeTab === "bulletins" && (
        <div className="space-y-4">
          {/* Controls & Custom Print Selection Bar (Hidden in Print) */}
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="print:hidden p-4 rounded-2xl border shadow-sm space-y-4"
          >
            {/* Top Row: Preview Selector + Template Style + Print Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 opacity-65" />
                  <span className="text-xs font-semibold">Aperçu :</span>
                  <select
                    value={activePayslip.input.id}
                    onChange={(e) => {
                      setPrintScope("single");
                      setSelectedEmpId(e.target.value);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-black/10 text-xs font-bold bg-transparent outline-none"
                  >
                    {session.payslips.map((p) => (
                      <option key={p.input.id} value={p.input.id}>
                        {p.input.matricule} — {p.input.nom_complet} ({formatMad(p.net_a_payer)} MAD)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Template Style Selector: Prestige vs Eco-Ink */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface-muted)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="inline-flex items-center p-1 rounded-xl border text-xs"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectPayslipStyle("prestige")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                      payslipStyle === "prestige"
                        ? "bg-[#0B2822] text-[#E6C792] shadow-sm"
                        : "opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Modèle Prestige</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectPayslipStyle("eco")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                      payslipStyle === "eco"
                        ? "bg-white text-slate-900 border border-slate-300 shadow-sm"
                        : "opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>Modèle Éco-Encre</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => handlePrint("single")}
                  style={{
                    backgroundColor: "var(--bg-surface-muted)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold hover:opacity-90"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer l'aperçu (1 page)</span>
                </button>

                <button
                  onClick={() => handlePrint("selected")}
                  disabled={selectedPayslips.length === 0}
                  style={{ backgroundColor: "var(--accent-primary)" }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    Imprimer la sélection ({selectedPayslips.length}{" "}
                    {selectedPayslips.length > 1 ? "pages" : "page"} A4)
                  </span>
                </button>
              </div>
            </div>

            {/* Bottom Row: Interactive Employee Checklist for Custom Batch Printing */}
            <div
              style={{
                backgroundColor: "var(--bg-surface-muted)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-3.5 rounded-xl border space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">
                    Sélection des bulletins à imprimer :
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold tabular-nums">
                    {selectedPayslips.length} / {session.payslips.length} sélectionné(s)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {session.payslips.length > 4 && (
                    <div
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs"
                    >
                      <Search className="w-3.5 h-3.5 opacity-50" />
                      <input
                        type="text"
                        value={empSearchQuery}
                        onChange={(e) => setEmpSearchQuery(e.target.value)}
                        placeholder="Filtrer par nom / mat..."
                        className="bg-transparent text-xs outline-none w-36"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSelectAllForPrint}
                    className="px-2.5 py-1 rounded-lg bg-emerald-700/10 text-emerald-800 hover:bg-emerald-700/20 text-[11px] font-semibold transition"
                  >
                    Tout cocher
                  </button>

                  <button
                    type="button"
                    onClick={handleClearAllForPrint}
                    className="px-2.5 py-1 rounded-lg bg-black/5 hover:bg-black/10 text-[11px] font-semibold transition"
                  >
                    Tout décocher
                  </button>
                </div>
              </div>

              {/* Employee Pills Grid */}
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
                {filteredPayslipsForChecklist.map((p) => {
                  const isChecked = selectedForPrintIds.includes(p.input.id);
                  const isPreviewed = activePayslip.input.id === p.input.id;
                  return (
                    <div
                      key={p.input.id}
                      style={{
                        backgroundColor: isChecked
                          ? "var(--bg-surface)"
                          : "transparent",
                        borderColor: isPreviewed
                          ? "var(--accent-primary)"
                          : isChecked
                          ? "rgba(16, 185, 129, 0.45)"
                          : "var(--border-subtle)",
                      }}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition ${
                        isChecked ? "shadow-xs font-medium" : "opacity-60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleEmployeeForPrint(p.input.id)}
                        title={
                          isChecked
                            ? "Retirer de l'impression"
                            : "Ajouter à l'impression"
                        }
                        className={`w-4 h-4 rounded flex items-center justify-center border transition shrink-0 ${
                          isChecked
                            ? "bg-emerald-700 border-emerald-700 text-white"
                            : "border-slate-400 bg-white"
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPrintScope("single");
                          setSelectedEmpId(p.input.id);
                        }}
                        title="Cliquer pour afficher l'aperçu de ce bulletin"
                        className="text-left flex items-center gap-1.5 hover:underline"
                      >
                        <span className="font-mono text-[11px] opacity-70">
                          {p.input.matricule}
                        </span>
                        <span className="truncate max-w-[160px]">
                          {p.input.nom_complet}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Isolated Full-Page A4 Print Zone */}
          <div className="payslip-print-zone space-y-6 print:space-y-0">
            {payslipsToRender.map((slip, index) => {
              const regime = slip.input.regime_remuneration || "Mensuel";
              const contractType = slip.input.type_contrat || "CDI";
              const paymentMode = slip.input.mode_paiement || "Virement";
              const ribCheck = validateMoroccanRib(slip.input.rib);
              const bankLabel = slip.input.banque || ribCheck.detectedBank;

              const baseLabel =
                regime === "Horaire"
                  ? `${slip.input.heures_travaillees ?? 191} h`
                  : regime === "Journalier"
                  ? `${slip.input.jours_travailles} j`
                  : `${slip.input.jours_travailles} j`;

              const regimeDisplay =
                regime === "Horaire"
                  ? `Horaire (${slip.input.heures_travaillees ?? 191} h)`
                  : regime === "Journalier"
                  ? `Journalier (${slip.input.jours_travailles} j)`
                  : `Mensuel (26 j / 191 h)`;

              const totalRetenues = round2(
                slip.total_cotisations_salariales +
                  slip.ir_net +
                  slip.input.avances_acomptes +
                  slip.input.prets_oppositions +
                  slip.avantages_nature
              );

              const slipRef = `${session.periodYear}${String(
                session.periodMonth
              ).padStart(2, "0")}-${slip.input.matricule}`;

              const fraisProfPct =
                slip.salaire_brut_imposable > 0
                  ? Math.round(
                      (slip.frais_professionnels /
                        slip.salaire_brut_imposable) *
                        100
                    )
                  : 0;

              return (
                <div
                  key={slip.input.id}
                  style={{
                    WebkitPrintColorAdjust: "exact",
                    printColorAdjust: "exact",
                  }}
                  className={`payslip-a4-sheet bg-white text-slate-900 rounded-xl border shadow-md overflow-hidden max-w-4xl mx-auto ${
                    isEco
                      ? "border-slate-400 print:border-slate-800"
                      : "border-slate-300 print:border-slate-400"
                  } ${index > 0 ? "print:break-before-page" : ""}`}
                >
                  {/* 1. TOP HEADER (PRESTIGE EMERALD/GOLD vs ECO WHITE/BLACK) */}
                  {isEco ? (
                    <div className="bg-white text-slate-900 px-6 py-4 border-b-2 border-slate-800 flex justify-between items-center gap-4 shrink-0">
                      <div className="space-y-0.5">
                        <h2 className="text-xl font-bold tracking-wide text-slate-900 uppercase">
                          {session.companyName}
                        </h2>
                        <div className="text-[10px] uppercase tracking-[0.18em] text-slate-600 font-semibold">
                          Bulletin de Paie Réglementaire
                        </div>
                        <div className="text-[11px] text-slate-700 font-mono pt-0.5">
                          ICE : {session.companyIce} • N° CNSS :{" "}
                          {session.companyCnss}
                        </div>
                      </div>

                      <div className="border border-slate-800 bg-slate-50 rounded-lg px-4 py-2 text-center">
                        <div className="text-sm font-bold uppercase tracking-widest text-slate-900">
                          BULLETIN DE PAIE
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">
                          Période : {session.periodLabel}
                        </div>
                        <div className="text-[10px] text-slate-600 font-mono mt-0.5">
                          N° {slipRef} • Art. 370 Code du Travail
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#0B2822] text-white px-6 py-4 border-b-[3px] border-[#C59B5F] flex justify-between items-center gap-4 shrink-0">
                      <div className="space-y-0.5">
                        <h2 className="text-xl font-bold tracking-wide text-white uppercase">
                          {session.companyName}
                        </h2>
                        <div className="text-[10px] uppercase tracking-[0.18em] text-[#C59B5F] font-semibold">
                          Bulletin de Paie Réglementaire
                        </div>
                        <div className="text-[11px] text-emerald-100/85 font-mono pt-0.5">
                          ICE : {session.companyIce} • N° CNSS :{" "}
                          {session.companyCnss}
                        </div>
                      </div>

                      <div className="border-[1.5px] border-[#C59B5F] bg-[#C59B5F]/10 rounded-lg px-4 py-2 text-center">
                        <div className="text-sm font-bold uppercase tracking-widest text-[#E6C792]">
                          BULLETIN DE PAIE
                        </div>
                        <div className="text-xs font-semibold text-white mt-0.5">
                          Période : {session.periodLabel}
                        </div>
                        <div className="text-[10px] text-emerald-100/80 font-mono mt-0.5">
                          N° {slipRef} • Art. 370 Code du Travail
                        </div>
                      </div>
                    </div>
                  )}

                  {/* MAIN CONTENT (STRETCHES TO FILL FULL A4 SHEET) */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    {/* 2. TWO-COLUMN EMPLOYEE INFO CARD */}
                    <div
                      className={`${
                        isEco
                          ? "bg-white border-slate-400"
                          : "bg-[#FAF9F6] border-slate-300"
                      } border rounded-lg px-4 py-3 grid grid-cols-2 gap-x-6 gap-y-1 text-[11px] shrink-0`}
                    >
                      {/* Left Column */}
                      <div className="space-y-1 border-r border-slate-300 pr-4">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Matricule :</span>
                          <strong className="font-mono">
                            {slip.input.matricule}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Nom & Prénom :</span>
                          <strong className="uppercase">
                            {slip.input.nom_complet}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            {slip.input.type_piece || "CIN"} / ID :
                          </span>
                          <strong className="font-mono">
                            {slip.input.cin || "—"}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            N° CNSS Salarié :
                          </span>
                          <strong className="font-mono">
                            {slip.input.cnss_number ||
                              (slip.input.exonere_cnss ? "Exonéré" : "—")}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Situation / Enfants :
                          </span>
                          <strong>
                            {slip.input.situation_familiale} (
                            {slip.input.enfants_charge} enf.)
                          </strong>
                        </div>
                      </div>

                      {/* Right Column */}
                      <div className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Fonction :</span>
                          <strong>{slip.input.fonction}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Type de Contrat :
                          </span>
                          <strong>{contractType}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Date d'embauche :
                          </span>
                          <strong>
                            {slip.input.date_embauche} ({slip.anciennete_annees}{" "}
                            an{slip.anciennete_annees > 1 ? "s" : ""})
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Régime :</span>
                          <strong>{regimeDisplay}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Mode de paiement :
                          </span>
                          <strong>
                            {paymentMode === "Virement"
                              ? `Virement Bancaire${
                                  bankLabel ? ` (${bankLabel})` : ""
                                }`
                              : paymentMode}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* 3. FULL-GRID ACCOUNTING TABLE (EXPANDS VERTICALLY TO FILL PAGE) */}
                    <div
                      className={`border rounded-lg overflow-hidden flex-1 flex flex-col ${
                        isEco ? "border-slate-400" : "border-slate-300"
                      }`}
                    >
                      <table className="w-full h-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr
                            className={
                              isEco
                                ? "bg-slate-100 text-slate-900 border-b border-slate-400 text-[10px] uppercase tracking-wider font-bold"
                                : "bg-[#0B2822] text-white text-[10px] uppercase tracking-wider"
                            }
                          >
                            <th
                              className={`py-2 px-2.5 w-14 border-r ${
                                isEco ? "border-slate-300" : "border-emerald-900"
                              }`}
                            >
                              Code
                            </th>
                            <th
                              className={`py-2 px-2.5 border-r ${
                                isEco ? "border-slate-300" : "border-emerald-900"
                              }`}
                            >
                              Désignation des rubriques
                            </th>
                            <th
                              className={`py-2 px-2.5 text-right border-r ${
                                isEco ? "border-slate-300" : "border-emerald-900"
                              }`}
                            >
                              Base
                            </th>
                            <th
                              className={`py-2 px-2.5 text-right border-r ${
                                isEco ? "border-slate-300" : "border-emerald-900"
                              }`}
                            >
                              Taux
                            </th>
                            <th
                              className={`py-2 px-2.5 text-right border-r ${
                                isEco ? "border-slate-300" : "border-emerald-900"
                              }`}
                            >
                              Gains (+)
                            </th>
                            <th className="py-2 px-2.5 text-right">
                              Retenues (-)
                            </th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-200 font-mono">
                          {/* GAINS */}
                          <tr>
                            <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                              100
                            </td>
                            <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                              Salaire de base
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {formatMad(slip.input.salaire_base)}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {baseLabel}
                            </td>
                            <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                              {formatMad(slip.salaire_base_proratise)}
                            </td>
                            <td className="py-2 px-2.5 text-right"></td>
                          </tr>

                          {slip.prime_anciennete > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                110
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Prime d'ancienneté ({slip.taux_anciennete_pct}%)
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {formatMad(
                                  slip.salaire_base_proratise +
                                    slip.total_heures_supp
                                )}
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {slip.taux_anciennete_pct},00%
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(slip.prime_anciennete)}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {slip.total_heures_supp > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                120
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Heures supplémentaires
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(slip.total_heures_supp)}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {slip.input.prime_imposable > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                130
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Primes imposables
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(slip.input.prime_imposable)}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {slip.avantages_nature > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                140
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Avantages en nature
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(slip.avantages_nature)}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {slip.input.indemnite_transport > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                210
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Indemnité de transport (Exonérée)
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {formatMad(slip.input.indemnite_transport)}
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                Forfait
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(slip.input.indemnite_transport)}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {slip.input.prime_panier > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                220
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Prime de panier
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {formatMad(slip.input.prime_panier)}
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                Forfait
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(slip.input.prime_panier)}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {(slip.input.indemnite_deplacement || 0) > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                230
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Indemnité de déplacement
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {formatMad(
                                  slip.input.indemnite_deplacement || 0
                                )}
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                Forfait
                              </td>
                              <td className="py-2 px-2.5 text-right font-semibold border-r border-slate-200">
                                {formatMad(
                                  slip.input.indemnite_deplacement || 0
                                )}
                              </td>
                              <td className="py-2 px-2.5 text-right"></td>
                            </tr>
                          )}

                          {/* SALAIRE BRUT GLOBAL */}
                          <tr
                            className={`font-bold border-y ${
                              isEco
                                ? "bg-slate-50 border-slate-400"
                                : "bg-[#FAF9F6] border-slate-300"
                            }`}
                          >
                            <td
                              className={`py-2 px-2.5 border-r border-slate-200 ${
                                isEco ? "text-slate-900" : "text-[#0B2822]"
                              }`}
                            >
                              300
                            </td>
                            <td
                              className={`py-2 px-2.5 font-sans border-r border-slate-200 ${
                                isEco ? "text-slate-900" : "text-[#0B2822]"
                              }`}
                            >
                              SALAIRE BRUT GLOBAL (SBG)
                            </td>
                            <td className="py-2 px-2.5 text-right text-[10px] border-r border-slate-200">
                              SBI: {formatMad(slip.salaire_brut_imposable)}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                            <td
                              className={`py-2 px-2.5 text-right border-r border-slate-200 ${
                                isEco ? "text-slate-900" : "text-[#0B2822]"
                              }`}
                            >
                              {formatMad(slip.salaire_brut_global)}
                            </td>
                            <td className="py-2 px-2.5 text-right"></td>
                          </tr>

                          {/* COTISATIONS & IMPOT */}
                          <tr>
                            <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                              410
                            </td>
                            <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                              Cotisation CNSS (Pl. 6000)
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {formatMad(slip.base_cnss_plafonnee)}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {slip.input.exonere_cnss ? "Exon." : "4,29%"}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                            <td className="py-2 px-2.5 text-right">
                              {formatMad(slip.cnss_salariale)}
                            </td>
                          </tr>

                          <tr>
                            <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                              415
                            </td>
                            <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                              Cotisation CNSS IPE (Pl. 6000)
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {formatMad(slip.base_cnss_plafonnee)}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {slip.input.exonere_cnss ? "Exon." : "0,19%"}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                            <td className="py-2 px-2.5 text-right">
                              {formatMad(slip.ipe_salariale)}
                            </td>
                          </tr>

                          <tr>
                            <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                              420
                            </td>
                            <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                              Cotisation AMO
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {formatMad(slip.salaire_brut_imposable)}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {slip.input.exonere_amo ? "Exon." : "2,26%"}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                            <td className="py-2 px-2.5 text-right">
                              {formatMad(slip.amo_salariale)}
                            </td>
                          </tr>

                          {slip.cimr_salariale > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                430
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Retraite Complémentaire CIMR
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {formatMad(slip.salaire_brut_imposable)}
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                {slip.input.taux_cimr_pct}%
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                              <td className="py-2 px-2.5 text-right">
                                {formatMad(slip.cimr_salariale)}
                              </td>
                            </tr>
                          )}

                          {slip.mutuelle_salariale > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                440
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Mutuelle santé
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                Forfait
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                              <td className="py-2 px-2.5 text-right">
                                {formatMad(slip.mutuelle_salariale)}
                              </td>
                            </tr>
                          )}

                          <tr>
                            <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                              500
                            </td>
                            <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                              Impôt sur le Revenu (IR Net)
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {formatMad(slip.salaire_net_imposable)}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200">
                              {slip.input.exonere_ir ? "Exon." : "Barème"}
                            </td>
                            <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                            <td className="py-2 px-2.5 text-right font-semibold">
                              {formatMad(slip.ir_net)}
                            </td>
                          </tr>

                          {/* AVANCES & DETTES / PRETS */}
                          {slip.input.avances_acomptes > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                610
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Avance sur salaire
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                              <td className="py-2 px-2.5 text-right">
                                {formatMad(slip.input.avances_acomptes)}
                              </td>
                            </tr>
                          )}

                          {slip.input.prets_oppositions > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                620
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Retenue prêt / Cession
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                              <td className="py-2 px-2.5 text-right">
                                {formatMad(slip.input.prets_oppositions)}
                              </td>
                            </tr>
                          )}

                          {slip.avantages_nature > 0 && (
                            <tr>
                              <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">
                                630
                              </td>
                              <td className="py-2 px-2.5 font-sans border-r border-slate-200">
                                Reprise avantages en nature
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200">
                                —
                              </td>
                              <td className="py-2 px-2.5 text-right border-r border-slate-200"></td>
                              <td className="py-2 px-2.5 text-right">
                                {formatMad(slip.avantages_nature)}
                              </td>
                            </tr>
                          )}

                          {/* Filler row on print to extend vertical grid lines down to TOTAUX */}
                          <tr className="hidden print:table-row h-full">
                            <td className="border-r border-slate-200"></td>
                            <td className="border-r border-slate-200"></td>
                            <td className="border-r border-slate-200"></td>
                            <td className="border-r border-slate-200"></td>
                            <td className="border-r border-slate-200"></td>
                            <td></td>
                          </tr>
                        </tbody>

                        <tfoot>
                          <tr
                            className={`border-t-2 font-mono font-bold text-slate-900 ${
                              isEco
                                ? "bg-slate-100 border-slate-800"
                                : "bg-[#FAF9F6] border-slate-400"
                            }`}
                          >
                            <td className="py-2.5 px-2.5 border-r border-slate-200"></td>
                            <td className="py-2.5 px-2.5 font-sans border-r border-slate-200">
                              TOTAUX DU MOIS
                            </td>
                            <td className="py-2.5 px-2.5 border-r border-slate-200"></td>
                            <td className="py-2.5 px-2.5 border-r border-slate-200"></td>
                            <td className="py-2.5 px-2.5 text-right border-r border-slate-200">
                              {formatMad(slip.salaire_brut_global)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right">
                              {formatMad(totalRetenues)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* BOTTOM ANCHORED SUMMARY & SIGNATURES */}
                    <div className="space-y-3.5 shrink-0">
                      {/* 4. FIVE-CELL TAX & LEAVE SUMMARY STRIP */}
                      <div
                        className={`${
                          isEco
                            ? "bg-white border-slate-400 divide-slate-300"
                            : "bg-[#FAF9F6] border-slate-300 divide-slate-300"
                        } border rounded-lg py-2.5 px-2 grid grid-cols-5 divide-x text-[10px] text-center font-mono`}
                      >
                        <div className="px-1">
                          <span className="font-sans text-slate-600 block">
                            Brut Imposable :
                          </span>
                          <strong className="text-xs text-slate-900">
                            {formatMad(slip.salaire_brut_imposable)} MAD
                          </strong>
                        </div>
                        <div className="px-1">
                          <span className="font-sans text-slate-600 block">
                            Frais Prof. ({fraisProfPct}%) :
                          </span>
                          <strong className="text-xs text-slate-900">
                            {formatMad(slip.frais_professionnels)} MAD
                          </strong>
                        </div>
                        <div className="px-1">
                          <span className="font-sans text-slate-600 block">
                            Net Imposable :
                          </span>
                          <strong className="text-xs text-slate-900">
                            {formatMad(slip.salaire_net_imposable)} MAD
                          </strong>
                        </div>
                        <div className="px-1">
                          <span className="font-sans text-slate-600 block">
                            Congés Acquis :
                          </span>
                          <strong className="text-xs text-slate-900">
                            +{slip.input.conges_acquis_mois ?? 1.5} j
                            {(slip.input.conges_pris_mois ?? 0) > 0
                              ? ` / -${slip.input.conges_pris_mois} j`
                              : ""}
                          </strong>
                        </div>
                        <div className="px-1">
                          <span className="font-sans text-slate-600 block">
                            Solde Congés :
                          </span>
                          <strong className="text-xs text-slate-900">
                            {slip.conges_solde_restant} jours
                          </strong>
                        </div>
                      </div>

                      {/* 5. SIGNATURES & NET TO PAY CARD */}
                      <div className="flex items-stretch justify-between gap-4">
                        <div className="flex-1 flex flex-col justify-between space-y-2">
                          <div className="grid grid-cols-2 gap-3">
                            <div
                              className={`border border-dashed rounded-lg px-3 py-2 h-20 text-[10px] text-slate-600 ${
                                isEco ? "border-slate-400" : "border-slate-300"
                              }`}
                            >
                              Cachet et signature de l'employeur
                            </div>
                            <div
                              className={`border border-dashed rounded-lg px-3 py-2 h-20 text-[10px] text-slate-600 ${
                                isEco ? "border-slate-400" : "border-slate-300"
                              }`}
                            >
                              Signature du salarié
                            </div>
                          </div>

                          <div className="text-[10px] text-slate-500 flex flex-wrap justify-between gap-2">
                            <span>
                              Pour faire valoir ce que de droit, conservez ce bulletin de paie sans limitation de durée.
                            </span>
                            {paymentMode === "Virement" && slip.input.rib && (
                              <span className="font-mono text-slate-600">
                                RIB : {slip.input.rib}
                              </span>
                            )}
                          </div>
                        </div>

                        {isEco ? (
                          <div className="bg-slate-50 text-slate-900 border-2 border-slate-800 px-6 py-4 rounded-xl flex flex-col justify-center items-center min-w-[235px]">
                            <div className="text-[11px] uppercase tracking-widest text-slate-700 font-bold">
                              NET À PAYER
                            </div>
                            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                              {formatMad(slip.net_a_payer)} MAD
                            </div>
                            <div className="text-[10px] text-slate-600 mt-1">
                              Payé par {paymentMode.toLowerCase()}
                            </div>
                          </div>
                        ) : (
                          <div className="bg-[#0B2822] text-white border-2 border-[#C59B5F] px-6 py-4 rounded-xl flex flex-col justify-center items-center min-w-[235px]">
                            <div className="text-[11px] uppercase tracking-widest text-white font-bold">
                              NET À PAYER
                            </div>
                            <div className="text-2xl font-bold font-mono text-[#E6C792] mt-1">
                              {formatMad(slip.net_a_payer)} MAD
                            </div>
                            <div className="text-[10px] text-emerald-100/80 mt-1">
                              Payé par {paymentMode.toLowerCase()}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: LIVRE DE PAIE LÉGAL */}
      {activeTab === "livre" && (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-5 rounded-2xl border shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">
                Livre de Paie Mensuel — {session.periodLabel}
              </h2>
              <p className="text-[11px] opacity-65">
                Récapitulatif réglementaire complet (Gains, Retenues salariales, Net et Charges patronales)
              </p>
            </div>

            <div className="print:hidden flex items-center gap-2.5">
              <button
                onClick={() => window.print()}
                style={{
                  backgroundColor: "var(--bg-surface-muted)",
                  borderColor: "var(--border-subtle)",
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer</span>
              </button>

              <button
                onClick={handleExportLivreDePaieExcel}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Exporter Livre de Paie (.xlsx)</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-black/[0.02] text-[10px] uppercase">
                  <th className="py-2.5 px-2.5">Mat.</th>
                  <th className="py-2.5 px-2.5">Salarié & Contrat</th>
                  <th className="py-2.5 px-2.5 text-right">Base</th>
                  <th className="py-2.5 px-2.5 text-right">Anc. + Primes</th>
                  <th className="py-2.5 px-2.5 text-right">Brut Global</th>
                  <th className="py-2.5 px-2.5 text-right">Cotis. Sal.</th>
                  <th className="py-2.5 px-2.5 text-right">IR Net</th>
                  <th className="py-2.5 px-2.5 text-right">Net à Payer</th>
                  <th className="py-2.5 px-2.5 text-right">Ch. Patronales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 font-mono">
                {session.payslips.map((p) => (
                  <tr key={p.input.id}>
                    <td className="py-2.5 px-2.5">{p.input.matricule}</td>
                    <td className="py-2.5 px-2.5 font-sans">
                      <span className="font-semibold">
                        {p.input.nom_complet}
                      </span>
                      <span className="ml-1.5 text-[10px] opacity-60">
                        ({p.input.type_contrat || "CDI"})
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right">
                      {formatMad(p.salaire_base_proratise)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right">
                      {formatMad(
                        p.prime_anciennete +
                          p.total_heures_supp +
                          p.input.prime_imposable +
                          p.avantages_nature
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-semibold">
                      {formatMad(p.salaire_brut_global)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right">
                      {formatMad(p.total_cotisations_salariales)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right">
                      {formatMad(p.ir_net)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-bold text-emerald-800">
                      {formatMad(p.net_a_payer)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right">
                      {formatMad(p.total_charges_patronales)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-black/20 bg-black/[0.03] font-mono font-bold">
                  <td colSpan={4} className="py-3 px-2.5 font-sans">
                    TOTAUX GÉNÉRAUX ({session.totals.employeesCount} SALARIÉS)
                  </td>
                  <td className="py-3 px-2.5 text-right">
                    {formatMad(session.totals.totalBrutGlobal)}
                  </td>
                  <td className="py-3 px-2.5 text-right">
                    {formatMad(
                      session.totals.totalCnssSalariale +
                        session.totals.totalIpeSalariale +
                        session.totals.totalAmoSalariale +
                        session.totals.totalCimrSalariale +
                        totalMutuelleSalariale
                    )}
                  </td>
                  <td className="py-3 px-2.5 text-right">
                    {formatMad(session.totals.totalIrNet)}
                  </td>
                  <td className="py-3 px-2.5 text-right text-emerald-800">
                    {formatMad(session.totals.totalNetAPayer)}
                  </td>
                  <td className="py-3 px-2.5 text-right">
                    {formatMad(session.totals.totalChargesPatronales)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ÉTAT DES VIREMENTS BANCAIRES */}
      {activeTab === "virements" && (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-5 rounded-2xl border shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">
                Ordre de Virement Bancaire Collectif — {session.periodLabel}
              </h2>
              <p className="text-[11px] opacity-65">
                {virementPayslips.length} salarié(s) réglé(s) par virement • Montant total à transférer :{" "}
                <strong>{formatMad(totalVirementsMad)} MAD</strong>
              </p>
            </div>

            <div className="print:hidden flex items-center gap-2.5">
              <button
                onClick={() => window.print()}
                style={{
                  backgroundColor: "var(--bg-surface-muted)",
                  borderColor: "var(--border-subtle)",
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer l'ordre</span>
              </button>

              <button
                onClick={handleExportVirementsExcel}
                disabled={virementPayslips.length === 0}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>Exporter Virements (.xlsx)</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-black/[0.02] text-[10px] uppercase">
                  <th className="py-2.5 px-3">Matricule</th>
                  <th className="py-2.5 px-3">Bénéficiaire</th>
                  <th className="py-2.5 px-3">Banque</th>
                  <th className="py-2.5 px-3">RIB (24 chiffres)</th>
                  <th className="py-2.5 px-3">Statut RIB</th>
                  <th className="py-2.5 px-3 text-right">Montant Net (MAD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {virementPayslips.map((p) => {
                  const ribCheck = validateMoroccanRib(p.input.rib);
                  return (
                    <tr key={p.input.id}>
                      <td className="py-2.5 px-3 font-mono">
                        {p.input.matricule}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">
                        {p.input.nom_complet}
                      </td>
                      <td className="py-2.5 px-3">
                        {p.input.banque || ribCheck.detectedBank || "—"}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {p.input.rib || "Non renseigné"}
                      </td>
                      <td className="py-2.5 px-3">
                        {p.input.rib && ribCheck.valid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Valide
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold text-[11px]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            À vérifier
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800">
                        {formatMad(p.net_a_payer)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-black/20 bg-black/[0.03] font-bold">
                  <td colSpan={5} className="py-3 px-3">
                    TOTAL VIREMENTS BANCAIRES ({virementPayslips.length} BÉNÉFICIAIRES)
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-800">
                    {formatMad(totalVirementsMad)} MAD
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {otherPaymentPayslips.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <strong>Note :</strong> {otherPaymentPayslips.length} salarié(s) sont réglés par{" "}
              <strong>Chèque ou Espèces</strong> (exclus de l'ordre de virement bancaire) :{" "}
              {otherPaymentPayslips
                .map(
                  (p) =>
                    `${p.input.nom_complet} (${p.input.mode_paiement} : ${formatMad(
                      p.net_a_payer
                    )} MAD)`
                )
                .join(" • ")}
              .
            </div>
          )}
        </div>
      )}
    </div>
  );
}
