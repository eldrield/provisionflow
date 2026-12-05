import { PrismaClient } from "../generated/prisma/index.js";
import bcrypt from "bcryptjs";
import { env } from "~/env";

if (!env.DATABASE_URL) {
  throw new Error("DATABASE_URL not set");
}

const prisma = new PrismaClient({
  datasourceUrl: env.DATABASE_URL,
});

async function main() {
  const passwordHash = bcrypt.hashSync("password", 10);

  await prisma.userAccount.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      passwordHash,
      role: "ADMIN",
      tenantId: "dev-tenant",
      isBackupAdmin: false,
      isActive: true,
    },
  });

  await prisma.userAccount.upsert({
    where: { username: "supervisor" },
    update: {},
    create: {
      username: "supervisor",
      passwordHash,
      role: "SUPERVISOR",
      tenantId: "dev-tenant",
      isBackupAdmin: false,
      isActive: true,
    },
  });

  await prisma.userAccount.upsert({
    where: { username: "technician" },
    update: {},
    create: {
      username: "technician",
      passwordHash,
      role: "TECHNICIAN",
      tenantId: "dev-tenant",
      isBackupAdmin: false,
      isActive: true,
    },
  });

  await prisma.userAccount.upsert({
    where: { username: "hr" },
    update: {},
    create: {
      username: "hr",
      passwordHash,
      role: "HR",
      tenantId: "dev-tenant",
      isBackupAdmin: false,
      isActive: true,
    },
  });

  await prisma.userAccount.upsert({
    where: { username: "manager" },
    update: { department: "Informatique" },
    create: {
      username: "manager",
      passwordHash,
      role: "MANAGER",
      tenantId: "dev-tenant",
      isBackupAdmin: false,
      isActive: true,
      department: "Informatique",
    },
  });

  console.log("✅ Seed users created:");
  console.log("   admin / password (role: ADMIN, tenantId: dev-tenant)");
  console.log("   supervisor / password (role: SUPERVISOR, tenantId: dev-tenant)");
  console.log("   technician / password (role: TECHNICIAN, tenantId: dev-tenant)");
  console.log("   hr / password (role: HR, tenantId: dev-tenant)");
  console.log("   manager / password (role: MANAGER, tenantId: dev-tenant)");

  // Seed CatalogItem records
  const adminUser = await prisma.userAccount.findFirst({
    where: { username: "admin", tenantId: "dev-tenant" },
  });
  if (!adminUser) throw new Error("Admin user not found for seed");

  const catalogItems = [
    { name: "Windows 11 Pro", type: "LOGICIEL", category: "Poste standard" },
    { name: "Microsoft 365", type: "LOGICIEL", category: "Poste standard" },
    { name: "Navigateur Chrome", type: "LOGICIEL", category: "Poste standard" },
    { name: "Lecteur PDF", type: "LOGICIEL", category: "Poste standard" },
    { name: "Antivirus / EDR", type: "LOGICIEL", category: "Sécurité" },
    { name: "Client VPN", type: "LOGICIEL", category: "Sécurité" },
    { name: "Gestionnaire de mots de passe", type: "LOGICIEL", category: "Sécurité" },
    { name: "Agent de gestion à distance", type: "LOGICIEL", category: "Sécurité" },
    { name: "Logiciel comptable", type: "LOGICIEL", category: "Métiers" },
    { name: "Logiciel de paie", type: "LOGICIEL", category: "Métiers" },
    { name: "CRM", type: "LOGICIEL", category: "Métiers" },
    { name: "ERP / gestion des stocks", type: "LOGICIEL", category: "Métiers" },
    { name: "Applications au démarrage", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Imprimante par défaut", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Numérisation vers courriel", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Boîte vocale", type: "TACHE_SYSTEME", category: "Téléphonie" },
    { name: "Courriel sur cellulaire", type: "TACHE_SYSTEME", category: "Téléphonie" },
  ] as const;

  for (const item of catalogItems) {
    await prisma.catalogItem.upsert({
      where: {
        tenantId_name_type: {
          tenantId: "dev-tenant",
          name: item.name,
          type: item.type,
        },
      },
      update: {},
      create: {
        name: item.name,
        type: item.type,
        category: item.category,
        departments: [],
        isActive: true,
        tenantId: "dev-tenant",
        createdById: adminUser.id,
      },
    });
  }

  console.log("✅ Catalog items seeded successfully");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
