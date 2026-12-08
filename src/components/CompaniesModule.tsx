import React, { useEffect, useState } from "react";
import {
  Building2,
  Plus,
  Search,
  Settings2,
  CheckCircle2,
  AlertCircle,
  X,
  Save,
  MapPin,
  Hash,
  ShieldCheck,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { supabase, ThemeId } from "../lib/supabase";
import {
  loadRamSessionFromBrowser,
  purgeRamSessionFromBrowser,
} from "../lib/moroccanPayrollEngine";

export interface CompanyRecord {
  id: string;
  workspace_id: string;
  raison_sociale: string;
  forme_juridique: string;
  ice: string;
  identifiant_fiscal: string | null;
  cnss_employer_number: string | null;
  city: string | null;
  address: string | null;
  status: "active" | "incomplete" | "archived";
  created_at: string;
  company_settings?: CompanySettingsRecord | CompanySettingsRecord[];
}

export interface CompanySettingsRecord {
  company_id: string;
  prorata_method: "26_jours" | "30_jours" | "heures_reelles";
  monthly_hours_base: number;
  require_dual_validation: boolean;
  cgnc_accounts: {
    salaires: string;
    primes: string;
    charges_cnss: string;
    charges_amo: string;
    avances: string;
    dette_cnss: string;
    dette_amo: string;
    dette_ir: string;
    net_a_payer: string;
  };
}

interface CompaniesModuleProps {
  workspaceId: string;
  userId: string;
  theme: ThemeId;
  onDataChanged: () => void;
}

const DEFAULT_CGNC = {
  salaires: "61711",
  primes: "61712",
  charges_cnss: "61741",
  charges_amo: "61742",
  avances: "34310",
  dette_cnss: "44410",
  dette_amo: "44430",
  dette_ir: "44525",
  net_a_payer: "44320",
};

export default function CompaniesModule({
  workspaceId,
  userId,
  theme,
  onDataChanged,
}: CompaniesModuleProps) {
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal: Add New Company
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [raisonSociale, setRaisonSociale] = useState("");
  const [formeJuridique, setFormeJuridique] = useState("SARL");
  const [ice, setIce] = useState("");
  const [identifiantFiscal, setIdentifiantFiscal] = useState("");
  const [cnssNumber, setCnssNumber] = useState("");
  const [city, setCity] = useState("Casablanca");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  // Modal: Configure Company Payroll & CGNC Settings
  const [editingCompany, setEditingCompany] = useState<CompanyRecord | null>(null);
  const [prorataMethod, setProrataMethod] = useState<
    "26_jours" | "30_jours" | "heures_reelles"
  >("26_jours");
  const [monthlyHours, setMonthlyHours] = useState<number>(191);
  const [dualValidation, setDualValidation] = useState<boolean>(true);
  const [cgnc, setCgnc] = useState(DEFAULT_CGNC);

  // Modal: Delete Confirmation
  const [deletingCompany, setDeletingCompany] = useState<CompanyRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCompanies = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("companies")
      .select("*, company_settings(*)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setCompanies((data as CompanyRecord[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCompanies();
  }, [workspaceId]);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanIce = ice.replace(/\s+/g, "");
    if (!/^\d{15}$/.test(cleanIce)) {
      setErrorMsg("L'ICE marocain doit contenir exactement 15 chiffres.");
      return;
    }

    setSaving(true);
    try {
      const isComplete =
        identifiantFiscal.trim().length > 0 && cnssNumber.trim().length > 0;

      const { data: insertedCompany, error: compErr } = await supabase
        .from("companies")
        .insert({
          workspace_id: workspaceId,
          raison_sociale: raisonSociale.trim(),
          forme_juridique: formeJuridique,
          ice: cleanIce,
          identifiant_fiscal: identifiantFiscal.trim() || null,
          cnss_employer_number: cnssNumber.trim() || null,
          city: city.trim() || "Casablanca",
          address: address.trim() || null,
          status: isComplete ? "active" : "incomplete",
        })
        .select()
        .single();

      if (compErr) throw compErr;

      await supabase.from("company_settings").insert({
        company_id: insertedCompany.id,
        prorata_method: "26_jours",
        monthly_hours_base: 191,
        require_dual_validation: true,
        cgnc_accounts: DEFAULT_CGNC,
      });

      await supabase.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_id: userId,
        action_type: "COMPANY_CREATED",
        metadata: {
          company_id: insertedCompany.id,
          raison_sociale: raisonSociale.trim(),
          ice: cleanIce,
        },
      });

      setRaisonSociale("");
      setIce("");
      setIdentifiantFiscal("");
      setCnssNumber("");
      setAddress("");
      setShowCreateModal(false);
      setSuccessMsg(`Entreprise « ${insertedCompany.raison_sociale} » ajoutée avec succès.`);
      await fetchCompanies();
      onDataChanged();
    } catch (err: any) {
      setErrorMsg(err?.message || "Erreur lors de l'ajout de l'entreprise.");
    } finally {
      setSaving(false);
    }
  };

  const openSettingsModal = (comp: CompanyRecord) => {
    const rawSettings = Array.isArray(comp.company_settings)
      ? comp.company_settings[0]
      : comp.company_settings;

    setEditingCompany(comp);
    setProrataMethod(rawSettings?.prorata_method || "26_jours");
    setMonthlyHours(rawSettings?.monthly_hours_base || 191);
    setDualValidation(rawSettings?.require_dual_validation ?? true);
    setCgnc({ ...DEFAULT_CGNC, ...(rawSettings?.cgnc_accounts || {}) });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany) return;
    setSaving(true);
    setErrorMsg(null);

    try {
      const { error } = await supabase.from("company_settings").upsert({
        company_id: editingCompany.id,
        prorata_method: prorataMethod,
        monthly_hours_base: Number(monthlyHours) || 191,
        require_dual_validation: dualValidation,
        cgnc_accounts: cgnc,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;

      await supabase.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_id: userId,
        action_type: "COMPANY_SETTINGS_UPDATED",
        metadata: {
          company_id: editingCompany.id,
          prorata_method: prorataMethod,
          require_dual_validation: dualValidation,
        },
      });

      setSuccessMsg(
        `Paramètres paie & CGNC enregistrés pour « ${editingCompany.raison_sociale} ».`
      );
      setEditingCompany(null);
      await fetchCompanies();
    } catch (err: any) {
      setErrorMsg(err?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCompany = async () => {
    if (!deletingCompany) return;
    setDeleting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { error } = await supabase.rpc("delete_company_safely", {
        p_company_id: deletingCompany.id,
      });

      if (error) throw error;

      // Si l'entreprise supprimée était chargée dans la session RAM active, on purge la RAM
      const activeRam = loadRamSessionFromBrowser();
      if (activeRam && activeRam.companyId === deletingCompany.id) {
        purgeRamSessionFromBrowser();
      }

      // Journalisation au niveau du cabinet
      await supabase.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_id: userId,
        action_type: "COMPANY_DELETED",
        metadata: {
          raison_sociale: deletingCompany.raison_sociale,
          ice: deletingCompany.ice,
        },
      });

      const deletedName = deletingCompany.raison_sociale;
      setDeletingCompany(null);
      setSuccessMsg(`L'entreprise « ${deletedName} » a été supprimée définitivement.`);
      await fetchCompanies();
      onDataChanged();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          "Erreur lors de la suppression. Vérifiez que la fonction SQL delete_company_safely est bien créée."
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered = companies.filter(
    (c) =>
      c.raison_sociale.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.ice.includes(searchTerm) ||
      (c.city || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Portefeuille Entreprises</h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Gestion des dossiers clients et paramétrage comptable CGNC (Sans stockage salarié)
          </p>
        </div>

        <button
          onClick={() => {
            setErrorMsg(null);
            setShowCreateModal(true);
          }}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvelle entreprise</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)}>
            <X className="w-4 h-4 opacity-60" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="p-4 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-[240px]">
          <Search className="w-4 h-4 opacity-45" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrer par raison sociale, ICE (15 chiffres) ou ville..."
            className="bg-transparent text-xs outline-none w-full"
          />
        </div>
        <div className="text-xs opacity-65 font-medium">
          Total : <strong>{filtered.length}</strong> entreprise(s)
        </div>
      </div>

      {/* Companies Grid or Empty State */}
      {loading ? (
        <div className="p-10 text-center text-xs opacity-65">
          Chargement des entreprises du cabinet...
        </div>
      ) : filtered.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-12 rounded-2xl border shadow-sm text-center space-y-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto">
            <Building2 className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold">
              Aucune entreprise enregistrée pour le moment
            </h3>
            <p className="text-xs opacity-70">
              Ajoutez votre première entreprise cliente marocaine (SARL, SA, SNC...) avec son ICE et son numéro CNSS pour démarrer les traitements de paie.
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            style={{ backgroundColor: "var(--accent-primary)" }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter ma première entreprise</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((comp) => (
            <div
              key={comp.id}
              style={{
                backgroundColor:
                  theme === "minimal-accounting" ? "#FAF9F6" : "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-5 rounded-2xl border shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-black/5 text-[10px] font-bold uppercase tracking-wider mb-1">
                      {comp.forme_juridique}
                    </span>
                    <h3 className="text-base font-bold leading-snug">
                      {comp.raison_sociale}
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      comp.status === "active"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {comp.status === "active" ? "Dossier complet" : "À compléter"}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs opacity-80">
                  <div className="flex items-center gap-2 font-mono">
                    <Hash className="w-3.5 h-3.5 opacity-60" />
                    <span>ICE : {comp.ice}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 opacity-60" />
                    <span>
                      CNSS : {comp.cnss_employer_number || "Non renseigné"} • IF :{" "}
                      {comp.identifiant_fiscal || "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 opacity-60" />
                    <span>{comp.city || "Casablanca"}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-black/5 flex items-center justify-between gap-2">
                <span className="text-[11px] opacity-60">CGNC & Règles paie</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openSettingsModal(comp)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-semibold transition"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Paramétrer</span>
                  </button>
                  <button
                    onClick={() => {
                      setErrorMsg(null);
                      setDeletingCompany(comp);
                    }}
                    title="Supprimer cette entreprise"
                    className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/70 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE COMPANY MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="max-w-lg w-full rounded-2xl border shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Ajouter une entreprise cliente</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCompany} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-semibold">Raison sociale *</label>
                  <input
                    type="text"
                    required
                    value={raisonSociale}
                    onChange={(e) => setRaisonSociale(e.target.value)}
                    placeholder="Ex: MAROC TECH SOLUTIONS"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Forme *</label>
                  <select
                    value={formeJuridique}
                    onChange={(e) => setFormeJuridique(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none bg-transparent"
                  >
                    <option value="SARL">SARL</option>
                    <option value="SARL AU">SARL AU</option>
                    <option value="SA">SA</option>
                    <option value="SNC">SNC</option>
                    <option value="SCS">SCS</option>
                    <option value="Association">Association</option>
                    <option value="Personne Physique">Personne Physique</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">
                  ICE — Identifiant Commun de l'Entreprise (15 chiffres) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={15}
                  value={ice}
                  onChange={(e) => setIce(e.target.value.replace(/\D/g, ""))}
                  placeholder="001524896000045"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Identifiant Fiscal (IF)
                  </label>
                  <input
                    type="text"
                    value={identifiantFiscal}
                    onChange={(e) => setIdentifiantFiscal(e.target.value)}
                    placeholder="40258963"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    N° Affilié CNSS Employeur
                  </label>
                  <input
                    type="text"
                    value={cnssNumber}
                    onChange={(e) => setCnssNumber(e.target.value)}
                    placeholder="1948572"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Ville</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Casablanca"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Adresse</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Bd d'Anfa, Quartier Maarif"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl border text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ backgroundColor: "var(--accent-primary)" }}
                  className="px-5 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Enregistrement..." : "Créer l'entreprise"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMPANY SETTINGS & CGNC MODAL */}
      {editingCompany && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="max-w-2xl w-full rounded-2xl border shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">
                  Paramètres Paie & Comptabilité CGNC
                </h2>
                <p className="text-xs opacity-65">
                  {editingCompany.raison_sociale} — ICE : {editingCompany.ice}
                </p>
              </div>
              <button
                onClick={() => setEditingCompany(null)}
                className="p-1.5 rounded-lg hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Méthode de proratisation des absences
                  </label>
                  <select
                    value={prorataMethod}
                    onChange={(e) => setProrataMethod(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none bg-transparent"
                  >
                    <option value="26_jours">26 jours ouvrables / mois (Standard Maroc)</option>
                    <option value="30_jours">30 jours calendaires / mois</option>
                    <option value="heures_reelles">Heures réelles travaillées</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Base horaire mensuelle légale
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={monthlyHours}
                    onChange={(e) => setMonthlyHours(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-black/[0.03] cursor-pointer text-xs font-medium">
                <input
                  type="checkbox"
                  checked={dualValidation}
                  onChange={(e) => setDualValidation(e.target.checked)}
                  className="rounded"
                />
                <span>
                  Exiger la double validation Maker-Checker avant clôture du mois
                </span>
              </label>

              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider opacity-70">
                  Plan Comptable Marocain (CGNC — Écriture de centralisation)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="opacity-70 block mb-1">Salaires de base</label>
                    <input
                      type="text"
                      value={cgnc.salaires}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, salaires: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Primes & Indemnités</label>
                    <input
                      type="text"
                      value={cgnc.primes}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, primes: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Charges pat. CNSS</label>
                    <input
                      type="text"
                      value={cgnc.charges_cnss}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, charges_cnss: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Charges pat. AMO</label>
                    <input
                      type="text"
                      value={cgnc.charges_amo}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, charges_amo: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Dette CNSS (44410)</label>
                    <input
                      type="text"
                      value={cgnc.dette_cnss}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, dette_cnss: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Dette AMO (44430)</label>
                    <input
                      type="text"
                      value={cgnc.dette_amo}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, dette_amo: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">État - IR (44525)</label>
                    <input
                      type="text"
                      value={cgnc.dette_ir}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, dette_ir: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Net à payer (44320)</label>
                    <input
                      type="text"
                      value={cgnc.net_a_payer}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, net_a_payer: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                  <div>
                    <label className="opacity-70 block mb-1">Avances (34310)</label>
                    <input
                      type="text"
                      value={cgnc.avances}
                      onChange={(e) =>
                        setCgnc({ ...cgnc, avances: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-black/5">
                <button
                  type="button"
                  onClick={() => setEditingCompany(null)}
                  className="px-4 py-2.5 rounded-xl border text-xs font-semibold"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ backgroundColor: "var(--accent-primary)" }}
                  className="px-5 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Sauvegarde..." : "Enregistrer les paramètres"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE COMPANY CONFIRMATION MODAL */}
      {deletingCompany && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="max-w-md w-full rounded-2xl border shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold">Supprimer cette entreprise ?</h3>
                <p className="text-xs opacity-75 leading-relaxed">
                  Vous êtes sur le point de supprimer définitivement le dossier{" "}
                  <strong>« {deletingCompany.raison_sociale} »</strong> (ICE :{" "}
                  <span className="font-mono">{deletingCompany.ice}</span>) ainsi que ses paramètres CGNC et totaux archivés.
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingCompany(null)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold hover:bg-black/5 transition"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCompany}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? "Suppression..." : "Confirmer la suppression"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
