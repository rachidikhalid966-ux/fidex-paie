import React, { useState } from "react";
import {
  ShieldCheck,
  Lock,
  Mail,
  Building2,
  User,
  ArrowRight,
  Palette,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { supabase, isSupabaseConfigured, ThemeId } from "../lib/supabase";

interface AuthScreenProps {
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
  onAuthenticated: () => void;
}

const THEME_BADGES: { id: ThemeId; label: string }[] = [
  { id: "premium-financial", label: "Thème A" },
  { id: "modern-enterprise", label: "Thème B" },
  { id: "contemporary-fintech", label: "Thème C" },
  { id: "minimal-accounting", label: "Thème D" },
];

export default function AuthScreen({
  theme,
  onChangeTheme,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [cabinetName, setCabinetName] = useState("");
  const [ice, setIce] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      onAuthenticated();
    } catch (err: any) {
      setErrorMsg(
        err?.message === "Invalid login credentials"
          ? "Identifiants incorrects. Vérifiez votre adresse e-mail ou votre mot de passe."
          : err?.message || "Erreur de connexion."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterCabinet = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (password.length < 8) {
      setErrorMsg("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      if (data.session) {
        const { error: rpcError } = await supabase.rpc("bootstrap_cabinet", {
          p_cabinet_name: cabinetName.trim(),
          p_full_name: fullName.trim(),
          p_ice: ice.trim() || null,
        });
        if (rpcError) throw rpcError;
        onAuthenticated();
      } else {
        setInfoMsg(
          "Compte créé. Veuillez confirmer votre adresse e-mail avant de vous connecter."
        );
        setMode("login");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Impossible de créer l'espace cabinet.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      setInfoMsg(
        "Un lien de réinitialisation a été envoyé à votre adresse e-mail."
      );
    } catch (err: any) {
      setErrorMsg(err?.message || "Erreur lors de l'envoi du lien.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Institutional Panel */}
      <div
        style={{ backgroundColor: "#0B2822" }}
        className="hidden lg:flex lg:w-[46%] text-white p-12 flex-col justify-between relative overflow-hidden"
      >
        <div className="flex items-center gap-3 relative z-10">
          <svg width="38" height="38" viewBox="0 0 40 40" fill="none">
            <path
              d="M20 3L35 11.5V28.5L20 37L5 28.5V11.5L20 3Z"
              stroke="#C9A46B"
              strokeWidth="2.4"
              fill="rgba(201, 164, 107, 0.14)"
            />
            <path
              d="M14 14H26M14 20H23M14 14V27"
              stroke="#C9A46B"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <div className="font-heading text-xl font-bold tracking-wider text-[#E6C792]">
              FIDEX PAIE
            </div>
            <div className="text-[11px] text-emerald-200/70">
              Plateforme marocaine de gestion de la paie
            </div>
          </div>
        </div>

        <div className="space-y-6 relative z-10 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-[#E6C792]">
            <ShieldCheck className="w-4 h-4" />
            <span>Architecture Zero-Retention • Conformité Loi 09-08</span>
          </div>

          <h1 className="text-3xl font-bold leading-snug">
            La rigueur comptable et sociale au service des cabinets marocains.
          </h1>

          <p className="text-sm text-emerald-100/80 leading-relaxed">
            Traitement intégral en mémoire vive (RAM), contrôle réglementaire IR / CNSS / AMO, validation Maker-Checker et génération des états légaux marocains sans stockage cloud des données salariés.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="font-bold text-[#E6C792]">Code du travail</div>
              <div className="text-emerald-100/70 mt-1">
                Bulletins 346-05 & Livre 347-05
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="font-bold text-[#E6C792]">Déclarations & CGNC</div>
              <div className="text-emerald-100/70 mt-1">
                SIMPL-IR, Damancom & État 9421
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-emerald-200/60 relative z-10">
          © 2026 FIDEX PAIE Maroc — Espace professionnel sécurisé
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="flex-1 flex flex-col justify-between p-8 md:p-12">
        {/* Top Theme Selector */}
        <div className="flex items-center justify-between">
          <div className="lg:hidden font-heading font-bold text-lg text-[#0B2822]">
            FIDEX PAIE
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 opacity-60 mr-1" />
            {THEME_BADGES.map((t) => (
              <button
                key={t.id}
                onClick={() => onChangeTheme(t.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                  theme === t.id
                    ? "bg-[#0B2822] text-[#E6C792] border-[#0B2822]"
                    : "bg-white border-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-md w-full mx-auto space-y-6 my-auto">
          {!isSupabaseConfigured && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Configuration requise :</strong> Veuillez renseigner{" "}
                <code>VITE_SUPABASE_URL</code> et{" "}
                <code>VITE_SUPABASE_ANON_KEY</code> dans le fichier{" "}
                <code>.env</code> puis redémarrer <code>npm run dev</code>.
              </div>
            </div>
          )}

          <div>
            <h2 className="text-2xl font-bold">
              {mode === "login"
                ? "Connexion à votre espace cabinet"
                : mode === "register"
                ? "Créer un nouvel espace cabinet"
                : "Réinitialiser le mot de passe"}
            </h2>
            <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-1">
              {mode === "login"
                ? "Accédez à vos dossiers clients et traitements de paie sécurisés."
                : mode === "register"
                ? "Configurez votre cabinet comptable en tant qu'administrateur."
                : "Saisissez votre adresse e-mail professionnelle."}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  Adresse e-mail professionnelle
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3 opacity-45" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="expert@cabinet-maroc.ma"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">Mot de passe</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("reset");
                      setErrorMsg(null);
                    }}
                    className="text-xs text-emerald-800 hover:underline font-medium"
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3 opacity-45" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none focus:border-emerald-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 opacity-50 hover:opacity-80"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="w-full py-3 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-50"
              >
                <span>{loading ? "Connexion en cours..." : "Se connecter"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegisterCabinet} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold">
                  Nom du cabinet comptable *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 absolute left-3.5 top-3 opacity-45" />
                  <input
                    type="text"
                    required
                    value={cabinetName}
                    onChange={(e) => setCabinetName(e.target.value)}
                    placeholder="Cabinet Atlas Expertise"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Nom complet (Admin) *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-3 opacity-45" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Karim Bennani"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    ICE du cabinet (Optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={ice}
                    onChange={(e) => setIce(e.target.value)}
                    placeholder="001524896000045"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">
                  E-mail professionnel *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="expert@cabinet-maroc.ma"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">
                  Mot de passe (8 caractères min.) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="w-full py-3 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-50"
              >
                <span>
                  {loading
                    ? "Création du cabinet..."
                    : "Créer mon espace cabinet"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Adresse e-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="expert@cabinet-maroc.ma"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                style={{ backgroundColor: "var(--accent-primary)" }}
                className="w-full py-3 rounded-xl text-white text-sm font-semibold"
              >
                Envoyer le lien de réinitialisation
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-black/5 text-center text-xs">
            {mode === "login" ? (
              <span>
                Nouveau cabinet sur FIDEX PAIE ?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setErrorMsg(null);
                  }}
                  className="font-bold text-emerald-800 hover:underline"
                >
                  Créer un espace cabinet
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                }}
                className="font-bold text-emerald-800 hover:underline"
              >
                ← Retour à la connexion
              </button>
            )}
          </div>
        </div>

        <div className="text-center text-[11px] opacity-55">
          Vos données salariés ne quittent jamais la mémoire vive (RAM) de votre navigateur.
        </div>
      </div>
    </div>
  );
}
