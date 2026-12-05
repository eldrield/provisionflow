/**
 * Mode démo — utilisé pour la démo publique du portfolio.
 *
 * Activé avec DEMO_MODE="true" (serveur) et NEXT_PUBLIC_DEMO_MODE="true" (client).
 * En mode démo :
 *   - la page de connexion propose une connexion en un clic par rôle ;
 *   - aucun courriel n'est réellement envoyé ;
 *   - les comptes de démonstration ne peuvent pas être modifiés ni désactivés ;
 *   - la base peut être réinitialisée chaque nuit (route /api/cron/demo-reset).
 *
 * Ce fichier ne contient que des constantes publiques : il peut être importé côté client.
 */

export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS = [
  {
    username: "julie.gagnon",
    role: "HR",
    label: "Ressources humaines",
    description: "Crée les demandes d'arrivée et de départ",
  },
  {
    username: "marc.tremblay",
    role: "TECHNICIAN",
    label: "Technicien TI",
    description: "Traite les tâches et assigne le matériel",
  },
  {
    username: "nadia.belanger",
    role: "MANAGER",
    label: "Gestionnaire",
    description: "Suit les demandes de son équipe",
  },
  {
    username: "sophie.roy",
    role: "SUPERVISOR",
    label: "Superviseure TI",
    description: "Tableau de bord et répartition du travail",
  },
  {
    username: "alex.cote",
    role: "ADMIN",
    label: "Administrateur",
    description: "Utilisateurs, formulaires, conformité",
  },
] as const;

export const DEMO_USERNAMES: ReadonlySet<string> = new Set([
  ...DEMO_ACCOUNTS.map((a) => a.username),
  "kevin.lavoie",
]);

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}

export function isDemoModeClient(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}
