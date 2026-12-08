import React, { useMemo } from "react";
import * as XLSX from "xlsx";
import {
  FileCheck2,
  Download,
  Calculator,
  AlertCircle,
  Building2,
  Landmark,
  AlertTriangle,
} from "lucide-react";
import { loadRamSessionFromBrowser } from "../lib/moroccanPayrollEngine";

interface DeclarationsModuleProps {
  onNavigate: (navId: string) => void;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function formatMad(value: number): string {
  return value.toLocaleString("fr-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function DeclarationsModule({
  onNavigate,
}: DeclarationsModuleProps) {
  const session = useMemo(() => loadRamSessionFromBrowser(), []);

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
          Aucune donnée de paie en mémoire RAM
        </h2>
        <p className="text-xs opacity-70 leading-relaxed">
          Calculez d'abord la paie du mois pour générer automatiquement le bordereau Damancom (CNSS/AMO) et l'état DGI SIMPL-IR / 9421.
        </p>
        <button
          onClick={() => onNavigate("payroll")}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold"
        >
          <Calculator className="w-4 h-4" />
          <span>Lancer le calcul de la paie →</span>
        </button>
      </div>
    );
  }

  // Aggregate CNSS / AMO / IPE / TFP details & exemptions
  const cnssBreakdown = useMemo(() => {
    const sumBasePlaf = round2(
      session.payslips.reduce((s, p) => s + p.base_cnss_plafonnee, 0)
    );
    const sumSbi = session.totals.totalBrutImposable;

    const allocFam = round2(
      session.payslips.reduce((s, p) => s + p.allocations_familiales, 0)
    );
    const prestSocSal = session.totals.totalCnssSalariale;
    const prestSocPat = round2(
      session.payslips.reduce((s, p) => s + p.cnss_patronale, 0)
    );
    const tfp = round2(
      session.payslips.reduce((s, p) => s + p.tfp_patronale, 0)
    );
    const amoSal = session.totals.totalAmoSalariale;
    const amoPat = round2(
      session.payslips.reduce((s, p) => s + p.amo_patronale, 0)
    );
    const amoSolidarite = round2(
      session.payslips.reduce((s, p) => s + p.amo_solidarite, 0)
    );
    const ipeSal = session.totals.totalIpeSalariale;
    const ipePat = round2(
      session.payslips.reduce((s, p) => s + p.ipe_patronale, 0)
    );

    const totalDamancom = round2(
      allocFam +
        prestSocSal +
        prestSocPat +
        tfp +
        amoSal +
        amoPat +
        amoSolidarite +
        ipeSal +
        ipePat
    );

    const exoneresCnssCount = session.payslips.filter(
      (p) => p.input.exonere_cnss
    ).length;

    return {
      sumBasePlaf,
      sumSbi,
      allocFam,
      prestSocSal,
      prestSocPat,
      tfp,
      amoSal,
      amoPat,
      amoSolidarite,
      ipeSal,
      ipePat,
      totalDamancom,
      exoneresCnssCount,
    };
  }, [session]);

  const irSummary = useMemo(() => {
    const totalSni = round2(
      session.payslips.reduce((s, p) => s + p.salaire_net_imposable, 0)
    );
    const totalPretLogement = round2(
      session.payslips.reduce((s, p) => s + p.deduction_pret_logement, 0)
    );
    const exoneresIrCount = session.payslips.filter(
      (p) => p.input.exonere_ir
    ).length;
    const missingAddressCount = session.payslips.filter(
      (p) => !p.input.adresse || p.input.adresse.trim().length === 0
    ).length;

    return {
      totalSni,
      totalPretLogement,
      exoneresIrCount,
      missingAddressCount,
    };
  }, [session]);

  const handleExportDamancom = () => {
    const rows = session.payslips.map((p) => {
      const partSal = round2(
        p.cnss_salariale + p.ipe_salariale + p.amo_salariale
      );
      const partPat = round2(
        p.cnss_patronale +
          p.allocations_familiales +
          p.tfp_patronale +
          p.amo_patronale +
          p.amo_solidarite +
          p.ipe_patronale
      );

      let regimeCnss = "Régime Général";
      if (p.input.exonere_cnss && p.input.exonere_amo) {
        regimeCnss = `Exonéré CNSS & AMO (${p.input.type_contrat || "Stage"})`;
      } else if (p.input.exonere_cnss) {
        regimeCnss = `Exonéré CNSS / AMO due (${p.input.type_contrat || "ANAPEC"})`;
      }

      return {
        Num_Affiliation_Employeur: session.companyCnss,
        Periode: `${session.periodYear}${String(session.periodMonth).padStart(
          2,
          "0"
        )}`,
        Num_CNSS_Salarie:
          p.input.cnss_number ||
          (p.input.exonere_cnss ? "EXONERE" : "A_COMPLETER"),
        Nom_Prenom: p.input.nom_complet,
        Type_Piece: p.input.type_piece || "CIN",
        Numero_Piece: p.input.cin || "A_COMPLETER",
        Type_Contrat: p.input.type_contrat || "CDI",
        Regime_Assujettissement: regimeCnss,
        Date_Entree: p.input.date_embauche,
        Date_Sortie: p.input.date_depart || "",
        Jours_Declares: p.input.jours_travailles,
        Salaire_Brut_Imposable_MAD: p.salaire_brut_imposable,
        Salaire_Plafonne_6000_MAD: p.base_cnss_plafonnee,
        Part_Salariale_CNSS_AMO_IPE: partSal,
        Part_Patronale_Totale: partPat,
        Total_Cotisations_MAD: round2(partSal + partPat),
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TDS_Damancom");
    XLSX.writeFile(
      wb,
      `Declaration_CNSS_Damancom_${session.companyName.replace(/\s+/g, "_")}_${
        session.periodYear
      }_${String(session.periodMonth).padStart(2, "0")}.xlsx`
    );
  };

  const handleExportSimplIr = () => {
    const rows = session.payslips.map((p) => ({
      ICE_Employeur: session.companyIce,
      Periode: session.periodLabel,
      Type_Piece: p.input.type_piece || "CIN",
      Numero_Piece: p.input.cin || "A_COMPLETER",
      Nom_Prenom: p.input.nom_complet,
      Adresse_Domicile: p.input.adresse || "A_COMPLETER",
      Ville: p.input.ville || "",
      Type_Contrat: p.input.type_contrat || "CDI",
      Date_Entree: p.input.date_embauche,
      Date_Sortie: p.input.date_depart || "",
      Situation_Familiale: p.input.situation_familiale,
      Enfants_Charge: p.input.enfants_charge,
      Salaire_Brut_Global_MAD: p.salaire_brut_global,
      Avantages_Nature_MAD: p.avantages_nature,
      Indemnites_Exonerees_MAD: round2(
        p.indemnite_transport_exoneree +
          p.prime_panier_exoneree +
          p.indemnite_deplacement_exoneree
      ),
      Salaire_Brut_Imposable_MAD: p.salaire_brut_imposable,
      Cotisations_Sociales_Mutuelle_Deductibles: p.total_cotisations_salariales,
      Frais_Professionnels_MAD: p.frais_professionnels,
      Deduction_Interets_Pret_Logement_MAD: p.deduction_pret_logement,
      Salaire_Net_Imposable_MAD: p.salaire_net_imposable,
      Statut_Fiscal_IR: p.input.exonere_ir
        ? `Exonéré IR (${p.input.type_contrat || "ANAPEC/Stage"})`
        : "Imposable Barème 2026",
      IR_Retenu_Source_MAD: p.ir_net,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SIMPL_IR_Etat9421");
    XLSX.writeFile(
      wb,
      `Declaration_DGI_SIMPL_IR_9421_${session.companyName.replace(
        /\s+/g,
        "_"
      )}_${session.periodYear}_${String(session.periodMonth).padStart(
        2,
        "0"
      )}.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Déclarations sociales & fiscales
          </h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            {session.companyName} (ICE : {session.companyIce}) • {session.periodLabel}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CARD 1: CNSS DAMANCOM */}
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-6 rounded-2xl border shadow-sm flex flex-col justify-between space-y-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold">
                    Échéance : Avant le 15 du mois suivant
                  </span>
                  <h2 className="text-base font-bold mt-1">
                    Bordereau CNSS & AMO (Portail Damancom)
                  </h2>
                </div>
              </div>
            </div>

            {cnssBreakdown.exoneresCnssCount > 0 && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                <strong>Note :</strong> {cnssBreakdown.exoneresCnssCount} salarié(s) sous contrat exonéré (ANAPEC / Stage) inclus avec leur régime spécifique.
              </div>
            )}

            <div className="overflow-x-auto border rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-black/[0.02] border-b border-black/5 text-[10px] uppercase">
                    <th className="py-2.5 px-3">Branche CNSS</th>
                    <th className="py-2.5 px-3 text-right">Salarié</th>
                    <th className="py-2.5 px-3 text-right">Employeur</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 font-mono">
                  <tr>
                    <td className="py-2 px-3 font-sans">
                      Allocations Familiales (6,40%)
                    </td>
                    <td className="py-2 px-3 text-right">0,00</td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.allocFam)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {formatMad(cnssBreakdown.allocFam)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans">
                      Prestations Sociales (4,29% / 8,98%)
                    </td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.prestSocSal)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.prestSocPat)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {formatMad(
                        cnssBreakdown.prestSocSal + cnssBreakdown.prestSocPat
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans">
                      Taxe Formation Prof. TFP (1,60%)
                    </td>
                    <td className="py-2 px-3 text-right">0,00</td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.tfp)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {formatMad(cnssBreakdown.tfp)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans">
                      AMO Obligatoire (2,26% / 2,26%)
                    </td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.amoSal)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.amoPat)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {formatMad(cnssBreakdown.amoSal + cnssBreakdown.amoPat)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans">
                      Participation AMO Solidarité (1,85%)
                    </td>
                    <td className="py-2 px-3 text-right">0,00</td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.amoSolidarite)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {formatMad(cnssBreakdown.amoSolidarite)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans">
                      Indemnité Perte d'Emploi IPE (0,19% / 0,38%)
                    </td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.ipeSal)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {formatMad(cnssBreakdown.ipePat)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {formatMad(cnssBreakdown.ipeSal + cnssBreakdown.ipePat)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-[#0B2822] text-[#E6C792] font-mono font-bold">
                    <td colSpan={3} className="py-3 px-3 font-sans">
                      TOTAL BORDEREAU CNSS À PAYER
                    </td>
                    <td className="py-3 px-3 text-right">
                      {formatMad(cnssBreakdown.totalDamancom)} MAD
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <button
            onClick={handleExportDamancom}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="w-full py-2.5 px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition"
          >
            <Download className="w-4 h-4" />
            <span>Exporter fichier Télédéclaration Damancom (.xlsx)</span>
          </button>
        </div>

        {/* CARD 2: DGI SIMPL-IR */}
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-6 rounded-2xl border shadow-sm flex flex-col justify-between space-y-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 text-[10px] font-bold">
                    Échéance : Avant la fin du mois suivant
                  </span>
                  <h2 className="text-base font-bold mt-1">
                    Déclaration IR & État 9421 (Portail DGI SIMPL-IR)
                  </h2>
                </div>
              </div>
            </div>

            {irSummary.missingAddressCount > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  {irSummary.missingAddressCount} salarié(s) sans adresse renseignée (champ requis par la DGI pour l'État 9421 annuel).
                </span>
              </div>
            )}

            <div className="divide-y divide-black/5 border rounded-xl text-xs">
              <div className="p-3 flex justify-between">
                <span className="opacity-75">
                  Effectif déclaré (dont {irSummary.exoneresIrCount} exonéré(s) IR)
                </span>
                <strong className="font-mono">
                  {session.totals.employeesCount} salarié(s)
                </strong>
              </div>
              <div className="p-3 flex justify-between">
                <span className="opacity-75">
                  Revenu Brut Global versé (SBG)
                </span>
                <strong className="font-mono">
                  {formatMad(session.totals.totalBrutGlobal)} MAD
                </strong>
              </div>
              <div className="p-3 flex justify-between">
                <span className="opacity-75">
                  Revenu Brut Imposable (SBI)
                </span>
                <strong className="font-mono">
                  {formatMad(session.totals.totalBrutImposable)} MAD
                </strong>
              </div>
              {irSummary.totalPretLogement > 0 && (
                <div className="p-3 flex justify-between text-emerald-700">
                  <span>Déduction intérêts prêt logement</span>
                  <strong className="font-mono">
                    -{formatMad(irSummary.totalPretLogement)} MAD
                  </strong>
                </div>
              )}
              <div className="p-3 flex justify-between">
                <span className="opacity-75">
                  Total Revenu Net Imposable (SNI)
                </span>
                <strong className="font-mono">
                  {formatMad(irSummary.totalSni)} MAD
                </strong>
              </div>
              <div className="p-3.5 flex justify-between bg-[#0B2822] text-[#E6C792] font-bold rounded-b-xl">
                <span>MONTANT IR RETENU À LA SOURCE</span>
                <span className="font-mono">
                  {formatMad(session.totals.totalIrNet)} MAD
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-black/[0.02] border border-black/5 text-[11px] opacity-75 leading-relaxed">
              Calculé selon le barème mensuel de la Loi de Finances 2026 (tranche exonérée jusqu'à 3 333,33 MAD/mois, frais professionnels 35%/25% plafonnés à 2 916,67 MAD et déductions famille de 41,67 MAD/personne).
            </div>
          </div>

          <button
            onClick={handleExportSimplIr}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="w-full py-2.5 px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Exporter état nominatif SIMPL-IR / 9421 (.xlsx)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
