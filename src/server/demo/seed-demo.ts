/**
 * Jeu de données de démonstration — entreprise fictive « Groupe Boréal ».
 *
 * ⚠️ resetDemoData() VIDE ENTIÈREMENT la base avant de la remplir.
 * Ne l'appeler que sur une base dédiée à la démo (DEMO_MODE="true").
 * Toutes les personnes, adresses et numéros ci-dessous sont fictifs.
 */
import bcrypt from "bcryptjs";
import type { PrismaClient } from "../../../generated/prisma";
import { ONBOARDING_TASKS, DEPARTURE_TASKS } from "~/server/api/routers/taskTemplates";
import { DEMO_PASSWORD } from "~/lib/demo";

export const DEMO_TENANT = "demo-tenant";

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);

const SITES = {
  qc: "Québec — Siège social",
  lev: "Lévis",
  tr: "Trois-Rivières",
  sh: "Sherbrooke",
} as const;

async function wipe(prisma: PrismaClient) {
  // Ordre important : des enfants vers les parents (clés étrangères)
  await prisma.requestActivityLog.deleteMany();
  await prisma.formResponse.deleteMany();
  await prisma.reminderLog.deleteMany();
  await prisma.questionnaireToken.deleteMany();
  await prisma.taskItem.deleteMany();
  await prisma.request.deleteMany();
  await prisma.employeeAsset.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.assetHistory.deleteMany();
  await prisma.softwareLicense.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.unresolvedAsset.deleteMany();
  await prisma.formTemplateOrder.deleteMany();
  await prisma.form.deleteMany();
  await prisma.formBlock.updateMany({ data: { conditionBlockId: null, subTemplateId: null } });
  await prisma.formBlock.deleteMany();
  await prisma.formTemplate.deleteMany();
  await prisma.catalogItem.deleteMany();
  await prisma.taskTemplate.deleteMany();
  await prisma.department.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.userPermission.deleteMany();
  await prisma.settings.deleteMany();
  await prisma.softwareCatalog.deleteMany();
  await prisma.equipmentType.deleteMany();
  await prisma.userAccount.deleteMany();
}

export async function resetDemoData(prisma: PrismaClient) {
  await wipe(prisma);

  // ---------- Comptes ----------
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const mkUser = (username: string, role: "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER", email: string, department?: string) =>
    prisma.userAccount.create({
      data: { username, role, email, department, passwordHash, tenantId: DEMO_TENANT, lastLoginAt: daysAgo(1) },
    });

  const admin = await mkUser("alex.cote", "ADMIN", "alex.cote@groupe-boreal.example");
  const supervisor = await mkUser("sophie.roy", "SUPERVISOR", "sophie.roy@groupe-boreal.example", "Informatique");
  const tech = await mkUser("marc.tremblay", "TECHNICIAN", "marc.tremblay@groupe-boreal.example", "Informatique");
  const tech2 = await mkUser("kevin.lavoie", "TECHNICIAN", "kevin.lavoie@groupe-boreal.example", "Informatique");
  const hr = await mkUser("julie.gagnon", "HR", "julie.gagnon@groupe-boreal.example", "Ressources humaines");
  const manager = await mkUser("nadia.belanger", "MANAGER", "nadia.belanger@groupe-boreal.example", "Ventes");

  await prisma.settings.create({ data: { sessionTimeoutMinutes: 60, reminderFrequencyDays: 1 } });

  // ---------- Départements ----------
  const deptData = [
    { name: "Ventes", managerId: manager.id, address: "1200, boul. Laurier, Québec", phone: "418 555-0110", email: "ventes@groupe-boreal.example" },
    { name: "Comptabilité", address: "1200, boul. Laurier, Québec", phone: "418 555-0120", email: "compta@groupe-boreal.example" },
    { name: "Ressources humaines", address: "1200, boul. Laurier, Québec", phone: "418 555-0130", email: "rh@groupe-boreal.example" },
    { name: "Opérations", address: "45, rue du Parc, Lévis", phone: "418 555-0140", email: "operations@groupe-boreal.example" },
    { name: "Informatique", managerId: supervisor.id, address: "1200, boul. Laurier, Québec", phone: "418 555-0150", email: "ti@groupe-boreal.example" },
  ];
  const depts: Record<string, { id: string; name: string }> = {};
  for (const d of deptData) {
    depts[d.name] = await prisma.department.create({ data: { ...d, tenantId: DEMO_TENANT } });
  }

  // Tâches propres au département Ventes (montre les modèles par département)
  const ventesTasks = [
    ...ONBOARDING_TASKS.map((t) => ({ ...t })),
    { order: 6, title: "Accès au CRM", description: "Créer le compte CRM et l'ajouter à l'équipe de vente régionale." },
    { order: 7, title: "Téléphone cellulaire", description: "Préparer le cellulaire, configurer le courriel et l'authentification à deux facteurs." },
  ];
  for (const t of ventesTasks) {
    await prisma.taskTemplate.create({
      data: { ...t, tenantId: DEMO_TENANT, departmentId: depts.Ventes!.id, requestType: "ONBOARDING" },
    });
  }

  // ---------- Catalogue (logiciels, équipements, tâches système) ----------
  const catalog = [
    { name: "Windows 11 Pro", type: "LOGICIEL", category: "Poste standard" },
    { name: "Microsoft 365", type: "LOGICIEL", category: "Poste standard" },
    { name: "Navigateur Chrome", type: "LOGICIEL", category: "Poste standard" },
    { name: "Lecteur PDF", type: "LOGICIEL", category: "Poste standard" },
    { name: "Antivirus / EDR", type: "LOGICIEL", category: "Sécurité" },
    { name: "Client VPN", type: "LOGICIEL", category: "Sécurité" },
    { name: "Gestionnaire de mots de passe", type: "LOGICIEL", category: "Sécurité" },
    { name: "Agent de gestion à distance", type: "LOGICIEL", category: "Sécurité" },
    { name: "Logiciel comptable", type: "LOGICIEL", category: "Comptabilité", departments: ["Comptabilité"] },
    { name: "Logiciel de paie", type: "LOGICIEL", category: "Ressources humaines", departments: ["Ressources humaines"] },
    { name: "CRM", type: "LOGICIEL", category: "Ventes", departments: ["Ventes"] },
    { name: "ERP / gestion des stocks", type: "LOGICIEL", category: "Opérations", departments: ["Opérations"] },
    { name: "Ordinateur portable", type: "EQUIPEMENT", category: "Matériel" },
    { name: "Écran 24 po", type: "EQUIPEMENT", category: "Matériel" },
    { name: "Station d'accueil", type: "EQUIPEMENT", category: "Matériel" },
    { name: "Casque d'écoute", type: "EQUIPEMENT", category: "Matériel" },
    { name: "Téléphone cellulaire", type: "EQUIPEMENT", category: "Matériel" },
    { name: "Applications au démarrage", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Imprimante par défaut", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Numérisation vers courriel", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Boîte vocale", type: "TACHE_SYSTEME", category: "Téléphonie" },
    { name: "Courriel sur cellulaire", type: "TACHE_SYSTEME", category: "Téléphonie" },
  ] as const;
  const catalogItems: Record<string, { id: string }> = {};
  for (const c of catalog) {
    catalogItems[c.name] = await prisma.catalogItem.create({
      data: {
        name: c.name,
        type: c.type,
        category: c.category,
        departments: "departments" in c ? [...c.departments] : [],
        tenantId: DEMO_TENANT,
        createdById: admin.id,
      },
    });
  }

  for (const name of ["Ordinateur portable", "Téléphone", "Tablette", "Écran"]) {
    await prisma.equipmentType.create({ data: { name, tenantId: DEMO_TENANT } });
  }
  for (const s of [
    { name: "Microsoft 365", category: "Bureautique", licenseType: "Abonnement" },
    { name: "Lecteur PDF Pro", category: "Bureautique", licenseType: "Abonnement" },
    { name: "CRM", category: "Ventes", licenseType: "Par utilisateur" },
    { name: "Logiciel comptable", category: "Finance", licenseType: "Perpétuelle" },
  ]) {
    await prisma.softwareCatalog.create({ data: { ...s, tenantId: DEMO_TENANT } });
  }

  // ---------- Formulaire dynamique (form builder) ----------
  const template = await prisma.formTemplate.create({
    data: { name: "Arrivée — poste de bureau", description: "Questions de base et préparation du poste", tenantId: DEMO_TENANT, createdById: admin.id },
  });
  const qPoste = await prisma.formBlock.create({
    data: {
      templateId: template.id, order: 1, type: "QUESTION", label: "Type de poste", isRequired: true,
      question: { create: { answerType: "RADIO", options: ["Bureau", "Télétravail", "Hybride"] } },
    },
  });
  await prisma.formBlock.create({
    data: {
      templateId: template.id, order: 2, type: "QUESTION", label: "Logiciels métier requis",
      question: { create: { answerType: "MULTISELECT", options: ["Logiciel comptable", "Logiciel de paie", "CRM", "ERP / gestion des stocks"] } },
    },
  });
  await prisma.formBlock.create({
    data: {
      templateId: template.id, order: 3, type: "TASK_SECTION", label: "Installation du poste standard",
      taskSection: {
        create: {
          catalogItems: {
            connect: ["Windows 11 Pro", "Microsoft 365", "Navigateur Chrome", "Antivirus / EDR", "Gestionnaire de mots de passe"].map((n) => ({ id: catalogItems[n]!.id })),
          },
        },
      },
    },
  });
  await prisma.formBlock.create({
    data: {
      templateId: template.id, order: 4, type: "TASK_SECTION", label: "Accès à distance",
      conditionBlockId: qPoste.id, conditionValue: "Télétravail",
      taskSection: { create: { catalogItems: { connect: [{ id: catalogItems["Client VPN"]!.id }] } } },
    },
  });
  await prisma.formBlock.create({
    data: {
      templateId: template.id, order: 5, type: "EQUIPMENT", label: "Ordinateur assigné",
      equipmentBlock: { create: { requiresSerialNumber: true, defaultType: "Ordinateur portable" } },
    },
  });
  await prisma.form.create({
    data: {
      name: "Arrivée d'un employé de bureau", description: "Formulaire standard pour les nouveaux employés administratifs",
      isActive: true, tenantId: DEMO_TENANT, createdById: admin.id,
      templateOrders: { create: [{ templateId: template.id, order: 1 }] },
    },
  });

  // ---------- Employés ----------
  const employeesData = [
    { firstName: "Camille", lastName: "Fortin", title: "Représentante des ventes", dept: "Ventes", site: SITES.qc },
    { firstName: "Olivier", lastName: "Pelletier", title: "Directeur régional", dept: "Ventes", site: SITES.tr },
    { firstName: "Léa", lastName: "Morin", title: "Représentante des ventes", dept: "Ventes", site: SITES.sh },
    { firstName: "Mathieu", lastName: "Bouchard", title: "Comptable", dept: "Comptabilité", site: SITES.qc },
    { firstName: "Isabelle", lastName: "Gauthier", title: "Technicienne comptable", dept: "Comptabilité", site: SITES.qc },
    { firstName: "François", lastName: "Lévesque", title: "Contrôleur financier", dept: "Comptabilité", site: SITES.qc },
    { firstName: "Émilie", lastName: "Côté", title: "Conseillère RH", dept: "Ressources humaines", site: SITES.qc },
    { firstName: "Samuel", lastName: "Girard", title: "Chef d'équipe entrepôt", dept: "Opérations", site: SITES.lev },
    { firstName: "Audrey", lastName: "Simard", title: "Coordonnatrice logistique", dept: "Opérations", site: SITES.lev },
    { firstName: "Gabriel", lastName: "Ouellet", title: "Répartiteur", dept: "Opérations", site: SITES.lev },
    { firstName: "Maxime", lastName: "Paquette", title: "Acheteur", dept: "Opérations", site: SITES.tr },
    { firstName: "Valérie", lastName: "Dubé", title: "Analyste TI", dept: "Informatique", site: SITES.qc },
    { firstName: "Antoine", lastName: "Leclerc", title: "Représentant des ventes", dept: "Ventes", site: SITES.lev },
    { firstName: "Chloé", lastName: "Bergeron", title: "Adjointe administrative", dept: "Ressources humaines", site: SITES.sh },
  ];
  const employees: Record<string, { id: string; site: string | null }> = {};
  for (const [i, e] of employeesData.entries()) {
    employees[`${e.firstName} ${e.lastName}`] = await prisma.employee.create({
      data: {
        firstName: e.firstName,
        lastName: e.lastName,
        title: e.title,
        site: e.site,
        email: `${e.firstName}.${e.lastName}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() + "@groupe-boreal.example",
        departmentId: depts[e.dept]!.id,
        startDate: daysAgo(90 + i * 47),
        tenantId: DEMO_TENANT,
      },
    });
  }

  // ---------- Inventaire ----------
  type AssetSeed = { tag: string; type: string; make: string; model: string; site: string; status: "AVAILABLE" | "ASSIGNED" | "IN_REPAIR" | "RETIRED"; owner?: string; kind?: "LAPTOP" | "PHONE" | "TABLET" | "OTHER"; notes?: string };
  const assetsData: AssetSeed[] = [
    { tag: "BOR-PC-0101", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad T14 Gen 4", site: SITES.qc, status: "ASSIGNED", owner: "Camille Fortin", kind: "LAPTOP" },
    { tag: "BOR-PC-0102", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad T14 Gen 4", site: SITES.qc, status: "ASSIGNED", owner: "Mathieu Bouchard", kind: "LAPTOP" },
    { tag: "BOR-PC-0103", type: "Ordinateur portable", make: "Dell", model: "Latitude 5440", site: SITES.qc, status: "ASSIGNED", owner: "Isabelle Gauthier", kind: "LAPTOP" },
    { tag: "BOR-PC-0104", type: "Ordinateur portable", make: "Dell", model: "Latitude 5440", site: SITES.qc, status: "ASSIGNED", owner: "François Lévesque", kind: "LAPTOP" },
    { tag: "BOR-PC-0105", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad T14 Gen 4", site: SITES.qc, status: "ASSIGNED", owner: "Émilie Côté", kind: "LAPTOP" },
    { tag: "BOR-PC-0106", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad E14", site: SITES.qc, status: "ASSIGNED", owner: "Valérie Dubé", kind: "LAPTOP" },
    { tag: "BOR-PC-0107", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad E14", site: SITES.qc, status: "AVAILABLE" },
    { tag: "BOR-PC-0108", type: "Ordinateur portable", make: "Dell", model: "Latitude 5440", site: SITES.qc, status: "AVAILABLE" },
    { tag: "BOR-PC-0109", type: "Ordinateur portable", make: "Dell", model: "Latitude 7440", site: SITES.qc, status: "IN_REPAIR", notes: "Écran fissuré — envoyé au fournisseur" },
    { tag: "BOR-PC-0201", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad T14 Gen 3", site: SITES.lev, status: "ASSIGNED", owner: "Samuel Girard", kind: "LAPTOP" },
    { tag: "BOR-PC-0202", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad T14 Gen 3", site: SITES.lev, status: "ASSIGNED", owner: "Audrey Simard", kind: "LAPTOP" },
    { tag: "BOR-PC-0203", type: "Ordinateur portable", make: "HP", model: "ProBook 450 G10", site: SITES.lev, status: "ASSIGNED", owner: "Gabriel Ouellet", kind: "LAPTOP" },
    { tag: "BOR-PC-0204", type: "Ordinateur portable", make: "HP", model: "ProBook 450 G10", site: SITES.lev, status: "ASSIGNED", owner: "Antoine Leclerc", kind: "LAPTOP" },
    { tag: "BOR-PC-0205", type: "Ordinateur portable", make: "HP", model: "ProBook 450 G10", site: SITES.lev, status: "AVAILABLE" },
    { tag: "BOR-PC-0301", type: "Ordinateur portable", make: "Dell", model: "Latitude 5440", site: SITES.tr, status: "ASSIGNED", owner: "Olivier Pelletier", kind: "LAPTOP" },
    { tag: "BOR-PC-0302", type: "Ordinateur portable", make: "Dell", model: "Latitude 5440", site: SITES.tr, status: "ASSIGNED", owner: "Maxime Paquette", kind: "LAPTOP" },
    { tag: "BOR-PC-0303", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad E14", site: SITES.tr, status: "AVAILABLE" },
    { tag: "BOR-PC-0401", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad T14 Gen 4", site: SITES.sh, status: "ASSIGNED", owner: "Léa Morin", kind: "LAPTOP" },
    { tag: "BOR-PC-0402", type: "Ordinateur portable", make: "Lenovo", model: "ThinkPad E14", site: SITES.sh, status: "ASSIGNED", owner: "Chloé Bergeron", kind: "LAPTOP" },
    { tag: "BOR-PC-0099", type: "Ordinateur portable", make: "HP", model: "EliteBook 840 G5", site: SITES.qc, status: "RETIRED", notes: "Fin de vie — recyclé" },
    { tag: "BOR-TEL-0011", type: "Téléphone", make: "Apple", model: "iPhone 15", site: SITES.qc, status: "ASSIGNED", owner: "Camille Fortin", kind: "PHONE" },
    { tag: "BOR-TEL-0012", type: "Téléphone", make: "Apple", model: "iPhone 15", site: SITES.tr, status: "ASSIGNED", owner: "Olivier Pelletier", kind: "PHONE" },
    { tag: "BOR-TEL-0013", type: "Téléphone", make: "Samsung", model: "Galaxy A55", site: SITES.sh, status: "ASSIGNED", owner: "Léa Morin", kind: "PHONE" },
    { tag: "BOR-TEL-0014", type: "Téléphone", make: "Samsung", model: "Galaxy A55", site: SITES.lev, status: "ASSIGNED", owner: "Antoine Leclerc", kind: "PHONE" },
    { tag: "BOR-TEL-0015", type: "Téléphone", make: "Samsung", model: "Galaxy A55", site: SITES.qc, status: "AVAILABLE" },
    { tag: "BOR-TAB-0001", type: "Tablette", make: "Apple", model: "iPad 10e génération", site: SITES.lev, status: "ASSIGNED", owner: "Samuel Girard", kind: "TABLET" },
    { tag: "BOR-ECR-0031", type: "Écran", make: "Dell", model: "P2423", site: SITES.qc, status: "AVAILABLE" },
    { tag: "BOR-ECR-0032", type: "Écran", make: "Dell", model: "P2423", site: SITES.qc, status: "AVAILABLE" },
  ];
  const assets: Record<string, { id: string }> = {};
  for (const [i, a] of assetsData.entries()) {
    const asset = await prisma.asset.create({
      data: {
        tag: a.tag, type: a.type, make: a.make, model: a.model, site: a.site, status: a.status, notes: a.notes,
        serialNumber: `SN${(482019 + i * 7919).toString(36).toUpperCase()}`,
        createdAt: daysAgo(400 - i * 9),
      },
    });
    assets[a.tag] = asset;
    await prisma.assetHistory.create({ data: { assetId: asset.id, action: "CREATED", performedById: tech.id, createdAt: daysAgo(400 - i * 9) } });
    if (a.owner && a.kind) {
      await prisma.employeeAsset.create({ data: { employeeId: employees[a.owner]!.id, assetId: asset.id, assetType: a.kind, assignedAt: daysAgo(200 - i * 5) } });
      await prisma.assetHistory.create({ data: { assetId: asset.id, action: "ASSIGNED", performedById: i % 2 ? tech.id : tech2.id, note: `Assigné à ${a.owner}`, createdAt: daysAgo(200 - i * 5) } });
    }
    if (a.status === "RETIRED") {
      await prisma.assetHistory.create({ data: { assetId: asset.id, action: "RETIRED", performedById: tech.id, note: a.notes, createdAt: daysAgo(30) } });
    }
  }

  // Licences (dont une qui expire bientôt)
  const licenses = [
    { name: "Microsoft 365 Business Premium", asset: "BOR-PC-0101", expiresAt: daysFromNow(210) },
    { name: "Microsoft 365 Business Premium", asset: "BOR-PC-0102", expiresAt: daysFromNow(210) },
    { name: "Microsoft 365 Business Premium", asset: "BOR-PC-0103", expiresAt: daysFromNow(210) },
    { name: "Logiciel comptable — poste", asset: "BOR-PC-0102", expiresAt: daysFromNow(18) },
    { name: "Logiciel comptable — poste", asset: "BOR-PC-0104", expiresAt: daysFromNow(18) },
    { name: "Lecteur PDF Pro", asset: "BOR-PC-0105", expiresAt: daysFromNow(95) },
    { name: "CRM — utilisateur", asset: "BOR-PC-0301", expiresAt: daysFromNow(150) },
    { name: "CRM — utilisateur", asset: null, expiresAt: daysFromNow(150) },
  ];
  for (const [i, l] of licenses.entries()) {
    await prisma.softwareLicense.create({
      data: {
        name: l.name,
        licenseKey: `DEMO-${(10000 + i * 1337).toString(16).toUpperCase()}-XXXX`,
        assignedAssetId: l.asset ? assets[l.asset]!.id : null,
        expiresAt: l.expiresAt,
      },
    });
  }

  await prisma.unresolvedAsset.create({ data: { tag: "BOR-PC-0077", reportedById: tech2.id, reportedAt: daysAgo(3) } });

  // ---------- Demandes ----------
  type ReqSeed = {
    type: "ONBOARDING" | "DEPARTURE";
    status: "PENDING" | "IN_PROGRESS" | "COMPLETE" | "OVERDUE" | "BLOCKED";
    priority: "URGENT" | "STANDARD" | "LOW";
    employeeName: string; dept: string; site: string;
    createdDaysAgo: number; dueInDays: number; doneTasks: number;
    technician?: { id: string } | null; notes?: string;
  };
  const requests: ReqSeed[] = [
    { type: "ONBOARDING", status: "PENDING", priority: "STANDARD", employeeName: "Thomas Caron", dept: "Ventes", site: SITES.qc, createdDaysAgo: 0, dueInDays: 12, doneTasks: 0, technician: null, notes: "Arrivée le lundi 8 h. Poste hybride, a besoin d'un cellulaire." },
    { type: "ONBOARDING", status: "IN_PROGRESS", priority: "URGENT", employeeName: "Marie-Ève Lapointe", dept: "Comptabilité", site: SITES.qc, createdDaysAgo: 4, dueInDays: 2, doneTasks: 3, technician: tech, notes: "Remplacement pendant la fin d'année financière." },
    { type: "ONBOARDING", status: "IN_PROGRESS", priority: "STANDARD", employeeName: "Jérémie Poulin", dept: "Opérations", site: SITES.lev, createdDaysAgo: 6, dueInDays: 5, doneTasks: 1, technician: tech2 },
    { type: "ONBOARDING", status: "OVERDUE", priority: "STANDARD", employeeName: "Sarah Nadeau", dept: "Ventes", site: SITES.sh, createdDaysAgo: 15, dueInDays: -3, doneTasks: 4, technician: tech, notes: "En attente du cellulaire chez le fournisseur." },
    { type: "ONBOARDING", status: "COMPLETE", priority: "STANDARD", employeeName: "Camille Fortin", dept: "Ventes", site: SITES.qc, createdDaysAgo: 40, dueInDays: -30, doneTasks: 7, technician: tech },
    { type: "ONBOARDING", status: "COMPLETE", priority: "LOW", employeeName: "Valérie Dubé", dept: "Informatique", site: SITES.qc, createdDaysAgo: 60, dueInDays: -52, doneTasks: 5, technician: tech2 },
    { type: "DEPARTURE", status: "BLOCKED", priority: "URGENT", employeeName: "Patrick Lemieux", dept: "Opérations", site: SITES.lev, createdDaysAgo: 5, dueInDays: 1, doneTasks: 2, technician: tech2, notes: "Le portable n'a pas été retourné : départ bloqué tant que le matériel n'est pas récupéré." },
    { type: "DEPARTURE", status: "IN_PROGRESS", priority: "STANDARD", employeeName: "Nathalie Boucher", dept: "Comptabilité", site: SITES.qc, createdDaysAgo: 2, dueInDays: 7, doneTasks: 1, technician: tech },
    { type: "DEPARTURE", status: "COMPLETE", priority: "STANDARD", employeeName: "Éric Gagné", dept: "Ventes", site: SITES.tr, createdDaysAgo: 6, dueInDays: -1, doneTasks: 4, technician: tech },
  ];

  for (const r of requests) {
    const createdAt = daysAgo(r.createdDaysAgo);
    const taskList =
      r.type === "ONBOARDING" && r.dept === "Ventes" ? ventesTasks : r.type === "ONBOARDING" ? ONBOARDING_TASKS : DEPARTURE_TASKS;
    const req = await prisma.request.create({
      data: {
        type: r.type, status: r.status, priority: r.priority,
        employeeName: r.employeeName, employeeDepartment: r.dept, employeeSite: r.site,
        departmentId: depts[r.dept]!.id,
        dueDate: daysFromNow(r.dueInDays),
        notes: r.notes,
        createdById: hr.id,
        assignedTechnicianId: r.technician?.id ?? null,
        createdAt,
        // Pour les demandes terminées, la date de clôture affichée = updatedAt
        updatedAt: r.status === "COMPLETE" ? new Date(Math.min(createdAt.getTime() + 4 * DAY, Date.now())) : createdAt,
        tasks: {
          create: taskList.map((t, idx) => {
            const done = idx < r.doneTasks;
            return {
              title: t.title, description: t.description, order: t.order,
              status: done ? "COMPLETE" : "PENDING",
              completedAt: done ? new Date(createdAt.getTime() + (idx + 1) * 0.4 * DAY) : null,
              completedById: done ? (r.technician?.id ?? tech.id) : null,
            };
          }),
        },
      },
    });

    const activity: { userId: string; userRole: string; action: string; metadata?: object; createdAt: Date }[] = [
      { userId: hr.id, userRole: "HR", action: "REQUEST_CREATED", createdAt },
    ];
    taskList.slice(0, r.doneTasks).forEach((t, idx) =>
      activity.push({
        userId: r.technician?.id ?? tech.id, userRole: "TECHNICIAN", action: "TASK_COMPLETED",
        metadata: { taskName: t.title }, createdAt: new Date(createdAt.getTime() + (idx + 1) * 0.4 * DAY),
      }),
    );
    if (r.status === "COMPLETE") {
      activity.push({ userId: r.technician?.id ?? tech.id, userRole: "TECHNICIAN", action: "REQUEST_CLOSED", createdAt: new Date(createdAt.getTime() + 4 * DAY) });
    }
    for (const a of activity) {
      await prisma.requestActivityLog.create({ data: { requestId: req.id, ...a } });
    }
    await prisma.auditLog.create({
      data: { tenantId: DEMO_TENANT, action: "REQUEST_CREATED", performedById: hr.id, targetType: "Request", targetId: req.id, createdAt },
    });
  }

  // Quelques entrées de journal d'audit supplémentaires
  const audit = [
    { action: "USER_CREATED", by: admin.id, type: "UserAccount", id: tech2.id, d: 120 },
    { action: "ROLE_CHANGED", by: admin.id, type: "UserAccount", id: supervisor.id, d: 90, meta: { newRole: "SUPERVISOR" } },
    { action: "ASSET_ASSIGNED", by: tech.id, type: "Asset", id: assets["BOR-PC-0101"]!.id, d: 35 },
    { action: "LICENSE_ASSIGNED", by: tech.id, type: "SoftwareLicense", id: "licence", d: 34 },
    { action: "ASSET_RETIRED", by: tech.id, type: "Asset", id: assets["BOR-PC-0099"]!.id, d: 30 },
    { action: "TEMPLATE_CREATED", by: admin.id, type: "FormTemplate", id: template.id, d: 20 },
    { action: "FORM_ACTIVATED", by: admin.id, type: "Form", id: template.id, d: 19 },
  ];
  for (const a of audit) {
    await prisma.auditLog.create({
      data: { tenantId: DEMO_TENANT, action: a.action, performedById: a.by, targetType: a.type, targetId: a.id, metadata: a.meta, createdAt: daysAgo(a.d) },
    });
  }

  return {
    users: 6,
    employees: employeesData.length,
    assets: assetsData.length,
    requests: requests.length,
  };
}
