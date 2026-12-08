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
} from "lucide-react";
import {
  ComputedPayslip,
  loadRamSessionFromBrowser,
  validateMoroccanRib,
} from "../lib/moroccanPayrollEngine";

interface DocumentsModuleProps {
  onNavigate: (navId: string) => void;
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
  const [printAllMode, setPrintAllMode] = useState<boolean>(false);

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
          Aucune paie calculée en mémoire RAM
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

  const payslipsToRender = printAllMode ? session.payslips : [activePayslip];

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
    () =>
      virementPayslips.reduce((sum, p) => sum + p.net_a_payer, 0),
    [virementPayslips]
  );

  const totalMutuelleSalariale = useMemo(
    () =>
      session.payslips.reduce((sum, p) => sum + p.mutuelle_salariale, 0),
    [session.payslips]
  );

  const handlePrint = (all: boolean) => {
    setPrintAllMode(all);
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

  return (
    <div className="space-y-6">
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

      {/* TAB 1: BULLETINS DE PAIE A4 */}
      {activeTab === "bulletins" && (
        <div className="space-y-4">
          {/* Controls Bar (Hidden in Print) */}
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="print:hidden p-4 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <User className="w-4 h-4 opacity-65" />
              <span className="text-xs font-semibold">Salarié :</span>
              <select
                value={activePayslip.input.id}
                onChange={(e) => {
                  setPrintAllMode(false);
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

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handlePrint(false)}
                style={{
                  backgroundColor: "var(--bg-surface-muted)",
                  borderColor: "var(--border-subtle)",
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold hover:opacity-90"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer / PDF ce bulletin</span>
              </button>

              <button
                onClick={() => handlePrint(true)}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95"
              >
                <Printer className="w-4 h-4" />
                <span>
                  Imprimer tout le lot ({session.payslips.length} bulletins A4)
                </span>
              </button>
            </div>
          </div>

          {/* Official Moroccan A4 Payslip Sheet(s) */}
          <div className="space-y-8">
            {payslipsToRender.map((slip, index) => {
              const regime = slip.input.regime_remuneration || "Mensuel";
              const contractType = slip.input.type_contrat || "CDI";
              const paymentMode = slip.input.mode_paiement || "Virement";
              const baseLabel =
                regime === "Horaire"
                  ? `${slip.input.heures_travaillees ?? 191} heures`
                  : regime === "Journalier"
                  ? `${slip.input.jours_travailles} jours`
                  : `${slip.input.jours_travailles}/26 jours`;

              return (
                <div
                  key={slip.input.id}
                  className={`bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm p-8 max-w-4xl mx-auto print:shadow-none print:border-slate-400 print:rounded-none print:p-6 ${
                    index > 0 ? "print:break-before-page" : ""
                  }`}
                >
                  {/* Top Header */}
                  <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                    <div>
                      <div className="text-lg font-bold uppercase tracking-wide text-slate-900">
                        {session.companyName}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                        <div>ICE : {session.companyIce}</div>
                        <div>N° Affiliation CNSS : {session.companyCnss}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider">
                        Bulletin de Paie
                      </div>
                      <div className="text-sm font-bold mt-1.5">
                        Période : {session.periodLabel}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Conforme Art. 370 Code du Travail
                      </div>
                    </div>
                  </div>

                  {/* Employee Identity Grid */}
                  <div className="grid grid-cols-2 gap-4 py-4 border-b border-slate-200 text-xs">
                    <div className="space-y-1">
                      <div>
                        <span className="text-slate-500">Matricule :</span>{" "}
                        <strong>{slip.input.matricule}</strong> •{" "}
                        <span className="text-slate-500">Contrat :</span>{" "}
                        <strong>{contractType}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Nom & Prénom :</span>{" "}
                        <strong className="text-sm">{slip.input.nom_complet}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Emploi / Catégorie :</span>{" "}
                        <strong>
                          {slip.input.fonction} ({slip.input.categorie_pro || "Employé"})
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Date d'embauche :</span>{" "}
                        <strong>
                          {slip.input.date_embauche} ({slip.anciennete_annees} an(s))
                        </strong>
                        {slip.input.date_depart && (
                          <span className="text-rose-700 font-semibold ml-2">
                            • Départ : {slip.input.date_depart}
                          </span>
                        )}
                      </div>
                      {slip.input.adresse && (
                        <div className="text-[11px] text-slate-600">
                          <span className="text-slate-500">Adresse :</span>{" "}
                          {slip.input.adresse}
                          {slip.input.ville ? `, ${slip.input.ville}` : ""}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 text-right">
                      <div>
                        <span className="text-slate-500">
                          {slip.input.type_piece || "CIN"} :
                        </span>{" "}
                        <strong className="font-mono">{slip.input.cin || "—"}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">N° CNSS Salarié :</span>{" "}
                        <strong className="font-mono">
                          {slip.input.cnss_number ||
                            (slip.input.exonere_cnss ? "Exonéré" : "—")}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Situation / Charges :</span>{" "}
                        <strong>
                          {slip.input.situation_familiale} ({slip.input.enfants_charge} enf.)
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">
                          Base ({regime}) :
                        </span>{" "}
                        <strong className="font-mono">
                          {formatMad(slip.input.salaire_base)} MAD
                        </strong>
                      </div>
                      {slip.input.departement && (
                        <div className="text-[11px] text-slate-600">
                          <span className="text-slate-500">Service :</span>{" "}
                          {slip.input.departement}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payslip Rubrics Table */}
                  <table className="w-full text-left border-collapse text-xs mt-4">
                    <thead>
                      <tr className="bg-slate-100 border-y border-slate-300 text-[11px] uppercase text-slate-700">
                        <th className="py-2 px-2.5">Code</th>
                        <th className="py-2 px-2.5">Libellé de la rubrique</th>
                        <th className="py-2 px-2.5 text-right">Base / Nombre</th>
                        <th className="py-2 px-2.5 text-right">Taux</th>
                        <th className="py-2 px-2.5 text-right">Gains (+)</th>
                        <th className="py-2 px-2.5 text-right">Retenues (-)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      <tr>
                        <td className="py-2 px-2.5">100</td>
                        <td className="py-2 px-2.5 font-sans">
                          Salaire de base ({baseLabel})
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.input.salaire_base)}
                        </td>
                        <td className="py-2 px-2.5 text-right">{baseLabel}</td>
                        <td className="py-2 px-2.5 text-right font-semibold">
                          {formatMad(slip.salaire_base_proratise)}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                      </tr>

                      {slip.prime_anciennete > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">110</td>
                          <td className="py-2 px-2.5 font-sans">
                            Prime d'ancienneté (Art. 350 Code du Travail)
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(
                              slip.salaire_base_proratise + slip.total_heures_supp
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            {slip.taux_anciennete_pct}%
                          </td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.prime_anciennete)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {slip.total_heures_supp > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">120</td>
                          <td className="py-2 px-2.5 font-sans">
                            Heures supplémentaires (25% / 50% / 100%)
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.total_heures_supp)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {slip.input.prime_imposable > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">130</td>
                          <td className="py-2 px-2.5 font-sans">
                            Primes et gratifications imposables
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.input.prime_imposable)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {slip.avantages_nature > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">140</td>
                          <td className="py-2 px-2.5 font-sans">
                            Avantages en nature (Logement / Véhicule)
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.avantages_nature)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {slip.input.indemnite_transport > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">210</td>
                          <td className="py-2 px-2.5 font-sans">
                            Indemnité de transport (exonérée{" "}
                            {formatMad(slip.indemnite_transport_exoneree)} MAD)
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.input.indemnite_transport)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {slip.input.prime_panier > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">220</td>
                          <td className="py-2 px-2.5 font-sans">
                            Indemnité de panier / nourriture
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.input.prime_panier)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {(slip.input.indemnite_deplacement || 0) > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">230</td>
                          <td className="py-2 px-2.5 font-sans">
                            Indemnité de déplacement / représentation
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right font-semibold">
                            {formatMad(slip.input.indemnite_deplacement || 0)}
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                        </tr>
                      )}

                      {/* Subtotal Brut */}
                      <tr className="bg-slate-50 font-bold border-y border-slate-300">
                        <td className="py-2 px-2.5">300</td>
                        <td className="py-2 px-2.5 font-sans">
                          SALAIRE BRUT GLOBAL (SBG)
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          SBI: {formatMad(slip.salaire_brut_imposable)}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.salaire_brut_global)}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                      </tr>

                      {/* Deductions */}
                      <tr>
                        <td className="py-2 px-2.5">410</td>
                        <td className="py-2 px-2.5 font-sans">
                          Cotisation CNSS Prestations Sociales (Plafond 6 000 MAD)
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.base_cnss_plafonnee)}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {slip.input.exonere_cnss ? "Exonéré" : "4,29%"}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.cnss_salariale)}
                        </td>
                      </tr>

                      <tr>
                        <td className="py-2 px-2.5">415</td>
                        <td className="py-2 px-2.5 font-sans">
                          Cotisation CNSS Indemnité Perte d'Emploi (IPE)
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.base_cnss_plafonnee)}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {slip.input.exonere_cnss ? "Exonéré" : "0,19%"}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.ipe_salariale)}
                        </td>
                      </tr>

                      <tr>
                        <td className="py-2 px-2.5">420</td>
                        <td className="py-2 px-2.5 font-sans">
                          Cotisation Assurance Maladie Obligatoire (AMO)
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.salaire_brut_imposable)}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {slip.input.exonere_amo ? "Exonéré" : "2,26%"}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.amo_salariale)}
                        </td>
                      </tr>

                      {slip.cimr_salariale > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">430</td>
                          <td className="py-2 px-2.5 font-sans">
                            Cotisation Retraite Complémentaire CIMR
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(slip.salaire_brut_imposable)}
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            {slip.input.taux_cimr_pct}%
                          </td>
                          <td className="py-2 px-2.5 text-right"></td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(slip.cimr_salariale)}
                          </td>
                        </tr>
                      )}

                      {slip.mutuelle_salariale > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">440</td>
                          <td className="py-2 px-2.5 font-sans">
                            Mutuelle / Assurance Groupe (Part salariale)
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">Forfait</td>
                          <td className="py-2 px-2.5 text-right"></td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(slip.mutuelle_salariale)}
                          </td>
                        </tr>
                      )}

                      <tr>
                        <td className="py-2 px-2.5">500</td>
                        <td className="py-2 px-2.5 font-sans">
                          Impôt sur le Revenu (IR Net — SNI :{" "}
                          {formatMad(slip.salaire_net_imposable)} MAD
                          {slip.deduction_pret_logement > 0
                            ? ` | Déd. prêt log. : -${formatMad(
                                slip.deduction_pret_logement
                              )}`
                            : ""}
                          )
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.salaire_net_imposable)}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {slip.input.exonere_ir ? "Exonéré" : "Barème 2026"}
                        </td>
                        <td className="py-2 px-2.5 text-right"></td>
                        <td className="py-2 px-2.5 text-right">
                          {formatMad(slip.ir_net)}
                        </td>
                      </tr>

                      {slip.input.avances_acomptes > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">610</td>
                          <td className="py-2 px-2.5 font-sans">
                            Avances et acomptes sur salaire récupérés
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right"></td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(slip.input.avances_acomptes)}
                          </td>
                        </tr>
                      )}

                      {slip.input.prets_oppositions > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">620</td>
                          <td className="py-2 px-2.5 font-sans">
                            Prêts & Oppositions / Saisies-arrêts
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right"></td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(slip.input.prets_oppositions)}
                          </td>
                        </tr>
                      )}

                      {slip.avantages_nature > 0 && (
                        <tr>
                          <td className="py-2 px-2.5">630</td>
                          <td className="py-2 px-2.5 font-sans">
                            Reprise avantages en nature déjà perçus
                          </td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right">—</td>
                          <td className="py-2 px-2.5 text-right"></td>
                          <td className="py-2 px-2.5 text-right">
                            {formatMad(slip.avantages_nature)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  {/* Congés Payés Summary Strip (Obligatoire Art. 370) */}
                  <div className="mt-4 p-2.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-4 gap-2 text-[11px] text-center">
                    <div>
                      <span className="text-slate-500 block">
                        Congés Solde Antérieur
                      </span>
                      <strong className="font-mono">
                        {slip.input.conges_solde_anterieur ?? 0} j
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        Acquis du mois
                      </span>
                      <strong className="font-mono">
                        +{slip.input.conges_acquis_mois ?? 1.5} j
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Congés Pris</span>
                      <strong className="font-mono">
                        -{slip.input.conges_pris_mois ?? 0} j
                      </strong>
                    </div>
                    <div className="border-l border-slate-300">
                      <span className="text-slate-600 font-semibold block">
                        Solde Congés Restant
                      </span>
                      <strong className="font-mono text-slate-900">
                        {slip.conges_solde_restant} jours
                      </strong>
                    </div>
                  </div>

                  {/* Bottom Net & Payment Footer */}
                  <div className="mt-4 pt-4 border-t-2 border-slate-900 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs space-y-1">
                      <div>
                        <span className="text-slate-500">Mode de paiement :</span>{" "}
                        <strong>
                          {paymentMode === "Virement"
                            ? "Virement Bancaire"
                            : paymentMode}
                        </strong>
                        {slip.input.banque && paymentMode === "Virement" && (
                          <span className="text-slate-600">
                            {" "}
                            ({slip.input.banque})
                          </span>
                        )}
                      </div>
                      {paymentMode === "Virement" && (
                        <div>
                          <span className="text-slate-500">RIB :</span>{" "}
                          <span className="font-mono">
                            {slip.input.rib || "Non renseigné"}
                          </span>
                        </div>
                      )}
                      <div className="text-[11px] text-slate-500 pt-1">
                        Pour faire valoir ce que de droit, conservez ce bulletin de paie sans limitation de durée.
                      </div>
                    </div>

                    <div className="bg-slate-900 text-white px-6 py-3.5 rounded-xl text-right">
                      <div className="text-[10px] uppercase tracking-wider text-slate-300">
                        Net à Payer (MAD)
                      </div>
                      <div className="text-xl font-bold font-mono">
                        {formatMad(slip.net_a_payer)} MAD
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
                      <span className="font-semibold">{p.input.nom_complet}</span>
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
