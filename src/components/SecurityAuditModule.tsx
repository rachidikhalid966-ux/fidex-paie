import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import {
  ShieldCheck,
  Lock,
  Cpu,
  RefreshCw,
  Download,
  CheckCircle2,
  Clock,
  EyeOff,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  loadRamSessionFromBrowser,
  purgeRamSessionFromBrowser,
} from "../lib/moroccanPayrollEngine";

interface AuditLogEntry {
  id: string;
  action_type: string;
  metadata: Record<string, any> | null;
  created_at: string;
}

interface SecurityAuditModuleProps {
  workspaceId: string;
  onSessionUpdated: () => void;
}

export default function SecurityAuditModule({
  workspaceId,
  onSessionUpdated,
}: SecurityAuditModuleProps) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [ramHasData, setRamHasData] = useState<boolean>(() =>
    Boolean(loadRamSessionFromBrowser())
  );
  const [purgeMessage, setPurgeMessage] = useState<string | null>(null);

  const loadAuditLogs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("audit_logs")
      .select("id, action_type, metadata, created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(50);

    setLogs((data as AuditLogEntry[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadAuditLogs();
  }, [workspaceId]);

  const handleManualPurge = () => {
    purgeRamSessionFromBrowser();
    setRamHasData(false);
    onSessionUpdated();
    setPurgeMessage(
      "Mémoire RAM nettoyée avec succès : toutes les données nominatives locales ont été détruites."
    );
  };

  const handleExportAuditExcel = () => {
    const rows = logs.map((l) => ({
      Date_Heure: new Date(l.created_at).toLocaleString("fr-MA"),
      Evenement: l.action_type,
      Details_JSON: JSON.stringify(l.metadata || {}),
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Journal_Audit");
    XLSX.writeFile(wb, `Journal_Audit_FIDEX_PAIE.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Sécurité, Conformité Loi 09-08 & Audit
          </h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Protection Zero-Retention des données personnelles et traçabilité complète des opérations
          </p>
        </div>

        <button
          onClick={handleExportAuditExcel}
          disabled={logs.length === 0}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span>Exporter le journal d'audit (.xlsx)</span>
        </button>
      </div>

      {purgeMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{purgeMessage}</span>
        </div>
      )}

      {/* Architecture Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div
          style={{ backgroundColor: "#0B2822" }}
          className="lg:col-span-2 p-6 rounded-2xl text-white shadow-sm flex flex-col justify-between space-y-5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#E6C792] text-[10px] font-bold uppercase tracking-wider">
                Conformité CNDP • Loi 09-08
              </span>
              <Lock className="w-4 h-4 text-[#E6C792]" />
            </div>

            <h2 className="text-lg font-bold text-[#E6C792]">
              Architecture Zero-Retention RAM (Isolation stricte)
            </h2>

            <p className="text-xs text-emerald-100/85 leading-relaxed">
              Contrairement aux logiciels SaaS classiques, FIDEX PAIE exécute l'intégralité du moteur de calcul salarial localement dans la mémoire vive (RAM) de votre navigateur. Aucun nom de salarié, numéro de CIN, numéro CNSS, RIB ou salaire individuel n'est jamais transmis ni stocké sur nos serveurs cloud.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="flex items-center gap-1.5 text-[#E6C792] font-bold">
                <Cpu className="w-3.5 h-3.5" />
                <span>Calcul 100% Local</span>
              </div>
              <div className="text-[11px] text-emerald-100/75">
                Traitement Excel & IR dans le navigateur
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="flex items-center gap-1.5 text-[#E6C792] font-bold">
                <EyeOff className="w-3.5 h-3.5" />
                <span>Cloud Anonymisé</span>
              </div>
              <div className="text-[11px] text-emerald-100/75">
                Seuls les totaux agrégés sont archivés
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="flex items-center gap-1.5 text-[#E6C792] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Isolation RLS</span>
              </div>
              <div className="text-[11px] text-emerald-100/75">
                Cloisonnement strict par cabinet
              </div>
            </div>
          </div>
        </div>

        {/* RAM Session Control Card */}
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="p-6 rounded-2xl border shadow-sm flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <h3 className="text-sm font-bold">
              Contrôle de la mémoire vive (RAM)
            </h3>
            <p className="text-xs opacity-70 leading-relaxed">
              Les données nominatives du lot en cours sont conservées uniquement durant votre session active et effacées automatiquement à la déconnexion.
            </p>

            <div className="p-3.5 rounded-xl bg-black/[0.025] border border-black/5 flex items-center justify-between text-xs">
              <span>État actuel RAM :</span>
              {ramHasData ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                  Lot chargé en mémoire
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold">
                  Mémoire vierge
                </span>
              )}
            </div>
          </div>

          <button
            onClick={handleManualPurge}
            disabled={!ramHasData}
            className="w-full py-2.5 px-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-100 transition disabled:opacity-45"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Purger immédiatement la RAM</span>
          </button>
        </div>
      </div>

      {/* Audit Trail Table */}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="rounded-2xl border shadow-sm overflow-hidden"
      >
        <div className="p-4 border-b border-black/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C59B5F]" />
            <span className="text-xs font-bold">
              Journal d'audit des actions sensibles ({logs.length} dernières entrées)
            </span>
          </div>
          <button
            onClick={loadAuditLogs}
            className="text-xs font-semibold text-emerald-800 hover:underline"
          >
            Actualiser
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs opacity-65">
            Chargement du journal d'audit...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs opacity-65">
            Aucun événement enregistré pour le moment. Les validations de paie et modifications de rôles apparaîtront ici.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-black/[0.02] text-[11px] uppercase opacity-65">
                  <th className="py-3 px-4">Date & Heure</th>
                  <th className="py-3 px-4">Action enregistrée</th>
                  <th className="py-3 px-4">Métadonnées (Anonymisées)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-black/[0.015]">
                    <td className="py-3 px-4 font-mono whitespace-nowrap opacity-75">
                      {new Date(entry.created_at).toLocaleString("fr-MA")}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-mono text-[11px] font-bold">
                        {entry.action_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] opacity-80">
                      {entry.metadata ? JSON.stringify(entry.metadata) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
