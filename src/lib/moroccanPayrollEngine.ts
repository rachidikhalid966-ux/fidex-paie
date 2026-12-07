import * as XLSX from "xlsx";

export interface EmployeePayrollInput {
  id: string;
  matricule: string;
  nom_complet: string;
  cin: string;
  cnss_number: string;
  fonction: string;
  date_embauche: string; // YYYY-MM-DD
  situation_familiale: "Célibataire" | "Marié(e)";
  enfants_charge: number;
  rib: string;
  salaire_base: number;
  jours_travailles: number; // Base 26 jours
  heures_supp_25: number;
  heures_supp_50: number;
  heures_supp_100: number;
  prime_imposable: number;
  indemnite_transport: number; // Exonérée jusqu'à 500 MAD (urbain)
  prime_panier: number; // Exonérée jusqu'à 34.20 MAD/jour (889.20 MAD/26j)
  taux_cimr_pct: number; // Optionnel: 0, 3, 4.5, 6
  avances_acomptes: number;
  prets_oppositions: number;
}

export interface ComputedPayslip {
  input: EmployeePayrollInput;
  anciennete_annees: number;
  taux_anciennete_pct: number;
  salaire_base_proratise: number;
  montant_hs_25: number;
  montant_hs_50: number;
  montant_hs_100: number;
  total_heures_supp: number;
  prime_anciennete: number;
  indemnite_transport_exoneree: number;
  prime_panier_exoneree: number;
  excedent_indemnites_imposable: number;
  salaire_brut_global: number;
  salaire_brut_imposable: number;
  // Retenues salariales
  base_cnss_plafonnee: number;
  cnss_salariale: number; // 4.29% plafonné 6000
  ipe_salariale: number; // 0.19% plafonné 6000
  amo_salariale: number; // 2.26% sans plafond
  cimr_salariale: number;
  total_cotisations_salariales: number;
  // IR
  taux_frais_pro_pct: number;
  frais_professionnels: number;
  salaire_net_imposable: number;
  ir_brut: number;
  reduction_charges_famille: number;
  ir_net: number;
  // Net & Charges patronales
  total_retenues: number;
  net_a_payer: number;
  cnss_patronale: number; // 8.98% plafonné 6000
  allocations_familiales: number; // 6.40% sans plafond
  ipe_patronale: number; // 0.38% plafonné 6000
  tfp_patronale: number; // 1.60% sans plafond
  amo_patronale: number; // 2.26% sans plafond
  amo_solidarite: number; // 1.85% sans plafond
  cimr_patronale: number;
  total_charges_patronales: number;
  cout_total_employeur: number;
  anomalies: string[];
}

export interface PayrollBatchTotals {
  employeesCount: number;
  totalBrutGlobal: number;
  totalBrutImposable: number;
  totalCnssSalariale: number;
  totalIpeSalariale: number;
  totalAmoSalariale: number;
  totalCimrSalariale: number;
  totalIrNet: number;
  totalNetAPayer: number;
  totalChargesPatronales: number;
  totalCoutEmployeur: number;
  anomaliesCount: number;
}

export interface RamPayrollSession {
  companyId: string;
  companyName: string;
  companyIce: string;
  companyCnss: string;
  periodYear: number;
  periodMonth: number;
  periodLabel: string;
  status: "brouillon" | "en_attente_validation" | "validee";
  updatedAt: string;
  payslips: ComputedPayslip[];
  totals: PayrollBatchTotals;
}

const RAM_SESSION_KEY = "fidex_ram_payroll_session";
const RAM_SUMMARY_KEY = "fidex_ram_summary";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function computeSeniorityYears(dateEmbauche: string, refYear: number, refMonth: number): number {
  if (!dateEmbauche) return 0;
  const start = new Date(dateEmbauche);
  if (isNaN(start.getTime())) return 0;
  const refDate = new Date(refYear, refMonth - 1, 28);
  const diffMs = refDate.getTime() - start.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365.25));
}

function getSeniorityRate(years: number): number {
  if (years >= 25) return 25;
  if (years >= 20) return 20;
  if (years >= 12) return 15;
  if (years >= 5) return 10;
  if (years >= 2) return 5;
  return 0;
}

export function calculateEmployeePayslip(
  emp: EmployeePayrollInput,
  periodYear = 2026,
  periodMonth = 12
): ComputedPayslip {
  const anomalies: string[] = [];

  if (!emp.nom_complet?.trim()) anomalies.push("Nom du salarié manquant");
  if (!emp.cin?.trim()) anomalies.push("CIN manquant");
  if (!emp.cnss_number?.trim()) anomalies.push("N° CNSS manquant");
  if (emp.jours_travailles < 0 || emp.jours_travailles > 26) {
    anomalies.push("Jours travaillés hors plage (0–26)");
  }

  // 1. Proratisation salaire de base (base légale 26 jours)
  const jours = Math.max(0, Math.min(26, Number(emp.jours_travailles) || 0));
  const salaire_base_proratise = round2((Number(emp.salaire_base) || 0) * (jours / 26));

  // Vérification SMIG (3 266.10 MAD pour 26 jours / 191h)
  const smigProratise = round2(3266.1 * (jours / 26));
  if (jours > 0 && salaire_base_proratise < smigProratise - 1) {
    anomalies.push(`Salaire de base inférieur au SMIG (${smigProratise.toFixed(2)} MAD)`);
  }

  // 2. Heures supplémentaires (Art. 201 Code du travail — taux horaire = base / 191)
  const tauxHoraire = (Number(emp.salaire_base) || 0) / 191;
  const montant_hs_25 = round2((Number(emp.heures_supp_25) || 0) * tauxHoraire * 1.25);
  const montant_hs_50 = round2((Number(emp.heures_supp_50) || 0) * tauxHoraire * 1.5);
  const montant_hs_100 = round2((Number(emp.heures_supp_100) || 0) * tauxHoraire * 2.0);
  const total_heures_supp = round2(montant_hs_25 + montant_hs_50 + montant_hs_100);

  // 3. Prime d'ancienneté (Art. 350 Code du travail)
  const anciennete_annees = computeSeniorityYears(emp.date_embauche, periodYear, periodMonth);
  const taux_anciennete_pct = getSeniorityRate(anciennete_annees);
  const prime_anciennete = round2(
    (salaire_base_proratise + total_heures_supp) * (taux_anciennete_pct / 100)
  );

  // 4. Indemnités exonérées & plafonds DGI/CNSS
  const transportVerse = Math.max(0, Number(emp.indemnite_transport) || 0);
  const panierVerse = Math.max(0, Number(emp.prime_panier) || 0);
  const plafondTransport = 500.0;
  const plafondPanier = round2(34.2 * jours);

  const indemnite_transport_exoneree = round2(Math.min(transportVerse, plafondTransport));
  const prime_panier_exoneree = round2(Math.min(panierVerse, plafondPanier));
  const excedent_indemnites_imposable = round2(
    Math.max(0, transportVerse - plafondTransport) + Math.max(0, panierVerse - plafondPanier)
  );

  const prime_imposable = Math.max(0, Number(emp.prime_imposable) || 0);

  // 5. Salaire Brut Global (SBG) et Salaire Brut Imposable (SBI)
  const salaire_brut_global = round2(
    salaire_base_proratise +
      total_heures_supp +
      prime_anciennete +
      prime_imposable +
      transportVerse +
      panierVerse
  );

  const salaire_brut_imposable = round2(
    salaire_brut_global - indemnite_transport_exoneree - prime_panier_exoneree
  );

  // 6. Cotisations sociales salariales
  const base_cnss_plafonnee = round2(Math.min(salaire_brut_imposable, 6000));
  const cnss_salariale = round2(base_cnss_plafonnee * 0.0429);
  const ipe_salariale = round2(base_cnss_plafonnee * 0.0019);
  const amo_salariale = round2(salaire_brut_imposable * 0.0226);
  const tauxCimr = Math.max(0, Number(emp.taux_cimr_pct) || 0);
  const cimr_salariale = round2(salaire_brut_imposable * (tauxCimr / 100));

  const total_cotisations_salariales = round2(
    cnss_salariale + ipe_salariale + amo_salariale + cimr_salariale
  );

  // 7. Frais professionnels & Salaire Net Imposable (CGI Art. 59-I)
  const taux_frais_pro_pct = salaire_brut_imposable <= 6500 ? 35 : 25;
  const frais_professionnels = round2(
    Math.min(salaire_brut_imposable * (taux_frais_pro_pct / 100), 2916.67)
  );

  const salaire_net_imposable = round2(
    Math.max(0, salaire_brut_imposable - total_cotisations_salariales - frais_professionnels)
  );

  // 8. Impôt sur le Revenu — Barème mensuel Loi de Finances 2026 (CGI Art. 73)
  let ir_brut = 0;
  if (salaire_net_imposable <= 3333.33) {
    ir_brut = 0;
  } else if (salaire_net_imposable <= 5000) {
    ir_brut = salaire_net_imposable * 0.1 - 333.33;
  } else if (salaire_net_imposable <= 6666.67) {
    ir_brut = salaire_net_imposable * 0.2 - 833.33;
  } else if (salaire_net_imposable <= 8333.33) {
    ir_brut = salaire_net_imposable * 0.3 - 1500.0;
  } else if (salaire_net_imposable <= 15000) {
    ir_brut = salaire_net_imposable * 0.34 - 1833.33;
  } else {
    ir_brut = salaire_net_imposable * 0.37 - 2283.33;
  }
  ir_brut = round2(Math.max(0, ir_brut));

  // Charges de famille (CGI Art. 74 : 41.67 MAD/personne, max 6 personnes = 250 MAD)
  const conjoint = emp.situation_familiale === "Marié(e)" ? 1 : 0;
  const enfants = Math.max(0, Math.floor(Number(emp.enfants_charge) || 0));
  const personnesCharge = Math.min(6, conjoint + enfants);
  const reduction_charges_famille = round2(personnesCharge * 41.67);

  const ir_net = round2(Math.max(0, ir_brut - reduction_charges_famille));

  // 9. Net à payer
  const avances = Math.max(0, Number(emp.avances_acomptes) || 0);
  const prets = Math.max(0, Number(emp.prets_oppositions) || 0);
  const total_retenues = round2(total_cotisations_salariales + ir_net + avances + prets);
  const net_a_payer = round2(salaire_brut_global - total_retenues);

  if (net_a_payer < 0) {
    anomalies.push("Net à payer négatif (vérifier avances/retenues)");
  }

  // 10. Cotisations patronales (pour Livre de Paie, Damancom & CGNC)
  const cnss_patronale = round2(base_cnss_plafonnee * 0.0898);
  const allocations_familiales = round2(salaire_brut_imposable * 0.064);
  const ipe_patronale = round2(base_cnss_plafonnee * 0.0038);
  const tfp_patronale = round2(salaire_brut_imposable * 0.016);
  const amo_patronale = round2(salaire_brut_imposable * 0.0226);
  const amo_solidarite = round2(salaire_brut_imposable * 0.0185);
  const cimr_patronale = round2(salaire_brut_imposable * (tauxCimr / 100));

  const total_charges_patronales = round2(
    cnss_patronale +
      allocations_familiales +
      ipe_patronale +
      tfp_patronale +
      amo_patronale +
      amo_solidarite +
      cimr_patronale
  );

  const cout_total_employeur = round2(salaire_brut_global + total_charges_patronales);

  return {
    input: emp,
    anciennete_annees,
    taux_anciennete_pct,
    salaire_base_proratise,
    montant_hs_25,
    montant_hs_50,
    montant_hs_100,
    total_heures_supp,
    prime_anciennete,
    indemnite_transport_exoneree,
    prime_panier_exoneree,
    excedent_indemnites_imposable,
    salaire_brut_global,
    salaire_brut_imposable,
    base_cnss_plafonnee,
    cnss_salariale,
    ipe_salariale,
    amo_salariale,
    cimr_salariale,
    total_cotisations_salariales,
    taux_frais_pro_pct,
    frais_professionnels,
    salaire_net_imposable,
    ir_brut,
    reduction_charges_famille,
    ir_net,
    total_retenues,
    net_a_payer,
    cnss_patronale,
    allocations_familiales,
    ipe_patronale,
    tfp_patronale,
    amo_patronale,
    amo_solidarite,
    cimr_patronale,
    total_charges_patronales,
    cout_total_employeur,
    anomalies,
  };
}

export function calculateBatchTotals(payslips: ComputedPayslip[]): PayrollBatchTotals {
  return payslips.reduce<PayrollBatchTotals>(
    (acc, p) => ({
      employeesCount: acc.employeesCount + 1,
      totalBrutGlobal: round2(acc.totalBrutGlobal + p.salaire_brut_global),
      totalBrutImposable: round2(acc.totalBrutImposable + p.salaire_brut_imposable),
      totalCnssSalariale: round2(acc.totalCnssSalariale + p.cnss_salariale),
      totalIpeSalariale: round2(acc.totalIpeSalariale + p.ipe_salariale),
      totalAmoSalariale: round2(acc.totalAmoSalariale + p.amo_salariale),
      totalCimrSalariale: round2(acc.totalCimrSalariale + p.cimr_salariale),
      totalIrNet: round2(acc.totalIrNet + p.ir_net),
      totalNetAPayer: round2(acc.totalNetAPayer + p.net_a_payer),
      totalChargesPatronales: round2(acc.totalChargesPatronales + p.total_charges_patronales),
      totalCoutEmployeur: round2(acc.totalCoutEmployeur + p.cout_total_employeur),
      anomaliesCount: acc.anomaliesCount + (p.anomalies.length > 0 ? 1 : 0),
    }),
    {
      employeesCount: 0,
      totalBrutGlobal: 0,
      totalBrutImposable: 0,
      totalCnssSalariale: 0,
      totalIpeSalariale: 0,
      totalAmoSalariale: 0,
      totalCimrSalariale: 0,
      totalIrNet: 0,
      totalNetAPayer: 0,
      totalChargesPatronales: 0,
      totalCoutEmployeur: 0,
      anomaliesCount: 0,
    }
  );
}

export function getSampleMoroccanEmployees(): EmployeePayrollInput[] {
  return [
    {
      id: "EMP-001",
      matricule: "MAT-001",
      nom_complet: "ALAMI YOUSSEF",
      cin: "BK284910",
      cnss_number: "148920451",
      fonction: "Directeur Administratif et Financier",
      date_embauche: "2019-03-01",
      situation_familiale: "Marié(e)",
      enfants_charge: 2,
      rib: "007780000148920451001245",
      salaire_base: 18500,
      jours_travailles: 26,
      heures_supp_25: 0,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 2000,
      indemnite_transport: 500,
      prime_panier: 0,
      taux_cimr_pct: 6,
      avances_acomptes: 0,
      prets_oppositions: 0,
    },
    {
      id: "EMP-002",
      matricule: "MAT-002",
      nom_complet: "BENNANI SALMA",
      cin: "BE749201",
      cnss_number: "173849201",
      fonction: "Comptable Confirmée",
      date_embauche: "2021-06-15",
      situation_familiale: "Marié(e)",
      enfants_charge: 1,
      rib: "011780000074920199381210",
      salaire_base: 9500,
      jours_travailles: 26,
      heures_supp_25: 4,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 800,
      indemnite_transport: 500,
      prime_panier: 520,
      taux_cimr_pct: 3,
      avances_acomptes: 1000,
      prets_oppositions: 0,
    },
    {
      id: "EMP-003",
      matricule: "MAT-003",
      nom_complet: "TAZI MEHDI",
      cin: "D839201",
      cnss_number: "194820394",
      fonction: "Responsable Commercial",
      date_embauche: "2023-01-10",
      situation_familiale: "Célibataire",
      enfants_charge: 0,
      rib: "022780000194820394881122",
      salaire_base: 8000,
      jours_travailles: 26,
      heures_supp_25: 0,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 1500,
      indemnite_transport: 500,
      prime_panier: 520,
      taux_cimr_pct: 0,
      avances_acomptes: 0,
      prets_oppositions: 0,
    },
    {
      id: "EMP-004",
      matricule: "MAT-004",
      nom_complet: "CHRAIBI FATIMA ZAHRA",
      cin: "G592018",
      cnss_number: "204918273",
      fonction: "Assistante Administrative",
      date_embauche: "2024-02-01",
      situation_familiale: "Célibataire",
      enfants_charge: 0,
      rib: "007780000204918273554433",
      salaire_base: 5200,
      jours_travailles: 25,
      heures_supp_25: 6,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 300,
      indemnite_transport: 500,
      prime_panier: 500,
      taux_cimr_pct: 0,
      avances_acomptes: 0,
      prets_oppositions: 0,
    },
    {
      id: "EMP-005",
      matricule: "MAT-005",
      nom_complet: "IDRISSI RACHID",
      cin: "JA194820",
      cnss_number: "159283746",
      fonction: "Agent Logistique & Livraison",
      date_embauche: "2018-09-01",
      situation_familiale: "Marié(e)",
      enfants_charge: 3,
      rib: "181810211111592837460019",
      salaire_base: 3800,
      jours_travailles: 26,
      heures_supp_25: 8,
      heures_supp_50: 4,
      heures_supp_100: 0,
      prime_imposable: 250,
      indemnite_transport: 500,
      prime_panier: 780,
      taux_cimr_pct: 0,
      avances_acomptes: 500,
      prets_oppositions: 0,
    },
  ];
}

export function downloadExcelTemplate(companyName?: string): void {
  const sample = getSampleMoroccanEmployees();
  const rows = sample.map((e) => ({
    Matricule: e.matricule,
    Nom_Complet: e.nom_complet,
    CIN: e.cin,
    Numero_CNSS: e.cnss_number,
    Fonction: e.fonction,
    Date_Embauche: e.date_embauche,
    Situation_Familiale: e.situation_familiale,
    Enfants_Charge: e.enfants_charge,
    RIB: e.rib,
    Salaire_Base_MAD: e.salaire_base,
    Jours_Travailles: e.jours_travailles,
    Heures_Supp_25: e.heures_supp_25,
    Heures_Supp_50: e.heures_supp_50,
    Heures_Supp_100: e.heures_supp_100,
    Prime_Imposable_MAD: e.prime_imposable,
    Indemnite_Transport_MAD: e.indemnite_transport,
    Prime_Panier_MAD: e.prime_panier,
    Taux_CIMR_Pct: e.taux_cimr_pct,
    Avances_Acomptes_MAD: e.avances_acomptes,
    Prets_Oppositions_MAD: e.prets_oppositions,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Variables_Paie");

  const safeSlug = (companyName || "FIDEX")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 24);
  XLSX.writeFile(workbook, `Modele_Variables_Paie_${safeSlug}.xlsx`);
}

export async function parseExcelFileToInputs(file: File): Promise<EmployeePayrollInput[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, { defval: "" });

  return rawRows
    .filter((row) => String(row.Nom_Complet || row["Nom complet"] || row.NOM || "").trim() !== "")
    .map((row, idx) => {
      const sitRaw = String(row.Situation_Familiale || row.Situation || "Célibataire").toLowerCase();
      const isMarried = sitRaw.startsWith("m");

      return {
        id: `EMP-${Date.now()}-${idx + 1}`,
        matricule: String(row.Matricule || `MAT-${String(idx + 1).padStart(3, "0")}`).trim(),
        nom_complet: String(row.Nom_Complet || row["Nom complet"] || row.NOM || "").trim(),
        cin: String(row.CIN || "").trim().toUpperCase(),
        cnss_number: String(row.Numero_CNSS || row.CNSS || "").trim(),
        fonction: String(row.Fonction || "Salarié").trim(),
        date_embauche: String(row.Date_Embauche || "2024-01-01").trim(),
        situation_familiale: isMarried ? "Marié(e)" : "Célibataire",
        enfants_charge: Number(row.Enfants_Charge ?? row.Enfants ?? 0) || 0,
        rib: String(row.RIB || "").trim(),
        salaire_base: Number(row.Salaire_Base_MAD ?? row.Salaire_Base ?? 0) || 0,
        jours_travailles:
          row.Jours_Travailles !== "" && row.Jours_Travailles !== undefined
            ? Number(row.Jours_Travailles)
            : 26,
        heures_supp_25: Number(row.Heures_Supp_25 ?? 0) || 0,
        heures_supp_50: Number(row.Heures_Supp_50 ?? 0) || 0,
        heures_supp_100: Number(row.Heures_Supp_100 ?? 0) || 0,
        prime_imposable: Number(row.Prime_Imposable_MAD ?? row.Prime_Imposable ?? 0) || 0,
        indemnite_transport:
          Number(row.Indemnite_Transport_MAD ?? row.Indemnite_Transport ?? 0) || 0,
        prime_panier: Number(row.Prime_Panier_MAD ?? row.Prime_Panier ?? 0) || 0,
        taux_cimr_pct: Number(row.Taux_CIMR_Pct ?? row.Taux_CIMR ?? 0) || 0,
        avances_acomptes: Number(row.Avances_Acomptes_MAD ?? row.Avances ?? 0) || 0,
        prets_oppositions: Number(row.Prets_Oppositions_MAD ?? row.Prets ?? 0) || 0,
      };
    });
}

export function saveRamSessionToBrowser(session: RamPayrollSession): void {
  sessionStorage.setItem(RAM_SESSION_KEY, JSON.stringify(session));

  const summary = {
    companyName: session.companyName,
    periodLabel: session.periodLabel,
    employeesCount: session.totals.employeesCount,
    totalBrut: session.totals.totalBrutGlobal,
    totalNet: session.totals.totalNetAPayer,
    totalCnssAmo: round2(
      session.totals.totalCnssSalariale +
        session.totals.totalIpeSalariale +
        session.totals.totalAmoSalariale +
        session.totals.totalChargesPatronales
    ),
    totalIr: session.totals.totalIrNet,
  };
  sessionStorage.setItem(RAM_SUMMARY_KEY, JSON.stringify(summary));
}

export function loadRamSessionFromBrowser(): RamPayrollSession | null {
  try {
    const raw = sessionStorage.getItem(RAM_SESSION_KEY);
    return raw ? (JSON.parse(raw) as RamPayrollSession) : null;
  } catch {
    return null;
  }
}

export function purgeRamSessionFromBrowser(): void {
  sessionStorage.removeItem(RAM_SESSION_KEY);
  sessionStorage.removeItem(RAM_SUMMARY_KEY);
}
