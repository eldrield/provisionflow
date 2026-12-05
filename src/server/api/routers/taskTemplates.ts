import { RequestType } from "~/server/db";

export const ONBOARDING_TASKS = [
  {
    order: 1,
    title: "Création du compte utilisateur",
    description:
      "Créer le compte utilisateur dans le système (AD, email, intranet).",
  },
  {
    order: 2,
    title: "Installation des logiciels",
    description:
      "Installer et configurer les logiciels requis sur le poste de travail.",
  },
  {
    order: 3,
    title: "Configuration du matériel",
    description:
      "Préparer et configurer le matériel (PC, écran, périphériques réseau).",
  },
  {
    order: 4,
    title: "Périphériques",
    description:
      "Connecter et tester les périphériques (souris, clavier, casque, etc.).",
  },
  {
    order: 5,
    title: "Configuration du badge",
    description: "Configurer l'accès badge pour les zones autorisées.",
  },
] as const;

export const DEPARTURE_TASKS = [
  {
    order: 1,
    title: "Désactivation du compte",
    description:
      "Désactiver le compte utilisateur (AD, email, intranet, VPN).",
  },
  {
    order: 2,
    title: "Révocation des logiciels",
    description:
      "Révoquer les licences logicielles et retirer l'accès aux applications.",
  },
  {
    order: 3,
    title: "Retour matériel",
    description: "Récupérer et inventorier le matériel assigné à l'employé.",
  },
  {
    order: 4,
    title: "Désactivation badge",
    description: "Désactiver l'accès badge pour toutes les zones.",
  },
] as const;

export const TASK_TEMPLATES: Record<
  RequestType,
  typeof ONBOARDING_TASKS | typeof DEPARTURE_TASKS
> = {
  [RequestType.ONBOARDING]: ONBOARDING_TASKS,
  [RequestType.DEPARTURE]: DEPARTURE_TASKS,
};
