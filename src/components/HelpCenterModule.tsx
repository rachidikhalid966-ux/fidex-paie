import React from "react";
import {
  HelpCircle,
  Download,
  Scale,
  Percent,
  FileSpreadsheet,
  Calculator,
  ArrowRight,
} from "lucide-react";
import { downloadExcelTemplate } from "../lib/moroccanPayrollEngine";

interface HelpCenterModuleProps {
  onNavigate: (navId: string) => void;
}

export default function HelpCenterModule({
  onNavigate,
}: HelpCenterModuleProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Centre d'aide & Référentiel Paie Maroc 2026
          </h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Guide pratique du moteur de calcul FIDEX PAIE et barèmes légaux en vigueur
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => downloadExcelTemplate("MODELE")}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold shadow-sm hover:opacity-90"
          >
            <Download className="w-4 h-4 text-[#C59B5F]" />
            <span>Télécharger le modèle Excel (.xlsx)</span>
          </button>

          <button
            onClick={() => onNavigate("payroll")}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95"
          >
            <Calculator className="w-4 h-4" />
            <span>Ouvrir l'atelier de paie</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2-Column Legal & Technical Reference Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Barème IR 2026 */}
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-6 rounded-2xl border shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                Barème mensuel de l'IR (Loi de Finances 2026)
              </h2>
              <p className="text-[11px] opacity-65">
                Code Général des Impôts (CGI Art. 59, 73 et 74)
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-black/[0.02] border-b border-black/10 text-[10px] uppercase">
                  <th className="py-2 px-3">Tranche SNI Mensuel (MAD)</th>
                  <th className="py-2 px-3 text-right">Taux</th>
                  <th className="py-2 px-3 text-right">Somme à déduire</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 font-mono">
                <tr>
                  <td className="py-2 px-3">0,00 — 3 333,33</td>
                  <td className="py-2 px-3 text-right">0%</td>
                  <td className="py-2 px-3 text-right">0,00</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">3 333,34 — 5 000,00</td>
                  <td className="py-2 px-3 text-right">10%</td>
                  <td className="py-2 px-3 text-right">333,33</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">5 000,01 — 6 666,67</td>
                  <td className="py-2 px-3 text-right">20%</td>
                  <td className="py-2 px-3 text-right">833,33</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">6 666,68 — 8 333,33</td>
                  <td className="py-2 px-3 text-right">30%</td>
                  <td className="py-2 px-3 text-right">1 500,00</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">8 333,34 — 15 000,00</td>
                  <td className="py-2 px-3 text-right">34%</td>
                  <td className="py-2 px-3 text-right">1 833,33</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">Plus de 15 000,00</td>
                  <td className="py-2 px-3 text-right">37%</td>
                  <td className="py-2 px-3 text-right">2 283,33</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="text-[11px] opacity-75 space-y-1">
            <div>
              • <strong>Frais professionnels :</strong> 35% si SBI ≤ 6 500 MAD/mois, sinon 25% (plafond 2 916,67 MAD/mois).
            </div>
            <div>
              • <strong>Charges de famille :</strong> 41,67 MAD/mois par personne à charge (plafond 6 personnes = 250 MAD/mois).
            </div>
          </div>
        </div>

        {/* Card 2: Taux Sociaux CNSS / AMO 2026 */}
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-6 rounded-2xl border shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                Taux de cotisations sociales CNSS & AMO
              </h2>
              <p className="text-[11px] opacity-65">
                Plafond prestations sociales & IPE : 6 000,00 MAD / mois
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-black/[0.02] border-b border-black/10 text-[10px] uppercase">
                  <th className="py-2 px-3">Cotisation</th>
                  <th className="py-2 px-3 text-right">Part Salarié</th>
                  <th className="py-2 px-3 text-right">Part Patronale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 font-mono">
                <tr>
                  <td className="py-2 px-3 font-sans">
                    Prestations Sociales (Plaf. 6 000 MAD)
                  </td>
                  <td className="py-2 px-3 text-right">4,29%</td>
                  <td className="py-2 px-3 text-right">8,98%</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans">
                    Indemnité Perte d'Emploi IPE (Plaf. 6 000 MAD)
                  </td>
                  <td className="py-2 px-3 text-right">0,19%</td>
                  <td className="py-2 px-3 text-right">0,38%</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans">
                    Allocations Familiales (Non plafonné)
                  </td>
                  <td className="py-2 px-3 text-right">0,00%</td>
                  <td className="py-2 px-3 text-right">6,40%</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans">
                    Taxe Formation Prof. TFP (Non plafonné)
                  </td>
                  <td className="py-2 px-3 text-right">0,00%</td>
                  <td className="py-2 px-3 text-right">1,60%</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans">
                    AMO Obligatoire (Non plafonné)
                  </td>
                  <td className="py-2 px-3 text-right">2,26%</td>
                  <td className="py-2 px-3 text-right">2,26%</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans">
                    Participation AMO Solidarité (Non plafonné)
                  </td>
                  <td className="py-2 px-3 text-right">0,00%</td>
                  <td className="py-2 px-3 text-right">1,85%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="text-[11px] opacity-75 space-y-1">
            <div>
              • <strong>Prime d'ancienneté (Art. 350) :</strong> 5% (≥ 2 ans), 10% (≥ 5 ans), 15% (≥ 12 ans), 20% (≥ 20 ans), 25% (≥ 25 ans).
            </div>
            <div>
              • <strong>Exonérations :</strong> Transport plafonné à 500 MAD/mois, Panier plafonné à 34,20 MAD/jour travaillé.
            </div>
          </div>
        </div>
      </div>

      {/* Workflow Guide Card */}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="p-6 rounded-2xl border shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#C59B5F]" />
          <h3 className="text-sm font-bold">
            Cycle mensuel recommandé pour votre cabinet
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-black/[0.02] border border-black/5">
            <div className="font-bold text-emerald-800">1. Préparation</div>
            <p className="opacity-70 mt-1">
              Téléchargez le modèle Excel, renseignez les variables du mois et importez-le dans « Traitement de la paie ».
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-black/[0.02] border border-black/5">
            <div className="font-bold text-emerald-800">2. Contrôle & Validation</div>
            <p className="opacity-70 mt-1">
              Vérifiez les alertes SMIG/CIN, consultez le détail de chaque bulletin et cliquez sur « Valider la paie (Checker) ».
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-black/[0.02] border border-black/5">
            <div className="font-bold text-emerald-800">3. Édition Légale</div>
            <p className="opacity-70 mt-1">
              Imprimez les bulletins A4 en PDF, exportez le Livre de Paie et le fichier des virements bancaires RIB.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-black/[0.02] border border-black/5">
            <div className="font-bold text-emerald-800">4. Déclarations & OD</div>
            <p className="opacity-70 mt-1">
              Exportez les fichiers Damancom, SIMPL-IR et l'écriture comptable OD équilibrée selon le plan CGNC.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
