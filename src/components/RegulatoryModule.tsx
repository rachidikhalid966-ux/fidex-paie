import React, { useEffect, useState } from "react";
import {
  Scale,
  CheckCircle2,
  Clock,
  Sparkles,
  Search,
  ShieldCheck,
  FileText,
  Check,
  Eye,
  X,
  AlertCircle,
} from "lucide-react";
import { supabase, ThemeId } from "../lib/supabase";

export interface RegulatoryRule {
  id: string;
  workspace_id: string | null;
  rule_code: string;
  domain: string;
  title_fr: string;
  legal_reference: string;
  official_source: string;
  effective_from: string;
  effective_to: string | null;
  parameters: Record<string, any>;
  validation_status:
    | "DRAFT"
    | "VERIFIED"
    | "ACCOUNTANT_REVIEW"
    | "APPROVED"
    | "REJECTED"
    | "EXPIRED";
  reviewer_notes: string | null;
  approved_at: string | null;
}

interface RegulatoryModuleProps {
  workspaceId: string;
  userId: string;
  userRole: string;
  theme: ThemeId;
  onRulesUpdated: () => void;
}

const CANONICAL_MOROCCAN_RULES = [
  {
    rule_code: "IR_BAREME_MENSUEL",
    domain: "IR",
    title_fr: "Barème mensuel de l'Impôt sur le Revenu (IR)",
    legal_reference: "CGI Art. 73 — Loi de Finances",
    official_source: "DGI / Bulletin Officiel",
    effective_from: "2026-01-01",
    parameters: {
      tranches: [
        { min: 0, max: 3333.33, taux: 0, deduction: 0 },
        { min: 3333.34, max: 5000, taux: 10, deduction: 333.33 },
        { min: 5000.01, max: 6666.67, taux: 20, deduction: 833.33 },
        { min: 6666.68, max: 8333.33, taux: 30, deduction: 1500.0 },
        { min: 8333.34, max: 15000, taux: 34, deduction: 1833.33 },
        { min: 15000.01, max: null, taux: 37, deduction: 2283.33 },
      ],
    },
  },
  {
    rule_code: "IR_FRAIS_PRO",
    domain: "IR",
    title_fr: "Déduction forfaitaire pour frais professionnels",
    legal_reference: "CGI Art. 59-I",
    official_source: "DGI Maroc",
    effective_from: "2026-01-01",
    parameters: {
      taux_standard_pct: 25,
      plafond_mensuel_mad: 2916.67,
      taux_haut_revenu_pct: 25,
      plafond_annuel_mad: 35000,
    },
  },
  {
    rule_code: "IR_CHARGES_FAMILLE",
    domain: "IR",
    title_fr: "Réduction d'impôt pour charges de famille",
    legal_reference: "CGI Art. 74",
    official_source: "DGI Maroc",
    effective_from: "2026-01-01",
    parameters: {
      montant_mensuel_par_personne_mad: 41.67,
      plafond_personnes: 6,
      plafond_mensuel_total_mad: 250.0,
    },
  },
  {
    rule_code: "CNSS_PRESTATIONS_SOCIALES",
    domain: "CNSS",
    title_fr: "Cotisation CNSS — Prestations sociales (Court & Long terme)",
    legal_reference: "Dahir 1-72-184 — Décret CNSS",
    official_source: "CNSS / Damancom",
    effective_from: "2026-01-01",
    parameters: {
      taux_salarial_pct: 4.29,
      taux_patronal_pct: 8.98,
      plafond_mensuel_mad: 6000.0,
    },
  },
  {
    rule_code: "CNSS_ALLOCATIONS_FAMILIALES",
    domain: "CNSS",
    title_fr: "Cotisation CNSS — Allocations familiales",
    legal_reference: "Dahir 1-72-184",
    official_source: "CNSS / Damancom",
    effective_from: "2026-01-01",
    parameters: {
      taux_salarial_pct: 0,
      taux_patronal_pct: 6.4,
      plafond_mensuel_mad: null,
    },
  },
  {
    rule_code: "CNSS_IPE",
    domain: "CNSS",
    title_fr: "Indemnité pour Perte d'Emploi (IPE)",
    legal_reference: "Loi n° 03-14 complétant le Dahir 1-72-184",
    official_source: "CNSS / Bulletin Officiel",
    effective_from: "2026-01-01",
    parameters: {
      taux_salarial_pct: 0.19,
      taux_patronal_pct: 0.38,
      plafond_mensuel_mad: 6000.0,
    },
  },
  {
    rule_code: "CNSS_TFP",
    domain: "CNSS",
    title_fr: "Taxe de Formation Professionnelle (TFP)",
    legal_reference: "Décret n° 2-73-633",
    official_source: "CNSS / OFPPT",
    effective_from: "2026-01-01",
    parameters: {
      taux_salarial_pct: 0,
      taux_patronal_pct: 1.6,
      plafond_mensuel_mad: null,
    },
  },
  {
    rule_code: "AMO_COTISATION_BASE",
    domain: "AMO",
    title_fr: "Assurance Maladie Obligatoire de base (AMO)",
    legal_reference: "Loi n° 65-00 portant Code de la couverture médicale",
    official_source: "CNSS / ANAM",
    effective_from: "2026-01-01",
    parameters: {
      taux_salarial_pct: 2.26,
      taux_patronal_pct: 2.26,
      plafond_mensuel_mad: null,
    },
  },
  {
    rule_code: "AMO_SOLIDARITE",
    domain: "AMO",
    title_fr: "Participation AMO solidarité (Part patronale)",
    legal_reference: "Décret n° 2-05-734",
    official_source: "CNSS / Damancom",
    effective_from: "2026-01-01",
    parameters: {
      taux_salarial_pct: 0,
      taux_patronal_pct: 1.85,
      plafond_mensuel_mad: null,
    },
  },
  {
    rule_code: "SMIG_HORAIRE_MENSUEL",
    domain: "CODE_TRAVAIL",
    title_fr: "Salaire Minimum Interprofessionnel Garanti (SMIG)",
    legal_reference: "Code du travail Art. 356 — Décret SMIG",
    official_source: "SGG / Bulletin Officiel",
    effective_from: "2026-01-01",
    parameters: {
      taux_horaire_mad: 17.1,
      base_heures_mensuelles: 191,
      smig_mensuel_brut_mad: 3266.1,
    },
  },
  {
    rule_code: "PRIME_ANCIENNETE_BAREME",
    domain: "CODE_TRAVAIL",
    title_fr: "Barème légal obligatoire de la prime d'ancienneté",
    legal_reference: "Code du travail Art. 350",
    official_source: "SGG / Code du travail",
    effective_from: "2026-01-01",
    parameters: {
      paliers: [
        { annees_min: 2, annees_max: 5, taux_pct: 5 },
        { annees_min: 5, annees_max: 12, taux_pct: 10 },
        { annees_min: 12, annees_max: 20, taux_pct: 15 },
        { annees_min: 20, annees_max: 25, taux_pct: 20 },
        { annees_min: 25, annees_max: null, taux_pct: 25 },
      ],
    },
  },
  {
    rule_code: "HEURES_SUPPLEMENTAIRES",
    domain: "CODE_TRAVAIL",
    title_fr: "Majoration légale des heures supplémentaires",
    legal_reference: "Code du travail Art. 201",
    official_source: "SGG / Code du travail",
    effective_from: "2026-01-01",
    parameters: {
      jour_ouvrable_pct: 25,
      nuit_ouvrable_pct: 50,
      jour_repos_ferie_pct: 50,
      nuit_repos_ferie_pct: 100,
    },
  },
  {
    rule_code: "DUREE_LEGALE_TRAVAIL",
    domain: "CODE_TRAVAIL",
    title_fr: "Durée légale du travail (Activités non agricoles)",
    legal_reference: "Code du travail Art. 184",
    official_source: "SGG / Code du travail",
    effective_from: "2026-01-01",
    parameters: {
      heures_annuelles: 2288,
      heures_mensuelles: 191,
      heures_hebdomadaires: 44,
    },
  },
  {
    rule_code: "EXONERATION_TRANSPORT",
    domain: "IR",
    title_fr: "Plafond d'exonération de l'indemnité de transport",
    legal_reference: "Note circulaire DGI / Assiette CNSS",
    official_source: "DGI & CNSS",
    effective_from: "2026-01-01",
    parameters: {
      plafond_urbain_mad: 500.0,
      plafond_hors_urbain_mad: 750.0,
    },
  },
  {
    rule_code: "EXONERATION_PANIER",
    domain: "IR",
    title_fr: "Plafond d'exonération de la prime de panier / repas",
    legal_reference: "Note circulaire DGI / Assiette CNSS",
    official_source: "DGI & CNSS",
    effective_from: "2026-01-01",
    parameters: {
      plafond_journalier_mad: 34.2,
      plafond_mensuel_26j_mad: 889.2,
    },
  },
  {
    rule_code: "CONGES_PAYES_LEGAUX",
    domain: "CODE_TRAVAIL",
    title_fr: "Acquisition légale des congés annuels payés",
    legal_reference: "Code du travail Art. 231",
    official_source: "SGG / Code du travail",
    effective_from: "2026-01-01",
    parameters: {
      jours_par_mois_travaille: 1.5,
      majoration_5_ans_jours: 1.5,
      plafond_total_jours: 30,
    },
  },
];

export default function RegulatoryModule({
  workspaceId,
  userId,
  userRole,
  theme,
  onRulesUpdated,
}: RegulatoryModuleProps) {
  const [rules, setRules] = useState<RegulatoryRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [domainFilter, setDomainFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRule, setSelectedRule] = useState<RegulatoryRule | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchRules = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("regulatory_rules")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("domain", { ascending: true });

    setRules((data as RegulatoryRule[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRules();
  }, [workspaceId]);

  const handleSeedAndApproveAll = async () => {
    setSeeding(true);
    setStatusMessage(null);
    try {
      const payload = CANONICAL_MOROCCAN_RULES.map((r) => ({
        workspace_id: workspaceId,
        rule_code: r.rule_code,
        domain: r.domain,
        title_fr: r.title_fr,
        legal_reference: r.legal_reference,
        official_source: r.official_source,
        effective_from: r.effective_from,
        parameters: r.parameters,
        validation_status: "APPROVED",
        approved_by: userId,
        approved_at: new Date().toISOString(),
      }));

      const { error } = await supabase.from("regulatory_rules").insert(payload);
      if (error) throw error;

      await supabase.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_id: userId,
        action_type: "REGULATORY_RULES_SEEDED_APPROVED",
        metadata: {
          rules_count: payload.length,
          exercice: 2026,
        },
      });

      setStatusMessage(
        "Les 16 règles réglementaires marocaines (IR, CNSS, AMO, IPE, SMIG) ont été chargées et approuvées."
      );
      await fetchRules();
      onRulesUpdated();
    } catch (err: any) {
      setStatusMessage(`Erreur : ${err?.message}`);
    } finally {
      setSeeding(false);
    }
  };

  const handleApproveSingle = async (rule: RegulatoryRule) => {
    await supabase
      .from("regulatory_rules")
      .update({
        validation_status: "APPROVED",
        approved_by: userId,
        approved_at: new Date().toISOString(),
      })
      .eq("id", rule.id);

    await supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: userId,
      action_type: "REGULATORY_RULE_APPROVED",
      metadata: { rule_code: rule.rule_code },
    });

    await fetchRules();
    onRulesUpdated();
  };

  const approvedCount = rules.filter(
    (r) => r.validation_status === "APPROVED"
  ).length;

  const filteredRules = rules.filter((r) => {
    const matchesDomain = domainFilter === "ALL" || r.domain === domainFilter;
    const matchesSearch =
      r.title_fr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.rule_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.legal_reference.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Référentiel réglementaire marocain</h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Barèmes IR, taux CNSS / AMO / IPE / TFP, SMIG et règles du Code du travail (Gouvernance Cabinet)
          </p>
        </div>

        {rules.length === 0 && (
          <button
            onClick={handleSeedAndApproveAll}
            disabled={seeding}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {seeding
                ? "Initialisation..."
                : "Initialiser et approuver les 16 règles (2026)"}
            </span>
          </button>
        )}
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Governance Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-4 rounded-2xl border shadow-sm flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs opacity-70">Règles approuvées</div>
            <div className="text-xl font-bold tabular-nums">
              {approvedCount} / {rules.length}
            </div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-4 rounded-2xl border shadow-sm flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs opacity-70">Exercice fiscal & social</div>
            <div className="text-xl font-bold tabular-nums">2026</div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-4 rounded-2xl border shadow-sm flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs opacity-70">Statut moteur de paie</div>
            <div className="text-sm font-bold text-emerald-700">
              {approvedCount >= 16
                ? "✓ Prêt pour le calcul"
                : "En attente d'initialisation"}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      {rules.length > 0 && (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-4 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: "Toutes (16)" },
              { id: "IR", label: "Impôt sur le Revenu (IR)" },
              { id: "CNSS", label: "CNSS / IPE / TFP" },
              { id: "AMO", label: "AMO" },
              { id: "CODE_TRAVAIL", label: "Code du travail" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDomainFilter(tab.id)}
                style={
                  domainFilter === tab.id
                    ? { backgroundColor: "var(--accent-primary)", color: "#fff" }
                    : {}
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  domainFilter === tab.id
                    ? ""
                    : "bg-black/[0.03] hover:bg-black/[0.06]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-black/10 min-w-[220px]">
            <Search className="w-3.5 h-3.5 opacity-45" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher une règle..."
              className="bg-transparent text-xs outline-none w-full"
            />
          </div>
        </div>
      )}

      {/* Rules List or Initial Empty State */}
      {loading ? (
        <div className="p-10 text-center text-xs opacity-65">
          Chargement du référentiel réglementaire...
        </div>
      ) : rules.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-12 rounded-2xl border shadow-sm text-center space-y-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <Scale className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="text-base font-bold">
              Initialisez le référentiel légal marocain en un clic
            </h3>
            <p className="text-xs opacity-70">
              Cliquez sur le bouton ci-dessous pour charger les 16 règles officielles marocaines (Barème IR, plafonds CNSS 6 000 MAD, AMO, IPE, TFP, SMIG et ancienneté) dans votre espace cabinet.
            </p>
          </div>
          <button
            onClick={handleSeedAndApproveAll}
            disabled={seeding}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {seeding
                ? "Chargement en cours..."
                : "Charger les 16 règles marocaines (2026)"}
            </span>
          </button>
        </div>
      ) : (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="rounded-2xl border shadow-sm overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/5 bg-black/[0.02] text-[11px] uppercase tracking-wider opacity-70">
                  <th className="py-3.5 px-4">Domaine</th>
                  <th className="py-3.5 px-4">Règle réglementaire</th>
                  <th className="py-3.5 px-4">Référence légale</th>
                  <th className="py-3.5 px-4">Entrée en vigueur</th>
                  <th className="py-3.5 px-4">Gouvernance</th>
                  <th className="py-3.5 px-4 text-right">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filteredRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-black/[0.015] transition">
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-black/5 font-bold text-[10px]">
                        {rule.domain}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold">{rule.title_fr}</div>
                      <div className="text-[11px] font-mono opacity-55">
                        {rule.rule_code}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 opacity-80">
                      {rule.legal_reference}
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {rule.effective_from}
                    </td>
                    <td className="py-3.5 px-4">
                      {rule.validation_status === "APPROVED" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                          <Check className="w-3 h-3" />
                          Approuvée
                        </span>
                      ) : (
                        <button
                          onClick={() => handleApproveSingle(rule)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px] hover:bg-amber-200"
                        >
                          <Clock className="w-3 h-3" />
                          Approuver
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedRule(rule)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/5 hover:bg-black/10 font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Paramètres</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rule Parameters Modal */}
      {selectedRule && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="max-w-lg w-full rounded-2xl border shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  {selectedRule.domain} • {selectedRule.rule_code}
                </span>
                <h3 className="text-base font-bold mt-1.5">
                  {selectedRule.title_fr}
                </h3>
                <p className="text-xs opacity-65 mt-0.5">
                  {selectedRule.legal_reference} ({selectedRule.official_source})
                </p>
              </div>
              <button
                onClick={() => setSelectedRule(null)}
                className="p-1.5 rounded-lg hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 text-emerald-300 font-mono text-xs overflow-x-auto">
              <pre>{JSON.stringify(selectedRule.parameters, null, 2)}</pre>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedRule(null)}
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
