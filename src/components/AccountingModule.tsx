import React, { useMemo } from "react";
import * as XLSX from "xlsx";
import {
  BookOpenCheck,
  Download,
  Calculator,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { loadRamSessionFromBrowser } from "../lib/moroccanPayrollEngine";

interface AccountingModuleProps {
  onNavigate: (navId: string) => void;
}

interface CgncJournalLine {
  journal: string;
  dateEcriture: string;
  compte: string;
  intituleCompte: string;
  libelleEcriture: string;
  debit: number;
  credit: number;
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

export default function AccountingModule({
  onNavigate,
}: AccountingModuleProps) {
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
          Aucune écriture de paie à comptabiliser
        </h2>
        <p className="text-xs opacity-70 leading-relaxed">
          Traitez d'abord la paie du mois en RAM pour générer automatiquement l'écriture OD équilibrée selon le Plan Comptable Général Marocain (CGNC).
        </p>
        <button
          onClick={() => onNavigate("payroll")}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold"
        >
          <Calculator className="w-4 h-4" />
          <span>Calculer la paie du mois →</span>
        </button>
      </div>
    );
  }

  const journalLines: CgncJournalLine[] = useMemo(() => {
    const lastDay = new Date(
      session.periodYear,
      session.periodMonth,
      0
    ).getDate();
    const dateStr = `${String(lastDay).padStart(2, "0")}/${String(
      session.periodMonth
    ).padStart(2, "0")}/${session.periodYear}`;
    const labelBase = `PAIE ${session.periodLabel.toUpperCase()} - ${
      session.companyName
    }`;

    const totalAvances = round2(
      session.payslips.reduce((s, p) => s + p.input.avances_acomptes, 0)
    );
    const totalOppositions = round2(
      session.payslips.reduce((s, p) => s + p.input.prets_oppositions, 0)
    );
    const totalCimr = round2(
      session.payslips.reduce(
        (s, p) => s + p.cimr_salariale + p.cimr_patronale,
        0
      )
    );
    const totalCnssAmoOrganisme = round2(
      session.payslips.reduce(
        (s, p) =>
          s +
          p.cnss_salariale +
          p.ipe_salariale +
          p.amo_salariale +
          p.cnss_patronale +
          p.allocations_familiales +
          p.ipe_patronale +
          p.tfp_patronale +
          p.amo_patronale +
          p.amo_solidarite,
        0
      )
    );

    const lines: CgncJournalLine[] = [
      {
        journal: "OD",
        dateEcriture: dateStr,
        compte: "61710000",
        intituleCompte: "Rémunérations du personnel",
        libelleEcriture: `${labelBase} — Salaire Brut Global`,
        debit: session.totals.totalBrutGlobal,
        credit: 0,
      },
      {
        journal: "OD",
        dateEcriture: dateStr,
        compte: "61740000",
        intituleCompte: "Charges sociales",
        libelleEcriture: `${labelBase} — Cotisations Patronales`,
        debit: session.totals.totalChargesPatronales,
        credit: 0,
      },
      {
        journal: "OD",
        dateEcriture: dateStr,
        compte: "44320000",
        intituleCompte: "Rémunérations dues au personnel",
        libelleEcriture: `${labelBase} — Net à Payer`,
        debit: 0,
        credit: session.totals.totalNetAPayer,
      },
    ];

    if (totalAvances > 0) {
      lines.push({
        journal: "OD",
        dateEcriture: dateStr,
        compte: "34310000",
        intituleCompte: "Avances et acomptes au personnel",
        libelleEcriture: `${labelBase} — Récupération avances`,
        debit: 0,
        credit: totalAvances,
      });
    }

    if (totalOppositions > 0) {
      lines.push({
        journal: "OD",
        dateEcriture: dateStr,
        compte: "44340000",
        intituleCompte: "Oppositions sur salaires",
        libelleEcriture: `${labelBase} — Retenues prêts & oppositions`,
        debit: 0,
        credit: totalOppositions,
      });
    }

    lines.push({
      journal: "OD",
      dateEcriture: dateStr,
      compte: "44410000",
      intituleCompte: "Caisse Nationale de Sécurité Sociale (CNSS / AMO)",
      libelleEcriture: `${labelBase} — Cotisations sociales dues`,
      debit: 0,
      credit: totalCnssAmoOrganisme,
    });

    if (totalCimr > 0) {
      lines.push({
        journal: "OD",
        dateEcriture: dateStr,
        compte: "44430000",
        intituleCompte: "Caisses de retraite (CIMR)",
        libelleEcriture: `${labelBase} — Cotisations CIMR dues`,
        debit: 0,
        credit: totalCimr,
      });
    }

    lines.push({
      journal: "OD",
      dateEcriture: dateStr,
      compte: "44525000",
      intituleCompte: "État, Impôt sur le revenu (IR)",
      libelleEcriture: `${labelBase} — IR retenu à la source`,
      debit: 0,
      credit: session.totals.totalIrNet,
    });

    return lines;
  }, [session]);

  const totalDebit = round2(
    journalLines.reduce((sum, line) => sum + line.debit, 0)
  );
  const totalCredit = round2(
    journalLines.reduce((sum, line) => sum + line.credit, 0)
  );
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  const handleExportCgncExcel = () => {
    const rows = journalLines.map((l) => ({
      Journal: l.journal,
      Date: l.dateEcriture,
      Compte_CGNC: l.compte,
      Intitule_Compte: l.intituleCompte,
      Libelle_Ecriture: l.libelleEcriture,
      Debit_MAD: l.debit,
      Credit_MAD: l.credit,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "OD_Paie_CGNC");
    XLSX.writeFile(
      wb,
      `Ecriture_Comptable_CGNC_${session.companyName.replace(/\s+/g, "_")}_${
        session.periodYear
      }_${String(session.periodMonth).padStart(2, "0")}.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Comptabilisation de la paie (CGNC)
          </h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Journal des Opérations Diverses (OD) — {session.companyName} • {session.periodLabel}
          </p>
        </div>

        <button
          onClick={handleExportCgncExcel}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95"
        >
          <Download className="w-4 h-4" />
          <span>Exporter l'écriture comptable (.xlsx)</span>
        </button>
      </div>

      {/* Balance Verification Banner */}
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>
            {isBalanced
              ? "Écriture comptable parfaitement équilibrée (Débit = Crédit)"
              : "Attention : écart d'arrondi détecté"}
          </span>
        </div>
        <div className="font-mono font-bold">
          Écart : {formatMad(Math.abs(totalDebit - totalCredit))} MAD
        </div>
      </div>

      {/* CGNC Journal Table */}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="rounded-2xl border shadow-sm overflow-hidden"
      >
        <div className="p-4 border-b border-black/5 flex items-center gap-2">
          <BookOpenCheck className="w-4 h-4 text-[#C59B5F]" />
          <span className="text-xs font-bold">
            Pièce comptable OD — Plan Comptable Général Marocain (CGNC)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-black/10 bg-black/[0.02] text-[11px] uppercase opacity-70">
                <th className="py-3 px-3">Jnl</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Compte</th>
                <th className="py-3 px-3">Intitulé du compte CGNC</th>
                <th className="py-3 px-3">Libellé de l'écriture</th>
                <th className="py-3 px-3 text-right">Débit (MAD)</th>
                <th className="py-3 px-3 text-right">Crédit (MAD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {journalLines.map((line, idx) => (
                <tr key={idx} className="hover:bg-black/[0.015]">
                  <td className="py-3 px-3 font-mono font-bold">
                    {line.journal}
                  </td>
                  <td className="py-3 px-3 font-mono opacity-75">
                    {line.dateEcriture}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-emerald-800">
                    {line.compte}
                  </td>
                  <td className="py-3 px-3 font-semibold">
                    {line.intituleCompte}
                  </td>
                  <td className="py-3 px-3 opacity-80">
                    {line.libelleEcriture}
                  </td>
                  <td className="py-3 px-3 font-mono text-right font-semibold">
                    {line.debit > 0 ? formatMad(line.debit) : "—"}
                  </td>
                  <td className="py-3 px-3 font-mono text-right font-semibold">
                    {line.credit > 0 ? formatMad(line.credit) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#0B2822] text-[#E6C792] font-mono font-bold">
                <td colSpan={5} className="py-3.5 px-3 font-sans">
                  TOTAUX PIÈCE COMPTABLE OD
                </td>
                <td className="py-3.5 px-3 text-right">
                  {formatMad(totalDebit)}
                </td>
                <td className="py-3.5 px-3 text-right">
                  {formatMad(totalCredit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
