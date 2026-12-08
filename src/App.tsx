import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  Calculator,
  FileText,
  FileCheck2,
  BookOpenCheck,
  Settings,
  Users,
  ShieldCheck,
  HelpCircle,
  Search,
  Bell,
  ChevronDown,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Palette,
  Sparkles,
  Check,
  LogOut,
  AlertCircle,
  Plus,
  FileSpreadsheet,
  TrendingUp,
  Layers,
  Wallet,
} from "lucide-react";
import { supabase, ThemeId, UserProfile } from "./lib/supabase";
import AuthScreen from "./components/AuthScreen";
import CompaniesModule from "./components/CompaniesModule";
import PayrollModule from "./components/PayrollModule";
import DocumentsModule from "./components/DocumentsModule";
import DeclarationsModule from "./components/DeclarationsModule";
import AccountingModule from "./components/AccountingModule";
import TeamRolesModule from "./components/TeamRolesModule";
import SecurityAuditModule from "./components/SecurityAuditModule";
import HelpCenterModule from "./components/HelpCenterModule";

interface ThemeOption {
  id: ThemeId;
  code: string;
  name: string;
  subtitle: string;
  swatchSidebar: string;
  swatchAccent: string;
}

interface RamFinancialSummary {
  companyName: string;
  periodLabel: string;
  employeesCount: number;
  totalBrut: number;
  totalNet: number;
  totalCnssAmo: number;
  totalIr: number;
}

const THEMES: ThemeOption[] = [
  {
    id: "premium-financial",
    code: "A",
    name: "A. Premium Financial",
    subtitle: "Élégance et performance",
    swatchSidebar: "#0B2822",
    swatchAccent: "#C9A46B",
  },
  {
    id: "modern-enterprise",
    code: "B",
    name: "B. Modern Enterprise",
    subtitle: "Clarté et productivité",
    swatchSidebar: "#F7F8FA",
    swatchAccent: "#10B981",
  },
  {
    id: "contemporary-fintech",
    code: "C",
    name: "C. Contemporary Fintech",
    subtitle: "Dynamisme et vision",
    swatchSidebar: "#0C2B26",
    swatchAccent: "#10B981",
  },
  {
    id: "minimal-accounting",
    code: "D",
    name: "D. Minimal Accounting",
    subtitle: "Simplicité et efficacité",
    swatchSidebar: "#FAF9F6",
    swatchAccent: "#EFE5D1",
  },
];

const NAV_GROUPS = [
  {
    title: "Pilotage",
    items: [
      { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
      { id: "companies", label: "Entreprises", icon: Building2 },
    ],
  },
  {
    title: "Production de la paie",
    items: [
      { id: "payroll", label: "Traitement de la paie", icon: Calculator },
      { id: "documents", label: "Documents & États", icon: FileText },
      { id: "declarations", label: "Déclarations", icon: FileCheck2 },
      { id: "accounting", label: "Comptabilisation", icon: BookOpenCheck },
    ],
  },
  {
    title: "Configuration & Cabinet",
    items: [
      { id: "settings", label: "Paramètres & Design", icon: Settings },
      { id: "users", label: "Utilisateurs & Rôles", icon: Users },
      { id: "security", label: "Sécurité & Audit", icon: ShieldCheck },
      { id: "help", label: "Centre d'aide", icon: HelpCircle },
    ],
  },
];

function formatMad(value: number): string {
  return (
    value.toLocaleString("fr-MA", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " MAD"
  );
}

function FidexLogo({ darkSidebar }: { darkSidebar: boolean }) {
  return (
    <div className="flex items-center gap-3 px-2 py-1">
      <svg width="34" height="34" viewBox="0 0 40 40" fill="none">
        <path
          d="M20 3L35 11.5V28.5L20 37L5 28.5V11.5L20 3Z"
          stroke="#C9A46B"
          strokeWidth="2.4"
          fill="rgba(201, 164, 107, 0.12)"
        />
        <path
          d="M14 14H26M14 20H23M14 14V27"
          stroke="#C9A46B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <div>
        <span
          className={`font-heading text-lg font-bold tracking-wide block leading-none ${
            darkSidebar ? "text-[#E6C792]" : "text-[#111C18]"
          }`}
        >
          FIDEX PAIE
        </span>
        <span
          style={{ color: "var(--sidebar-muted)" }}
          className="text-[10px] tracking-wider uppercase"
        >
          Suite Maroc
        </span>
      </div>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem("fidex_ui_theme") as ThemeId | null;
    return saved && THEMES.some((t) => t.id === saved)
      ? saved
      : "premium-financial";
  });
  const [sessionChecked, setSessionChecked] = useState(false);
  const [hasAuthUser, setHasAuthUser] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  // Live Dashboard Stats
  const [companiesCount, setCompaniesCount] = useState<number>(0);
  const [completedRunsCount, setCompletedRunsCount] = useState<number>(0);
  const [pendingValidationCount, setPendingValidationCount] = useState<number>(0);
  const [recentCompanies, setRecentCompanies] = useState<
    {
      id: string;
      raison_sociale: string;
      forme_juridique: string;
      ice: string;
      city: string | null;
      status: string;
    }[]
  >([]);

  // Persistent Local Financial Summary
  const [ramSummary, setRamSummary] = useState<RamFinancialSummary | null>(() => {
    try {
      const raw =
        localStorage.getItem("fidex_ram_summary") ||
        sessionStorage.getItem("fidex_ram_summary");
      return raw ? (JSON.parse(raw) as RamFinancialSummary) : null;
    } catch {
      return null;
    }
  });

  // Onboarding state
  const [setupCabinetName, setSetupCabinetName] = useState("FIDEX KHALID");
  const [setupFullName, setSetupFullName] = useState("KHALID RACHIDI");
  const [setupIce, setSetupIce] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);

  const [activeNav, setActiveNav] = useState<string>("dashboard");
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("fidex_ui_theme", theme);
  }, [theme]);

  const refreshRamSummary = () => {
    try {
      const raw =
        localStorage.getItem("fidex_ram_summary") ||
        sessionStorage.getItem("fidex_ram_summary");
      setRamSummary(raw ? (JSON.parse(raw) as RamFinancialSummary) : null);
    } catch {
      setRamSummary(null);
    }
  };

  const loadDashboardMetrics = async (workspaceId: string) => {
    const [{ data, count }, { count: doneCount }, { count: pendingCount }] =
      await Promise.all([
        supabase
          .from("companies")
          .select("id, raison_sociale, forme_juridique, ice, city, status", {
            count: "exact",
          })
          .eq("workspace_id", workspaceId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("payroll_period_registry")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", workspaceId)
          .in("status", ["validee", "cloturee"]),
        supabase
          .from("payroll_period_registry")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", workspaceId)
          .eq("status", "en_attente_validation"),
      ]);

    setCompaniesCount(count || 0);
    setRecentCompanies(data || []);
    setCompletedRunsCount(doneCount || 0);
    setPendingValidationCount(pendingCount || 0);
    refreshRamSummary();
  };

  const loadUserProfile = async () => {
    setDbError(null);
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      setHasAuthUser(false);
      setProfile(null);
      setSessionChecked(true);
      return;
    }

    setHasAuthUser(true);

    const { data, error } = await supabase
      .from("profiles")
      .select("*, workspaces(id, name, ice)")
      .eq("id", session.user.id)
      .single();

    if (error && error.code !== "PGRST116") {
      setDbError(`Erreur base de données (${error.code}) : ${error.message}`);
    }

    if (data) {
      const typedProfile = data as unknown as UserProfile;
      setProfile(typedProfile);
      if (typedProfile.preferred_theme) {
        setTheme(typedProfile.preferred_theme);
      }
      await loadDashboardMetrics(typedProfile.workspace_id);
    } else {
      setProfile(null);
    }
    setSessionChecked(true);
  };

  useEffect(() => {
    loadUserProfile();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUserProfile();
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleCompleteCabinetSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupLoading(true);
    setDbError(null);
    try {
      const { error } = await supabase.rpc("bootstrap_cabinet", {
        p_cabinet_name: setupCabinetName.trim(),
        p_full_name: setupFullName.trim(),
        p_ice: setupIce.trim() || null,
      });
      if (error) throw error;
      await loadUserProfile();
    } catch (err: any) {
      setDbError(err?.message || "Erreur lors de la création du cabinet.");
    } finally {
      setSetupLoading(false);
    }
  };

  const handleThemeChange = async (newTheme: ThemeId) => {
    setTheme(newTheme);
    setThemeMenuOpen(false);
    if (profile) {
      await supabase
        .from("profiles")
        .update({ preferred_theme: newTheme })
        .eq("id", profile.id);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setHasAuthUser(false);
    setProfile(null);
  };

  if (!sessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-medium opacity-70">
        Chargement de l'espace sécurisé FIDEX PAIE...
      </div>
    );
  }

  if (!hasAuthUser) {
    return (
      <AuthScreen
        theme={theme}
        onChangeTheme={handleThemeChange}
        onAuthenticated={loadUserProfile}
      />
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="max-w-md w-full rounded-2xl border shadow-lg p-7 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="text-xl font-bold">
              Finaliser la configuration de votre cabinet
            </h2>
            <p className="text-xs opacity-70">
              Votre compte est connecté. Renseignez le nom de votre cabinet pour accéder au tableau de bord.
            </p>
          </div>

          {dbError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{dbError}</span>
            </div>
          )}

          <form onSubmit={handleCompleteCabinetSetup} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold">
                Nom du cabinet comptable *
              </label>
              <input
                type="text"
                required
                value={setupCabinetName}
                onChange={(e) => setSetupCabinetName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">
                Votre nom complet (Admin) *
              </label>
              <input
                type="text"
                required
                value={setupFullName}
                onChange={(e) => setSetupFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">
                ICE du cabinet (Optionnel)
              </label>
              <input
                type="text"
                maxLength={15}
                value={setupIce}
                onChange={(e) => setSetupIce(e.target.value)}
                placeholder="00124648462587"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono outline-none"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2.5 rounded-xl border text-xs font-semibold"
              >
                Déconnexion
              </button>
              <button
                type="submit"
                disabled={setupLoading}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="flex-1 py-2.5 rounded-xl text-white text-xs font-semibold"
              >
                {setupLoading
                  ? "Création en cours..."
                  : "Accéder au tableau de bord →"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const isDarkSidebar =
    theme === "premium-financial" || theme === "contemporary-fintech";
  const currentThemeMeta = THEMES.find((t) => t.id === theme)!;
  const cabinetName = profile.workspaces?.name || "Mon Cabinet";
  const initials = profile.full_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const completionPct =
    companiesCount > 0
      ? Math.min(100, Math.round((completedRunsCount / companiesCount) * 100))
      : 0;

  const brutVal = ramSummary?.totalBrut || 0;
  const netVal = ramSummary?.totalNet || 0;
  const socialVal = ramSummary?.totalCnssAmo || 0;
  const irVal = ramSummary?.totalIr || 0;
  const totalParts = netVal + socialVal + irVal;
  const netPct = totalParts > 0 ? Math.round((netVal / totalParts) * 100) : 78;
  const socialPct =
    totalParts > 0 ? Math.round((socialVal / totalParts) * 100) : 14;
  const irPct = totalParts > 0 ? Math.max(0, 100 - netPct - socialPct) : 8;

  return (
    <div className="min-h-screen flex transition-colors duration-200">
      {/* Sidebar */}
      <aside
        style={{
          backgroundColor: "var(--bg-sidebar)",
          borderColor: "var(--sidebar-border)",
        }}
        className="print:hidden w-[248px] shrink-0 border-r flex flex-col justify-between relative overflow-hidden select-none"
      >
        <div className="p-4 space-y-5 relative z-10">
          <FidexLogo darkSidebar={isDarkSidebar} />

          <nav className="space-y-4">
            {NAV_GROUPS.map((group, idx) => (
              <div key={idx} className="space-y-1">
                {group.title && (
                  <div
                    style={{ color: "var(--sidebar-muted)" }}
                    className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider"
                  >
                    {group.title}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveNav(item.id)}
                      style={
                        isActive
                          ? {
                              background: "var(--active-pill-bg)",
                              color: "var(--active-pill-text)",
                            }
                          : { color: "var(--sidebar-text)" }
                      }
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                        isActive
                          ? "shadow-sm font-semibold"
                          : "hover:bg-white/5 opacity-90 hover:opacity-100"
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.7} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div
          style={{
            borderColor: "var(--sidebar-border)",
            color: "var(--sidebar-muted)",
          }}
          className="p-4 border-t text-[11px] relative z-10 flex items-center justify-between"
        >
          <span>Stockage Local Sécurisé</span>
          <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Persistant
          </span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top Header */}
        <header
          style={{
            backgroundColor: "var(--header-bg)",
            borderColor: "var(--border-subtle)",
          }}
          className="print:hidden h-16 px-7 border-b backdrop-blur-md flex items-center justify-between gap-4 sticky top-0 z-30"
        >
          <div className="flex items-center gap-4 flex-1 max-w-xl">
            <div className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
              <Building2 className="w-4 h-4 opacity-70" />
              <span>{cabinetName}</span>
            </div>

            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border flex-1 max-w-xs"
            >
              <Search className="w-4 h-4 opacity-45" />
              <input
                type="text"
                onFocus={() => setActiveNav("companies")}
                placeholder="Rechercher une entreprise, ICE..."
                className="bg-transparent text-xs outline-none w-full"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Moteur Paie 2026 actif
            </div>

            {/* Theme Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setThemeMenuOpen(!themeMenuOpen);
                  setNotifMenuOpen(false);
                }}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-sm hover:opacity-90 transition"
              >
                <Palette className="w-3.5 h-3.5 text-[#C59B5F]" />
                <span>Thème {currentThemeMeta.code}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              </button>

              {themeMenuOpen && (
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="absolute right-0 mt-2 w-72 rounded-2xl border shadow-xl p-2 z-50 space-y-1"
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-60">
                    Choisir le design (A / B / C / D)
                  </div>
                  {THEMES.map((item) => {
                    const selected = item.id === theme;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleThemeChange(item.id)}
                        className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition ${
                          selected
                            ? "bg-black/5 font-semibold"
                            : "hover:bg-black/[0.03]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="flex -space-x-1">
                            <span
                              style={{ backgroundColor: item.swatchSidebar }}
                              className="w-4 h-4 rounded-full border border-black/15"
                            />
                            <span
                              style={{ backgroundColor: item.swatchAccent }}
                              className="w-4 h-4 rounded-full border border-black/15"
                            />
                          </div>
                          <div>
                            <div className="text-xs">{item.name}</div>
                            <div className="text-[11px] opacity-60">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        {selected && (
                          <Check className="w-4 h-4 text-emerald-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifMenuOpen(!notifMenuOpen);
                  setThemeMenuOpen(false);
                }}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="p-2 rounded-xl border relative hover:opacity-90"
              >
                <Bell className="w-4 h-4 opacity-75" />
              </button>

              {notifMenuOpen && (
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="absolute right-0 mt-2 w-72 rounded-2xl border shadow-xl p-3 z-50 space-y-2"
                >
                  <div className="text-xs font-bold px-1">Centre d'activité</div>
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-emerald-900 text-[11px]">
                    Barèmes IR, CNSS, AMO et SMIG 2026 intégrés automatiquement.
                  </div>
                </div>
              )}
            </div>

            {/* User Badge */}
            <div className="flex items-center gap-2.5 pl-1">
              <div className="w-8 h-8 rounded-full bg-[#0B2822] text-[#E6C792] flex items-center justify-center text-xs font-bold">
                {initials}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold leading-tight">
                  {profile.full_name}
                </div>
                <div className="text-[10px] opacity-60 uppercase">
                  {profile.role}
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Se déconnecter"
                className="p-1.5 rounded-lg hover:bg-black/5 opacity-70 hover:opacity-100"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="p-7 print:p-0 max-w-[1400px] w-full mx-auto space-y-6">
          {activeNav === "dashboard" && (
            <>
              {/* Hero Banner (Theme C) or Clean Executive Header */}
              {theme === "contemporary-fintech" ? (
                <div className="rounded-2xl overflow-hidden relative bg-gradient-to-r from-[#0F294A] via-[#173B66] to-[#1D4E7A] text-white p-7 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="space-y-3 relative z-10">
                    <h1 className="text-2xl md:text-3xl font-bold">
                      Bonjour {profile.full_name.split(" ")[0]},
                    </h1>
                    <p className="text-sm text-blue-100">
                      Production de la paie, déclarations sociales et écritures comptables CGNC en mémoire sécurisée
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <button
                        onClick={() => setActiveNav("payroll")}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0F294A] text-xs font-bold shadow hover:bg-blue-50 transition"
                      >
                        <Calculator className="w-4 h-4" />
                        <span>Lancer un traitement de paie</span>
                      </button>
                      <button
                        onClick={() => setActiveNav("companies")}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/20 transition"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Nouvelle entreprise</span>
                      </button>
                    </div>
                  </div>

                  <div className="relative z-10 bg-white/15 backdrop-blur-md border border-white/20 rounded-xl px-4 py-3 flex items-center gap-3">
                    <Calendar className="w-6 h-6 text-emerald-300" />
                    <div>
                      <div className="text-sm font-bold">Décembre 2026</div>
                      <div className="text-[11px] text-blue-100">
                        Période de production
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold">Tableau de bord</h1>
                    <p
                      style={{ color: "var(--text-secondary)" }}
                      className="text-xs mt-0.5"
                    >
                      Pilotage de la production de paie — {cabinetName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => setActiveNav("companies")}
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold shadow-sm hover:opacity-90 transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Nouvelle entreprise</span>
                    </button>

                    <button
                      onClick={() => setActiveNav("payroll")}
                      style={{ backgroundColor: "var(--accent-primary)" }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
                    >
                      <Calculator className="w-4 h-4" />
                      <span>Lancer la paie</span>
                    </button>

                    <div
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold shadow-sm"
                    >
                      <Calendar className="w-4 h-4 opacity-65" />
                      <span>Décembre 2026</span>
                    </div>
                  </div>
                </div>
              )}

              {/* ROW 1 : 4 Executive KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => setActiveNav("companies")}
                  style={{
                    backgroundColor:
                      theme === "minimal-accounting"
                        ? "#E6EFE9"
                        : "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-4 rounded-2xl border shadow-sm flex items-center gap-4 text-left hover:shadow-md transition"
                >
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-medium opacity-75">
                      Entreprises actives
                    </div>
                    <div className="text-2xl font-bold tabular-nums">
                      {companiesCount}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium">
                      {companiesCount === 0
                        ? "+ Ajouter un client"
                        : "Gérer le portefeuille →"}
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => setActiveNav("payroll")}
                  style={{
                    backgroundColor:
                      theme === "minimal-accounting"
                        ? "#F4EFE2"
                        : "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-4 rounded-2xl border shadow-sm flex items-center gap-4 text-left hover:shadow-md transition"
                >
                  <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-medium opacity-75">
                      Paies validées (Mois)
                    </div>
                    <div className="text-2xl font-bold tabular-nums">
                      {completedRunsCount}
                    </div>
                    <div className="text-[11px] opacity-65">
                      Sur {companiesCount} dossier(s)
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => setActiveNav("payroll")}
                  style={{
                    backgroundColor:
                      theme === "minimal-accounting"
                        ? "#E8F2EC"
                        : "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-4 rounded-2xl border shadow-sm flex items-center gap-4 text-left hover:shadow-md transition"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-medium opacity-75">
                      À valider (Checker)
                    </div>
                    <div className="text-2xl font-bold tabular-nums">
                      {pendingValidationCount}
                    </div>
                    <div className="text-[11px] text-blue-700 font-medium">
                      Double contrôle actif
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => setActiveNav("security")}
                  style={{
                    backgroundColor:
                      theme === "minimal-accounting"
                        ? "#EFE9F7"
                        : "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-4 rounded-2xl border shadow-sm flex items-center gap-4 text-left hover:shadow-md transition"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-900 text-[#E6C792] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-medium opacity-75">
                      Confidentialité Locale
                    </div>
                    <div className="text-lg font-bold text-emerald-700">
                      100% Locale
                    </div>
                    <div className="text-[11px] opacity-65">
                      0 donnée salarié cloud
                    </div>
                  </div>
                </button>
              </div>

              {/* ROW 2 : 3 Production & Visual Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Card 1 : Production Progress */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-5 rounded-2xl border shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">
                      Avancement de la production
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-black/5 text-[11px] font-semibold">
                      Déc. 2026
                    </span>
                  </div>

                  <div className="flex items-center justify-around py-2">
                    <div className="relative w-28 h-28 rounded-full border-[10px] border-emerald-700/20 flex flex-col items-center justify-center">
                      <span className="text-xl font-bold tabular-nums">
                        {completionPct}%
                      </span>
                      <span className="text-[10px] opacity-65">clôturé</span>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" />
                        <span>Validés :</span>
                        <strong className="tabular-nums">
                          {completedRunsCount}
                        </strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        <span>À valider :</span>
                        <strong className="tabular-nums">
                          {pendingValidationCount}
                        </strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                        <span>À préparer :</span>
                        <strong className="tabular-nums">
                          {Math.max(
                            0,
                            companiesCount -
                              completedRunsCount -
                              pendingValidationCount
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveNav("payroll")}
                    className="w-full py-2 rounded-xl bg-black/[0.04] hover:bg-black/[0.08] text-xs font-semibold transition"
                  >
                    Ouvrir l'atelier de paie →
                  </button>
                </div>

                {/* Card 2 : Production Quick Launchpad */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-5 rounded-2xl border shadow-sm space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">
                      Raccourcis de production
                    </h2>
                    <Layers className="w-4 h-4 text-[#C59B5F]" />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 text-xs">
                    <button
                      onClick={() => setActiveNav("payroll")}
                      className="flex items-center justify-between p-3 rounded-xl border border-black/5 bg-black/[0.015] hover:bg-black/[0.04] transition text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                          <FileSpreadsheet className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold">1. Import & Calcul Paie</div>
                          <div className="text-[11px] opacity-65">
                            Variables Excel, IR, CNSS, AMO
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </button>

                    <button
                      onClick={() => setActiveNav("documents")}
                      className="flex items-center justify-between p-3 rounded-xl border border-black/5 bg-black/[0.015] hover:bg-black/[0.04] transition text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold">2. Bulletins & Livre de paie</div>
                          <div className="text-[11px] opacity-65">
                            Modèles légaux Art. 370 Code du Travail
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </button>

                    <button
                      onClick={() => setActiveNav("accounting")}
                      className="flex items-center justify-between p-3 rounded-xl border border-black/5 bg-black/[0.015] hover:bg-black/[0.04] transition text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center">
                          <BookOpenCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold">3. Écriture comptable CGNC</div>
                          <div className="text-[11px] opacity-65">
                            Journal OD équilibré & export Excel
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </button>
                  </div>
                </div>

                {/* Card 3 : Social & Tax Deadlines */}
                <div
                  style={{
                    backgroundColor:
                      theme === "minimal-accounting"
                        ? "#EFE6D5"
                        : theme === "modern-enterprise"
                        ? "#F6EFE2"
                        : "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-5 rounded-2xl border shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold">
                        Échéances sociales & fiscales
                      </h2>
                      <Calendar className="w-4 h-4 text-[#B5894C]" />
                    </div>

                    <div className="p-3 rounded-xl bg-white/85 border border-black/5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="text-center px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs">
                          15
                          <br />
                          Mois
                        </div>
                        <div>
                          <div className="text-xs font-bold">
                            Télédéclaration CNSS
                          </div>
                          <div className="text-[11px] opacity-65">
                            Portail Damancom • Bordereau
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                        Prioritaire
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/85 border border-black/5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="text-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs">
                          31
                          <br />
                          Mois
                        </div>
                        <div>
                          <div className="text-xs font-bold">
                            Versement IR & État 9421
                          </div>
                          <div className="text-[11px] opacity-65">
                            Portail DGI SIMPL-IR
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                        Mensuel
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveNav("declarations")}
                    style={{ backgroundColor: "var(--accent-primary)" }}
                    className="w-full py-2.5 px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition"
                  >
                    <span>Générer les déclarations</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* ROW 3 : Companies Production Table + Financial Payroll & Deductions Card */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Wide Card (2 cols) : Portfolio Production Status */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="lg:col-span-2 p-5 rounded-2xl border shadow-sm space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold">
                        Suivi des dossiers clients — Décembre 2026
                      </h2>
                      <p className="text-[11px] opacity-65">
                        Sélectionnez une entreprise pour démarrer ou reprendre sa paie
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveNav("companies")}
                      className="text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      Gérer tout ({companiesCount}) →
                    </button>
                  </div>

                  {recentCompanies.length === 0 ? (
                    <div className="py-8 text-center space-y-3 border border-dashed border-black/10 rounded-xl">
                      <p className="text-xs opacity-70">
                        Aucune entreprise dans votre portefeuille pour le moment.
                      </p>
                      <button
                        onClick={() => setActiveNav("companies")}
                        style={{ backgroundColor: "var(--accent-primary)" }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter votre première entreprise</span>
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-black/5 text-[11px] uppercase opacity-60">
                            <th className="py-2.5 px-3">Entreprise</th>
                            <th className="py-2.5 px-3">ICE</th>
                            <th className="py-2.5 px-3">Statut Paie</th>
                            <th className="py-2.5 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/5">
                          {recentCompanies.map((comp) => (
                            <tr
                              key={comp.id}
                              className="hover:bg-black/[0.015] transition"
                            >
                              <td className="py-3 px-3">
                                <div className="font-bold">
                                  {comp.raison_sociale}
                                </div>
                                <div className="text-[11px] opacity-60">
                                  {comp.forme_juridique} •{" "}
                                  {comp.city || "Casablanca"}
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono opacity-80">
                                {comp.ice}
                              </td>
                              <td className="py-3 px-3">
                                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  À préparer
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <button
                                  onClick={() => setActiveNav("payroll")}
                                  style={{
                                    backgroundColor: "var(--accent-primary)",
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-white text-[11px] font-semibold hover:opacity-90"
                                >
                                  Traiter →
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Card 2: Synthèse Financière (Masse salariale & Retenues) */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="p-5 rounded-2xl border shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-bold">
                          Synthèse financière
                        </h2>
                        <p className="text-[11px] opacity-60">
                          {ramSummary
                            ? `${ramSummary.companyName} • ${ramSummary.employeesCount} salarié(s)`
                            : "Masse salariale & retenues du mois"}
                        </p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#B5894C] flex items-center justify-center shrink-0">
                        <Wallet className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Hero Brut Total */}
                    <div
                      style={{ backgroundColor: "var(--bg-surface-muted)" }}
                      className="p-3.5 rounded-xl border border-black/5 space-y-1"
                    >
                      <div className="text-[11px] font-medium opacity-65">
                        Masse salariale brute globale
                      </div>
                      <div className="text-xl font-bold tabular-nums tracking-tight">
                        {formatMad(brutVal)}
                      </div>
                    </div>

                    {/* Proportional Distribution Bar */}
                    <div className="space-y-1.5">
                      <div className="h-2 w-full rounded-full overflow-hidden flex bg-black/5">
                        <div
                          style={{ width: `${netPct}%` }}
                          className="bg-emerald-600 transition-all duration-300"
                          title={`Net à payer (${netPct}%)`}
                        />
                        <div
                          style={{ width: `${socialPct}%` }}
                          className="bg-[#C59B5F] transition-all duration-300"
                          title={`CNSS & AMO (${socialPct}%)`}
                        />
                        <div
                          style={{ width: `${irPct}%` }}
                          className="bg-slate-700 transition-all duration-300"
                          title={`Impôt sur le Revenu (${irPct}%)`}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] opacity-60 tabular-nums">
                        <span>Net {netPct}%</span>
                        <span>Social {socialPct}%</span>
                        <span>IR {irPct}%</span>
                      </div>
                    </div>

                    {/* 3 Financial Breakdown Lines */}
                    <div className="space-y-2 text-xs pt-1">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 opacity-80">
                          <span className="w-2 h-2 rounded-full bg-emerald-600" />
                          Net à payer (Virements)
                        </span>
                        <strong className="tabular-nums font-semibold">
                          {formatMad(netVal)}
                        </strong>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 opacity-80">
                          <span className="w-2 h-2 rounded-full bg-[#C59B5F]" />
                          Cotisations CNSS & AMO
                        </span>
                        <strong className="tabular-nums font-semibold">
                          {formatMad(socialVal)}
                        </strong>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 opacity-80">
                          <span className="w-2 h-2 rounded-full bg-slate-700" />
                          Impôt sur le Revenu (IR)
                        </span>
                        <strong className="tabular-nums font-semibold">
                          {formatMad(irVal)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveNav("payroll")}
                    style={{ backgroundColor: "var(--accent-primary)" }}
                    className="w-full py-2.5 px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition"
                  >
                    <span>
                      {ramSummary
                        ? "Voir le détail des calculs"
                        : "Calculer la paie du mois"}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}

          {activeNav === "companies" && (
            <CompaniesModule
              workspaceId={profile.workspace_id}
              userId={profile.id}
              theme={theme}
              onDataChanged={() => loadDashboardMetrics(profile.workspace_id)}
            />
          )}

          {activeNav === "payroll" && (
            <PayrollModule
              workspaceId={profile.workspace_id}
              userId={profile.id}
              userRole={profile.role}
              theme={theme}
              onSessionUpdated={() => loadDashboardMetrics(profile.workspace_id)}
              onNavigate={(navId) => setActiveNav(navId)}
            />
          )}

          {activeNav === "documents" && (
            <DocumentsModule onNavigate={(navId) => setActiveNav(navId)} />
          )}

          {activeNav === "declarations" && (
            <DeclarationsModule onNavigate={(navId) => setActiveNav(navId)} />
          )}

          {activeNav === "accounting" && (
            <AccountingModule onNavigate={(navId) => setActiveNav(navId)} />
          )}

          {activeNav === "users" && (
            <TeamRolesModule
              workspaceId={profile.workspace_id}
              cabinetName={cabinetName}
              currentUserId={profile.id}
              currentUserRole={profile.role}
            />
          )}

          {activeNav === "security" && (
            <SecurityAuditModule
              workspaceId={profile.workspace_id}
              onSessionUpdated={() => loadDashboardMetrics(profile.workspace_id)}
            />
          )}

          {activeNav === "help" && (
            <HelpCenterModule onNavigate={(navId) => setActiveNav(navId)} />
          )}

          {activeNav === "settings" && (
            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="p-6 rounded-2xl border shadow-sm space-y-4"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C59B5F]" />
                <h2 className="text-base font-bold">
                  Apparence et sélection du thème visuel (A, B, C, D)
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {THEMES.map((item) => {
                  const active = item.id === theme;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleThemeChange(item.id)}
                      className={`p-4 rounded-2xl border text-left transition space-y-2 ${
                        active
                          ? "border-emerald-600 ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex gap-1.5">
                          <span
                            style={{ backgroundColor: item.swatchSidebar }}
                            className="w-5 h-5 rounded-full border border-black/15"
                          />
                          <span
                            style={{ backgroundColor: item.swatchAccent }}
                            className="w-5 h-5 rounded-full border border-black/15"
                          />
                        </div>
                        {active && (
                          <span className="text-[11px] font-bold text-emerald-700">
                            ✓ Actif
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold">{item.name}</div>
                      <div className="text-xs opacity-65">{item.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
