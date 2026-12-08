import * as XLSX from "xlsx";

export type ContractType = "CDI" | "CDD" | "ANAPEC" | "Tahfiz" | "Stage" | "Saisonnier";
export type RemunerationRegime = "Mensuel" | "Horaire" | "Journalier";
export type IdDocumentType = "CIN" | "Carte de séjour" | "Passeport";
export type FamilyStatus = "Célibataire" | "Marié(e)" | "Divorcé(e)" | "Veuf(ve)";
export type ProfessionalCategory = "Cadre" | "Employé" | "Ouvrier";
export type PaymentMethod = "Virement" | "Chèque" | "Espèces";
export type TransportZone = "urbain" | "hors_urbain";

export interface EmployeePayrollInput {
  id: string;
  // 1. Identité, Famille & Poste
  matricule: string;
  nom_complet: string;
  type_piece?: IdDocumentType;
  cin: string; // Numéro de pièce (CIN / Séjour / Passeport)
  date_naissance?: string; // YYYY-MM-DD
  sexe?: "M" | "F";
  nationalite?: string;
  adresse?: string;
  ville?: string;
  situation_familiale: FamilyStatus;
  enfants_charge: number;
  fonction: string;
  categorie_pro?: ProfessionalCategory;
  departement?: string;
  date_embauche: string; // YYYY-MM-DD
  date_depart?: string; // YYYY-MM-DD (optionnel)

  // 2. Contrat, Protection Sociale & Fiscalité
  type_contrat?: ContractType;
  cnss_number: string;
  exonere_cnss?: boolean;
  exonere_amo?: boolean;
  exonere_ir?: boolean;
  calcul_anciennete_auto?: boolean;
  taux_cimr_pct: number; // Part salariale: 0, 3, 4.5, 6...
  taux_cimr_patronal_pct?: number; // Part patronale (si différent)
  mutuelle_salariale?: number; // MAD / mois
  mutuelle_patronale?: number; // MAD / mois
  taux_frais_pro_mode?: "auto" | "custom";
  taux_frais_pro_custom_pct?: number;
  interets_pret_logement?: number; // MAD / mois (déductible IR dans la limite de 10% SNI)

  // 3. Rémunération, Primes & Indemnités
  regime_remuneration?: RemunerationRegime;
  salaire_base: number; // Mensuel, Horaire ou Journalier selon régime
  jours_travailles: number; // Base 26 jours (Mensuel / Journalier)
  heures_travaillees?: number; // Base 191h (si régime Horaire)
  heures_supp_25: number;
  heures_supp_50: number;
  heures_supp_100: number;
  prime_imposable: number;
  indemnite_transport: number; // Exonérée jusqu'à 500 MAD (urbain) ou 750 MAD (hors urbain)
  zone_transport?: TransportZone;
  prime_panier: number; // Exonérée jusqu'à 34.20 MAD/jour
  indemnite_deplacement?: number; // Déplacement / Représentation exonérée
  avantages_nature?: number; // Logement, voiture... (imposable sans frais pro)

  // 4. Retenues, Banque & Congés
  avances_acomptes: number;
  prets_oppositions: number;
  mode_paiement?: PaymentMethod;
  banque?: string;
  rib: string;
  conges_solde_anterieur?: number;
  conges_acquis_mois?: number;
  conges_pris_mois?: number;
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
  indemnite_deplacement_exoneree: number;
  excedent_indemnites_imposable: number;
  avantages_nature: number;
  salaire_brut_global: number;
  salaire_brut_imposable: number;
  // Retenues salariales
  base_cnss_plafonnee: number;
  cnss_salariale: number; // 4.29% plafonné 6000
  ipe_salariale: number; // 0.19% plafonné 6000
  amo_salariale: number; // 2.26% sans plafond
  cimr_salariale: number;
  mutuelle_salariale: number;
  total_cotisations_salariales: number;
  // IR
  taux_frais_pro_pct: number;
  frais_professionnels: number;
  deduction_pret_logement: number;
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
  mutuelle_patronale: number;
  total_charges_patronales: number;
  cout_total_employeur: number;
  // Congés payés
  conges_solde_restant: number;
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

export const MOROCCAN_BANKS: Record<string, string> = {
  "007": "Attijariwafa Bank",
  "011": "Bank of Africa (BMCE)",
  "013": "BMCI",
  "021": "Crédit du Maroc",
  "022": "Société Générale Maroc",
  "101": "Banque Populaire",
  "127": "Banque Populaire",
  "145": "Banque Populaire",
  "150": "Banque Populaire",
  "164": "Banque Populaire",
  "178": "Banque Populaire",
  "181": "Banque Populaire",
  "190": "Banque Populaire",
  "230": "CIH Bank",
  "350": "Al Barid Bank",
  "360": "Umnia Bank",
  "365": "Bank Assafa",
};

const RAM_SESSION_KEY = "fidex_ram_payroll_session";
const RAM_SUMMARY_KEY = "fidex_ram_summary";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function validateMoroccanRib(rib: string): {
  valid: boolean;
  cleaned: string;
  detectedBank?: string;
  error?: string;
} {
  const cleaned = (rib || "").replace(/[\s-]/g, "");
  if (!cleaned) {
    return { valid: true, cleaned: "" };
  }
  if (!/^\d{24}$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: `RIB invalide (${cleaned.length}/24 chiffres requis)`,
    };
  }
  const bankCode = cleaned.slice(0, 3);
  const detectedBank = MOROCCAN_BANKS[bankCode];
  return { valid: true, cleaned, detectedBank };
}

export function createDefaultEmployeeInput(index = 1): EmployeePayrollInput {
  return {
    id: `EMP-${Date.now()}-${index}`,
    matricule: `MAT-${String(index).padStart(3, "0")}`,
    nom_complet: "",
    type_piece: "CIN",
    cin: "",
    date_naissance: "",
    sexe: "M",
    nationalite: "Marocaine",
    adresse: "",
    ville: "",
    situation_familiale: "Célibataire",
    enfants_charge: 0,
    fonction: "",
    categorie_pro: "Employé",
    departement: "Administration",
    date_embauche: new Date().toISOString().slice(0, 10),
    date_depart: "",
    type_contrat: "CDI",
    cnss_number: "",
    exonere_cnss: false,
    exonere_amo: false,
    exonere_ir: false,
    calcul_anciennete_auto: true,
    taux_cimr_pct: 0,
    taux_cimr_patronal_pct: 0,
    mutuelle_salariale: 0,
    mutuelle_patronale: 0,
    taux_frais_pro_mode: "auto",
    taux_frais_pro_custom_pct: 35,
    interets_pret_logement: 0,
    regime_remuneration: "Mensuel",
    salaire_base: 4000,
    jours_travailles: 26,
    heures_travaillees: 191,
    heures_supp_25: 0,
    heures_supp_50: 0,
    heures_supp_100: 0,
    prime_imposable: 0,
    indemnite_transport: 0,
    zone_transport: "urbain",
    prime_panier: 0,
    indemnite_deplacement: 0,
    avantages_nature: 0,
    avances_acomptes: 0,
    prets_oppositions: 0,
    mode_paiement: "Virement",
    banque: "",
    rib: "",
    conges_solde_anterieur: 0,
    conges_acquis_mois: 1.5,
    conges_pris_mois: 0,
  };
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

  const contractType: ContractType = emp.type_contrat || "CDI";
  const regime: RemunerationRegime = emp.regime_remuneration || "Mensuel";
  const paymentMode: PaymentMethod = emp.mode_paiement || "Virement";

  const isExonereCnss =
    emp.exonere_cnss !== undefined
      ? emp.exonere_cnss
      : contractType === "ANAPEC" || contractType === "Stage";
  const isExonereAmo =
    emp.exonere_amo !== undefined ? emp.exonere_amo : contractType === "Stage";
  const isExonereIr =
    emp.exonere_ir !== undefined
      ? emp.exonere_ir
      : contractType === "ANAPEC" || contractType === "Stage";

  if (!emp.nom_complet?.trim()) anomalies.push("Nom du salarié manquant");
  if (!emp.cin?.trim()) anomalies.push("N° pièce d'identité (CIN/Séjour) manquant");
  if (!isExonereCnss && !emp.cnss_number?.trim()) {
    anomalies.push("N° CNSS manquant pour un salarié assujetti");
  }

  if (paymentMode === "Virement") {
    const ribCheck = validateMoroccanRib(emp.rib);
    if (!ribCheck.cleaned) {
      anomalies.push("RIB manquant pour un paiement par virement");
    } else if (!ribCheck.valid && ribCheck.error) {
      anomalies.push(ribCheck.error);
    }
  }

  // 1. Salaire de base selon le régime (Mensuel / Horaire / Journalier)
  let salaire_base_proratise = 0;
  let tauxHoraire = 0;
  let joursEffectifs = 26;

  if (regime === "Horaire") {
    const heures = Math.max(0, Number(emp.heures_travaillees) || 0);
    tauxHoraire = Math.max(0, Number(emp.salaire_base) || 0);
    salaire_base_proratise = round2(tauxHoraire * heures);
    joursEffectifs = Math.min(26, Math.round((heures / 191) * 26));

    if (heures > 0 && tauxHoraire < 17.1 - 0.01 && contractType !== "Stage") {
      anomalies.push(`Taux horaire (${tauxHoraire.toFixed(2)} MAD) inférieur au SMIG horaire (17.10 MAD)`);
    }
  } else if (regime === "Journalier") {
    const jours = Math.max(0, Math.min(31, Number(emp.jours_travailles) || 0));
    const tauxJournalier = Math.max(0, Number(emp.salaire_base) || 0);
    salaire_base_proratise = round2(tauxJournalier * jours);
    tauxHoraire = (tauxJournalier * 26) / 191;
    joursEffectifs = Math.min(26, jours);

    const smigJournalier = round2(3266.1 / 26);
    if (jours > 0 && tauxJournalier < smigJournalier - 0.1 && contractType !== "Stage") {
      anomalies.push(`Taux journalier inférieur au SMIG (${smigJournalier.toFixed(2)} MAD/j)`);
    }
  } else {
    // Régime Mensuel (base légale 26 jours)
    if (emp.jours_travailles < 0 || emp.jours_travailles > 26) {
      anomalies.push("Jours travaillés hors plage (0–26)");
    }
    const jours = Math.max(0, Math.min(26, Number(emp.jours_travailles) || 0));
    joursEffectifs = jours;
    salaire_base_proratise = round2((Number(emp.salaire_base) || 0) * (jours / 26));
    tauxHoraire = (Number(emp.salaire_base) || 0) / 191;

    const smigProratise = round2(3266.1 * (jours / 26));
    if (jours > 0 && salaire_base_proratise < smigProratise - 1 && contractType !== "Stage") {
      anomalies.push(`Salaire de base inférieur au SMIG (${smigProratise.toFixed(2)} MAD)`);
    }
  }

  // 2. Heures supplémentaires (Art. 201 Code du travail)
  const montant_hs_25 = round2((Number(emp.heures_supp_25) || 0) * tauxHoraire * 1.25);
  const montant_hs_50 = round2((Number(emp.heures_supp_50) || 0) * tauxHoraire * 1.5);
  const montant_hs_100 = round2((Number(emp.heures_supp_100) || 0) * tauxHoraire * 2.0);
  const total_heures_supp = round2(montant_hs_25 + montant_hs_50 + montant_hs_100);

  // 3. Prime d'ancienneté (Art. 350 Code du travail)
  const autoSeniority = emp.calcul_anciennete_auto !== false;
  const anciennete_annees = computeSeniorityYears(emp.date_embauche, periodYear, periodMonth);
  const taux_anciennete_pct = autoSeniority ? getSeniorityRate(anciennete_annees) : 0;
  const prime_anciennete = autoSeniority
    ? round2((salaire_base_proratise + total_heures_supp) * (taux_anciennete_pct / 100))
    : 0;

  // 4. Indemnités exonérées & plafonds DGI/CNSS
  const transportVerse = Math.max(0, Number(emp.indemnite_transport) || 0);
  const panierVerse = Math.max(0, Number(emp.prime_panier) || 0);
  const deplacementVerse = Math.max(0, Number(emp.indemnite_deplacement) || 0);

  const plafondTransport = emp.zone_transport === "hors_urbain" ? 750.0 : 500.0;
  const plafondPanier = round2(34.2 * joursEffectifs);

  const indemnite_transport_exoneree = round2(Math.min(transportVerse, plafondTransport));
  const prime_panier_exoneree = round2(Math.min(panierVerse, plafondPanier));
  const indemnite_deplacement_exoneree = round2(deplacementVerse);

  const excedent_indemnites_imposable = round2(
    Math.max(0, transportVerse - plafondTransport) + Math.max(0, panierVerse - plafondPanier)
  );

  const prime_imposable = Math.max(0, Number(emp.prime_imposable) || 0);
  const avantages_nature = Math.max(0, Number(emp.avantages_nature) || 0);

  // 5. Salaire Brut Global (SBG) et Salaire Brut Imposable (SBI)
  const salaire_brut_global = round2(
    salaire_base_proratise +
      total_heures_supp +
      prime_anciennete +
      prime_imposable +
      transportVerse +
      panierVerse +
      deplacementVerse +
      avantages_nature
  );

  const salaire_brut_imposable = round2(
    Math.max(
      0,
      salaire_brut_global -
        indemnite_transport_exoneree -
        prime_panier_exoneree -
        indemnite_deplacement_exoneree
    )
  );

  // 6. Cotisations sociales salariales
  const base_cnss_plafonnee = isExonereCnss ? 0 : round2(Math.min(salaire_brut_imposable, 6000));
  const cnss_salariale = isExonereCnss ? 0 : round2(base_cnss_plafonnee * 0.0429);
  const ipe_salariale = isExonereCnss ? 0 : round2(base_cnss_plafonnee * 0.0019);
  const amo_salariale = isExonereAmo ? 0 : round2(salaire_brut_imposable * 0.0226);

  const tauxCimrSal = Math.max(0, Number(emp.taux_cimr_pct) || 0);
  const cimr_salariale = round2(salaire_brut_imposable * (tauxCimrSal / 100));
  const mutuelle_salariale = round2(Math.max(0, Number(emp.mutuelle_salariale) || 0));

  const total_cotisations_salariales = round2(
    cnss_salariale + ipe_salariale + amo_salariale + cimr_salariale + mutuelle_salariale
  );

  // 7. Frais professionnels & Salaire Net Imposable (CGI Art. 59-I — hors avantages en nature)
  const baseFraisPro = Math.max(0, salaire_brut_imposable - avantages_nature);
  const taux_frais_pro_pct =
    emp.taux_frais_pro_mode === "custom"
      ? Math.max(0, Number(emp.taux_frais_pro_custom_pct) || 0)
      : baseFraisPro <= 6500
      ? 35
      : 25;

  const frais_professionnels = round2(
    Math.min(baseFraisPro * (taux_frais_pro_pct / 100), 2916.67)
  );

  const sniAvantPret = Math.max(
    0,
    salaire_brut_imposable - total_cotisations_salariales - frais_professionnels
  );

  // Déduction intérêts prêt logement (plafonnée à 10% du SNI avant déduction)
  const interetsPret = Math.max(0, Number(emp.interets_pret_logement) || 0);
  const deduction_pret_logement = round2(Math.min(interetsPret, sniAvantPret * 0.1));

  const salaire_net_imposable = round2(Math.max(0, sniAvantPret - deduction_pret_logement));

  // 8. Impôt sur le Revenu — Barème mensuel Loi de Finances 2026 (CGI Art. 73)
  let ir_brut = 0;
  if (!isExonereIr) {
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
  }
  ir_brut = round2(Math.max(0, ir_brut));

  // Charges de famille (CGI Art. 74 : 41.67 MAD/personne, max 6 personnes = 250 MAD)
  const conjoint = emp.situation_familiale === "Marié(e)" ? 1 : 0;
  const enfants = Math.max(0, Math.floor(Number(emp.enfants_charge) || 0));
  const personnesCharge = Math.min(6, conjoint + enfants);
  const reduction_charges_famille = isExonereIr ? 0 : round2(personnesCharge * 41.67);

  const ir_net = isExonereIr ? 0 : round2(Math.max(0, ir_brut - reduction_charges_famille));

  // 9. Net à payer (déduction faite des avantages en nature déjà perçus en nature)
  const avances = Math.max(0, Number(emp.avances_acomptes) || 0);
  const prets = Math.max(0, Number(emp.prets_oppositions) || 0);
  const total_retenues = round2(
    total_cotisations_salariales + ir_net + avances + prets + avantages_nature
  );
  const net_a_payer = round2(salaire_brut_global - total_retenues);

  if (net_a_payer < 0) {
    anomalies.push("Net à payer négatif (vérifier avances/retenues)");
  }

  // 10. Cotisations patronales (pour Livre de Paie, Damancom & CGNC)
  const cnss_patronale = isExonereCnss ? 0 : round2(base_cnss_plafonnee * 0.0898);
  const allocations_familiales = isExonereCnss ? 0 : round2(salaire_brut_imposable * 0.064);
  const ipe_patronale = isExonereCnss ? 0 : round2(base_cnss_plafonnee * 0.0038);
  const tfp_patronale = isExonereCnss ? 0 : round2(salaire_brut_imposable * 0.016);
  const amo_patronale = isExonereAmo ? 0 : round2(salaire_brut_imposable * 0.0226);
  const amo_solidarite = isExonereAmo ? 0 : round2(salaire_brut_imposable * 0.0185);

  const tauxCimrPat =
    emp.taux_cimr_patronal_pct !== undefined && emp.taux_cimr_patronal_pct > 0
      ? Number(emp.taux_cimr_patronal_pct)
      : tauxCimrSal;
  const cimr_patronale = round2(salaire_brut_imposable * (tauxCimrPat / 100));
  const mutuelle_patronale = round2(Math.max(0, Number(emp.mutuelle_patronale) || 0));

  const total_charges_patronales = round2(
    cnss_patronale +
      allocations_familiales +
      ipe_patronale +
      tfp_patronale +
      amo_patronale +
      amo_solidarite +
      cimr_patronale +
      mutuelle_patronale
  );

  const cout_total_employeur = round2(salaire_brut_global + total_charges_patronales);

  // 11. Solde de congés payés
  const soldeAnt = Number(emp.conges_solde_anterieur) || 0;
  const acquisMois = emp.conges_acquis_mois !== undefined ? Number(emp.conges_acquis_mois) : 1.5;
  const prisMois = Number(emp.conges_pris_mois) || 0;
  const conges_solde_restant = round2(soldeAnt + acquisMois - prisMois);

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
    indemnite_deplacement_exoneree,
    excedent_indemnites_imposable,
    avantages_nature,
    salaire_brut_global,
    salaire_brut_imposable,
    base_cnss_plafonnee,
    cnss_salariale,
    ipe_salariale,
    amo_salariale,
    cimr_salariale,
    mutuelle_salariale,
    total_cotisations_salariales,
    taux_frais_pro_pct,
    frais_professionnels,
    deduction_pret_logement,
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
    mutuelle_patronale,
    total_charges_patronales,
    cout_total_employeur,
    conges_solde_restant,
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
      type_piece: "CIN",
      cin: "BK284910",
      date_naissance: "1984-05-14",
      sexe: "M",
      nationalite: "Marocaine",
      adresse: "42 Bd d'Anfa, Quartier Racine",
      ville: "Casablanca",
      situation_familiale: "Marié(e)",
      enfants_charge: 2,
      fonction: "Directeur Administratif et Financier",
      categorie_pro: "Cadre",
      departement: "Direction Financière",
      date_embauche: "2019-03-01",
      type_contrat: "CDI",
      cnss_number: "148920451",
      exonere_cnss: false,
      exonere_amo: false,
      exonere_ir: false,
      calcul_anciennete_auto: true,
      taux_cimr_pct: 6,
      taux_cimr_patronal_pct: 6,
      mutuelle_salariale: 250,
      mutuelle_patronale: 250,
      taux_frais_pro_mode: "auto",
      interets_pret_logement: 850,
      regime_remuneration: "Mensuel",
      salaire_base: 18500,
      jours_travailles: 26,
      heures_supp_25: 0,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 2000,
      indemnite_transport: 500,
      zone_transport: "urbain",
      prime_panier: 0,
      indemnite_deplacement: 1000,
      avantages_nature: 0,
      avances_acomptes: 0,
      prets_oppositions: 0,
      mode_paiement: "Virement",
      banque: "Attijariwafa Bank",
      rib: "007780000148920451001245",
      conges_solde_anterieur: 12,
      conges_acquis_mois: 1.5,
      conges_pris_mois: 0,
    },
    {
      id: "EMP-002",
      matricule: "MAT-002",
      nom_complet: "BENNANI SALMA",
      type_piece: "CIN",
      cin: "BE749201",
      date_naissance: "1992-11-20",
      sexe: "F",
      nationalite: "Marocaine",
      adresse: "15 Rue Ibnou Khaldoun, Agdal",
      ville: "Rabat",
      situation_familiale: "Marié(e)",
      enfants_charge: 1,
      fonction: "Comptable Confirmée",
      categorie_pro: "Employé",
      departement: "Comptabilité",
      date_embauche: "2021-06-15",
      type_contrat: "CDI",
      cnss_number: "173849201",
      exonere_cnss: false,
      exonere_amo: false,
      exonere_ir: false,
      calcul_anciennete_auto: true,
      taux_cimr_pct: 3,
      taux_cimr_patronal_pct: 3,
      mutuelle_salariale: 120,
      mutuelle_patronale: 120,
      taux_frais_pro_mode: "auto",
      interets_pret_logement: 0,
      regime_remuneration: "Mensuel",
      salaire_base: 9500,
      jours_travailles: 26,
      heures_supp_25: 4,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 800,
      indemnite_transport: 500,
      zone_transport: "urbain",
      prime_panier: 520,
      indemnite_deplacement: 0,
      avantages_nature: 0,
      avances_acomptes: 1000,
      prets_oppositions: 0,
      mode_paiement: "Virement",
      banque: "Bank of Africa (BMCE)",
      rib: "011780000074920199381210",
      conges_solde_anterieur: 8.5,
      conges_acquis_mois: 1.5,
      conges_pris_mois: 0,
    },
    {
      id: "EMP-003",
      matricule: "MAT-003",
      nom_complet: "TAZI MEHDI",
      type_piece: "CIN",
      cin: "D839201",
      date_naissance: "1999-02-08",
      sexe: "M",
      nationalite: "Marocaine",
      adresse: "Lotissement Al Wifaq, N° 88",
      ville: "Tanger",
      situation_familiale: "Célibataire",
      enfants_charge: 0,
      fonction: "Chargé Commercial Junior (Idmaj)",
      categorie_pro: "Employé",
      departement: "Commercial",
      date_embauche: "2025-09-01",
      type_contrat: "ANAPEC",
      cnss_number: "194820394",
      exonere_cnss: true,
      exonere_amo: false,
      exonere_ir: true,
      calcul_anciennete_auto: true,
      taux_cimr_pct: 0,
      taux_cimr_patronal_pct: 0,
      mutuelle_salariale: 0,
      mutuelle_patronale: 0,
      taux_frais_pro_mode: "auto",
      interets_pret_logement: 0,
      regime_remuneration: "Mensuel",
      salaire_base: 5500,
      jours_travailles: 26,
      heures_supp_25: 0,
      heures_supp_50: 0,
      heures_supp_100: 0,
      prime_imposable: 500,
      indemnite_transport: 500,
      zone_transport: "urbain",
      prime_panier: 520,
      indemnite_deplacement: 0,
      avantages_nature: 0,
      avances_acomptes: 0,
      prets_oppositions: 0,
      mode_paiement: "Virement",
      banque: "Société Générale Maroc",
      rib: "022780000194820394881122",
      conges_solde_anterieur: 4.5,
      conges_acquis_mois: 1.5,
      conges_pris_mois: 0,
    },
  ];
}

export function downloadExcelTemplate(companyName?: string): void {
  const sample = getSampleMoroccanEmployees();
  const rows = sample.map((e) => ({
    Matricule: e.matricule,
    Nom_Complet: e.nom_complet,
    Type_Piece: e.type_piece || "CIN",
    CIN: e.cin,
    Date_Naissance: e.date_naissance || "",
    Sexe: e.sexe || "M",
    Nationalite: e.nationalite || "Marocaine",
    Adresse: e.adresse || "",
    Ville: e.ville || "",
    Situation_Familiale: e.situation_familiale,
    Enfants_Charge: e.enfants_charge,
    Fonction: e.fonction,
    Categorie: e.categorie_pro || "Employé",
    Departement: e.departement || "Administration",
    Date_Embauche: e.date_embauche,
    Date_Depart: e.date_depart || "",
    Type_Contrat: e.type_contrat || "CDI",
    Numero_CNSS: e.cnss_number,
    Exonere_CNSS: e.exonere_cnss ? "OUI" : "NON",
    Exonere_AMO: e.exonere_amo ? "OUI" : "NON",
    Exonere_IR: e.exonere_ir ? "OUI" : "NON",
    Regime: e.regime_remuneration || "Mensuel",
    Salaire_Base_MAD: e.salaire_base,
    Jours_Travailles: e.jours_travailles,
    Heures_Travaillees: e.heures_travaillees ?? 191,
    Heures_Supp_25: e.heures_supp_25,
    Heures_Supp_50: e.heures_supp_50,
    Heures_Supp_100: e.heures_supp_100,
    Prime_Imposable_MAD: e.prime_imposable,
    Indemnite_Transport_MAD: e.indemnite_transport,
    Zone_Transport: e.zone_transport || "urbain",
    Prime_Panier_MAD: e.prime_panier,
    Indemnite_Deplacement_MAD: e.indemnite_deplacement || 0,
    Avantages_Nature_MAD: e.avantages_nature || 0,
    Taux_CIMR_Pct: e.taux_cimr_pct,
    Mutuelle_Salariale_MAD: e.mutuelle_salariale || 0,
    Interets_Pret_Logement_MAD: e.interets_pret_logement || 0,
    Avances_Acomptes_MAD: e.avances_acomptes,
    Prets_Oppositions_MAD: e.prets_oppositions,
    Mode_Paiement: e.mode_paiement || "Virement",
    Banque: e.banque || "",
    RIB: e.rib,
    Solde_Conges_Anterieur: e.conges_solde_anterieur ?? 0,
    Conges_Pris_Mois: e.conges_pris_mois ?? 0,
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

  const parseBool = (val: any): boolean => {
    const s = String(val || "").trim().toUpperCase();
    return s === "OUI" || s === "TRUE" || s === "1" || s === "YES";
  };

  return rawRows
    .filter((row) => String(row.Nom_Complet || row["Nom complet"] || row.NOM || "").trim() !== "")
    .map((row, idx) => {
      const sitRaw = String(row.Situation_Familiale || row.Situation || "Célibataire").toLowerCase();
      let situation: FamilyStatus = "Célibataire";
      if (sitRaw.startsWith("m")) situation = "Marié(e)";
      else if (sitRaw.startsWith("d")) situation = "Divorcé(e)";
      else if (sitRaw.startsWith("v")) situation = "Veuf(ve)";

      const contratRaw = String(row.Type_Contrat || "CDI").trim().toUpperCase();
      let typeContrat: ContractType = "CDI";
      if (contratRaw === "CDD") typeContrat = "CDD";
      else if (contratRaw.includes("ANAPEC") || contratRaw.includes("IDMAJ")) typeContrat = "ANAPEC";
      else if (contratRaw.includes("TAHFIZ")) typeContrat = "Tahfiz";
      else if (contratRaw.includes("STAGE")) typeContrat = "Stage";
      else if (contratRaw.includes("SAISON")) typeContrat = "Saisonnier";

      const regimeRaw = String(row.Regime || "Mensuel").trim().toLowerCase();
      const regime: RemunerationRegime = regimeRaw.startsWith("h")
        ? "Horaire"
        : regimeRaw.startsWith("j")
        ? "Journalier"
        : "Mensuel";

      const ribStr = String(row.RIB || "").replace(/[\s-]/g, "");
      const ribCheck = validateMoroccanRib(ribStr);

      return {
        id: `EMP-${Date.now()}-${idx + 1}`,
        matricule: String(row.Matricule || `MAT-${String(idx + 1).padStart(3, "0")}`).trim(),
        nom_complet: String(row.Nom_Complet || row["Nom complet"] || row.NOM || "").trim(),
        type_piece: (row.Type_Piece as IdDocumentType) || "CIN",
        cin: String(row.CIN || "").trim().toUpperCase(),
        date_naissance: String(row.Date_Naissance || "").trim(),
        sexe: String(row.Sexe || "M").toUpperCase().startsWith("F") ? "F" : "M",
        nationalite: String(row.Nationalite || "Marocaine").trim(),
        adresse: String(row.Adresse || "").trim(),
        ville: String(row.Ville || "").trim(),
        situation_familiale: situation,
        enfants_charge: Number(row.Enfants_Charge ?? row.Enfants ?? 0) || 0,
        fonction: String(row.Fonction || "Salarié").trim(),
        categorie_pro: (row.Categorie as ProfessionalCategory) || "Employé",
        departement: String(row.Departement || "Administration").trim(),
        date_embauche: String(row.Date_Embauche || "2024-01-01").trim(),
        date_depart: String(row.Date_Depart || "").trim(),
        type_contrat: typeContrat,
        cnss_number: String(row.Numero_CNSS || row.CNSS || "").trim(),
        exonere_cnss: row.Exonere_CNSS !== "" ? parseBool(row.Exonere_CNSS) : undefined,
        exonere_amo: row.Exonere_AMO !== "" ? parseBool(row.Exonere_AMO) : undefined,
        exonere_ir: row.Exonere_IR !== "" ? parseBool(row.Exonere_IR) : undefined,
        calcul_anciennete_auto: true,
        taux_cimr_pct: Number(row.Taux_CIMR_Pct ?? row.Taux_CIMR ?? 0) || 0,
        taux_cimr_patronal_pct: Number(row.Taux_CIMR_Pct ?? row.Taux_CIMR ?? 0) || 0,
        mutuelle_salariale: Number(row.Mutuelle_Salariale_MAD ?? 0) || 0,
        mutuelle_patronale: Number(row.Mutuelle_Patronale_MAD ?? row.Mutuelle_Salariale_MAD ?? 0) || 0,
        taux_frais_pro_mode: "auto",
        interets_pret_logement: Number(row.Interets_Pret_Logement_MAD ?? 0) || 0,
        regime_remuneration: regime,
        salaire_base: Number(row.Salaire_Base_MAD ?? row.Salaire_Base ?? 0) || 0,
        jours_travailles:
          row.Jours_Travailles !== "" && row.Jours_Travailles !== undefined
            ? Number(row.Jours_Travailles)
            : 26,
        heures_travaillees:
          row.Heures_Travaillees !== "" && row.Heures_Travaillees !== undefined
            ? Number(row.Heures_Travaillees)
            : 191,
        heures_supp_25: Number(row.Heures_Supp_25 ?? 0) || 0,
        heures_supp_50: Number(row.Heures_Supp_50 ?? 0) || 0,
        heures_supp_100: Number(row.Heures_Supp_100 ?? 0) || 0,
        prime_imposable: Number(row.Prime_Imposable_MAD ?? row.Prime_Imposable ?? 0) || 0,
        indemnite_transport:
          Number(row.Indemnite_Transport_MAD ?? row.Indemnite_Transport ?? 0) || 0,
        zone_transport:
          String(row.Zone_Transport || "").toLowerCase().includes("hors") ? "hors_urbain" : "urbain",
        prime_panier: Number(row.Prime_Panier_MAD ?? row.Prime_Panier ?? 0) || 0,
        indemnite_deplacement: Number(row.Indemnite_Deplacement_MAD ?? 0) || 0,
        avantages_nature: Number(row.Avantages_Nature_MAD ?? 0) || 0,
        avances_acomptes: Number(row.Avances_Acomptes_MAD ?? row.Avances ?? 0) || 0,
        prets_oppositions: Number(row.Prets_Oppositions_MAD ?? row.Prets ?? 0) || 0,
        mode_paiement: (row.Mode_Paiement as PaymentMethod) || "Virement",
        banque: String(row.Banque || ribCheck.detectedBank || "").trim(),
        rib: ribStr,
        conges_solde_anterieur: Number(row.Solde_Conges_Anterieur ?? 0) || 0,
        conges_acquis_mois: 1.5,
        conges_pris_mois: Number(row.Conges_Pris_Mois ?? 0) || 0,
      };
    });
}

export function saveRamSessionToBrowser(session: RamPayrollSession): void {
  const serializedSession = JSON.stringify(session);
  localStorage.setItem(RAM_SESSION_KEY, serializedSession);
  sessionStorage.setItem(RAM_SESSION_KEY, serializedSession);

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
  const serializedSummary = JSON.stringify(summary);
  localStorage.setItem(RAM_SUMMARY_KEY, serializedSummary);
  sessionStorage.setItem(RAM_SUMMARY_KEY, serializedSummary);
}

export function loadRamSessionFromBrowser(): RamPayrollSession | null {
  try {
    const raw =
      localStorage.getItem(RAM_SESSION_KEY) ||
      sessionStorage.getItem(RAM_SESSION_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as RamPayrollSession;

    if (!localStorage.getItem(RAM_SESSION_KEY)) {
      localStorage.setItem(RAM_SESSION_KEY, raw);
    }
    if (!sessionStorage.getItem(RAM_SESSION_KEY)) {
      sessionStorage.setItem(RAM_SESSION_KEY, raw);
      const savedSummary = localStorage.getItem(RAM_SUMMARY_KEY);
      if (savedSummary) {
        sessionStorage.setItem(RAM_SUMMARY_KEY, savedSummary);
      }
    }

    return parsed;
  } catch {
    return null;
  }
}

export function purgeRamSessionFromBrowser(): void {
  localStorage.removeItem(RAM_SESSION_KEY);
  localStorage.removeItem(RAM_SUMMARY_KEY);
  sessionStorage.removeItem(RAM_SESSION_KEY);
  sessionStorage.removeItem(RAM_SUMMARY_KEY);
}
