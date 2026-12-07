import React, { useEffect, useState } from "react";
import {
  Users,
  Shield,
  UserCheck,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Crown,
} from "lucide-react";
import { supabase } from "../lib/supabase";

interface TeamMember {
  id: string;
  workspace_id: string;
  full_name: string;
  role: string;
  created_at?: string;
}

interface TeamRolesModuleProps {
  workspaceId: string;
  cabinetName: string;
  currentUserId: string;
  currentUserRole: string;
}

const ROLE_DESCRIPTIONS = [
  {
    code: "admin",
    title: "Administrateur Cabinet",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
    description:
      "Accès complet : gestion des entreprises clientes, attribution des rôles, préparation et validation finale des paies.",
  },
  {
    code: "checker",
    title: "Réviseur / Chef de mission (Checker)",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
    description:
      "Contrôle les alertes SMIG/CNSS, valide définitivement les lots de paie et exporte les déclarations Damancom / SIMPL-IR.",
  },
  {
    code: "maker",
    title: "Gestionnaire de paie (Maker)",
    badgeClass: "bg-blue-100 text-blue-900 border-blue-200",
    description:
      "Importe les variables Excel, ajuste les bulletins en mémoire RAM et soumet les lots pour validation Checker.",
  },
];

export default function TeamRolesModule({
  workspaceId,
  cabinetName,
  currentUserId,
  currentUserRole,
}: TeamRolesModuleProps) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isAdmin = currentUserRole === "admin";

  const loadMembers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });

    if (error) {
      setFeedback({
        type: "error",
        text: `Impossible de charger l'équipe : ${error.message}`,
      });
    } else {
      setMembers((data as TeamMember[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadMembers();
  }, [workspaceId]);

  const handleRoleChange = async (member: TeamMember, newRole: string) => {
    if (!isAdmin) return;
    if (member.id === currentUserId && newRole !== "admin") {
      setFeedback({
        type: "error",
        text: "Vous ne pouvez pas rétrograder votre propre compte administrateur.",
      });
      return;
    }

    setUpdatingId(member.id);
    setFeedback(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: newRole })
        .eq("id", member.id)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      await supabase.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_id: currentUserId,
        action_type: "USER_ROLE_UPDATED",
        metadata: {
          target_user: member.full_name,
          old_role: member.role,
          new_role: newRole,
        },
      });

      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m))
      );
      setFeedback({
        type: "success",
        text: `Rôle de ${member.full_name} mis à jour vers « ${newRole.toUpperCase()} ».`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "Erreur lors de la mise à jour du rôle.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopyInviteInstructions = () => {
    const inviteText = `Invitation FIDEX PAIE — Cabinet : ${cabinetName}\nLien d'accès : ${window.location.origin}\nIdentifiant Workspace : ${workspaceId}`;
    navigator.clipboard.writeText(inviteText);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Utilisateurs & Rôles du cabinet</h1>
          <p style={{ color: "var(--text-secondary)" }} className="text-xs mt-0.5">
            Gouvernance Maker-Checker et séparation des tâches — {cabinetName}
          </p>
        </div>

        <button
          onClick={handleCopyInviteInstructions}
          style={{ backgroundColor: "var(--accent-primary)" }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
        >
          {copiedInvite ? (
            <>
              <Check className="w-4 h-4" />
              <span>Informations d'accès copiées !</span>
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4" />
              <span>Copier l'accès collaborateur</span>
            </>
          )}
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Role Matrix Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ROLE_DESCRIPTIONS.map((r) => (
          <div
            key={r.code}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="p-5 rounded-2xl border shadow-sm space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${r.badgeClass}`}
              >
                {r.code}
              </span>
              {r.code === "admin" ? (
                <Crown className="w-4 h-4 text-[#C59B5F]" />
              ) : r.code === "checker" ? (
                <UserCheck className="w-4 h-4 text-emerald-700" />
              ) : (
                <Shield className="w-4 h-4 text-blue-700" />
              )}
            </div>
            <h3 className="text-sm font-bold">{r.title}</h3>
            <p className="text-xs opacity-70 leading-relaxed">{r.description}</p>
          </div>
        ))}
      </div>

      {/* Active Team Table */}
      <div
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        className="rounded-2xl border shadow-sm overflow-hidden"
      >
        <div className="p-4 border-b border-black/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#C59B5F]" />
            <span className="text-xs font-bold">
              Collaborateurs actifs ({members.length})
            </span>
          </div>
          {!isAdmin && (
            <span className="text-[11px] opacity-60">
              Mode lecture seule (réservé à l'administrateur)
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs opacity-65">
            Chargement des membres du cabinet...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-black/[0.02] text-[11px] uppercase opacity-65">
                  <th className="py-3 px-4">Collaborateur</th>
                  <th className="py-3 px-4">Rôle actuel</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Attribution du rôle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {members.map((m) => {
                  const initials = m.full_name
                    .split(" ")
                    .map((p) => p[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2);

                  return (
                    <tr key={m.id} className="hover:bg-black/[0.015]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#0B2822] text-[#E6C792] flex items-center justify-center text-xs font-bold shrink-0">
                            {initials}
                          </div>
                          <div>
                            <div className="font-bold flex items-center gap-2">
                              <span>{m.full_name}</span>
                              {m.id === currentUserId && (
                                <span className="px-2 py-0.5 rounded bg-black/5 text-[10px] font-semibold">
                                  Vous
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] opacity-55 font-mono">
                              ID : {m.id.slice(0, 8)}...
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-bold uppercase">
                          {m.role}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Actif
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <select
                          disabled={!isAdmin || updatingId === m.id}
                          value={m.role}
                          onChange={(e) => handleRoleChange(m, e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-black/10 text-xs font-semibold bg-transparent outline-none disabled:opacity-50"
                        >
                          <option value="admin">Admin</option>
                          <option value="checker">Checker</option>
                          <option value="maker">Maker</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
