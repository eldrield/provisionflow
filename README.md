# ProvisionFlow

**Arrivées et départs d'employés côté TI, sans courriels ni fichiers Excel.**

ProvisionFlow remplace les échanges de courriels et les tableurs par des flux de travail structurés :
les RH créent la demande, le gestionnaire précise les besoins, les techniciens exécutent une liste de
tâches claire, et l'inventaire du matériel se met à jour tout seul au fil des arrivées et des départs.

🔗 **Démo en ligne : [provisionflow.louis-brunon.ca](https://provisionflow.louis-brunon.ca)** — connexion en un clic avec 5 rôles, données fictives réinitialisées chaque nuit.

<!-- Captures : remplacer par docs/screenshots/*.png
![Tableau de bord du superviseur](docs/screenshots/dashboard.png)
![Traitement d'une demande par un technicien](docs/screenshots/request.png)
![Inventaire du matériel](docs/screenshots/inventory.png)
-->

---

## Le problème

Dans une PME, l'arrivée d'un employé mobilise trois équipes (RH, gestionnaire, TI) qui se coordonnent
par courriel. Résultat : des demandes incomplètes, des tâches oubliées, du matériel qu'on ne retrouve
plus au départ de l'employé, et aucune vue d'ensemble de ce qui reste à faire.

## Ce que fait l'application

| Rôle | Ce qu'il fait dans ProvisionFlow |
|---|---|
| **Ressources humaines** | Crée les demandes d'arrivée et de départ, à partir de formulaires adaptés au poste |
| **Gestionnaire** | Reçoit un questionnaire sécurisé par courriel pour préciser les besoins, suit les demandes de son équipe |
| **Technicien TI** | Traite les tâches générées automatiquement, assigne ou récupère le matériel, suit sa progression |
| **Superviseur TI** | Tableau de bord, répartition du travail, demandes en retard ou bloquées |
| **Administrateur** | Utilisateurs et permissions, départements, catalogue, constructeur de formulaires, conformité |

**Fonctionnalités notables**

- **Listes de tâches générées automatiquement** selon le type de demande et le département.
- **Constructeur de formulaires** : blocs de questions, sections de tâches liées au catalogue, blocs d'équipement, **conditions d'affichage** (ex. : la section VPN n'apparaît que pour le télétravail).
- **Inventaire intégré** : chaque ordinateur, téléphone et licence est rattaché à un employé et à un site. Un départ est **bloqué** tant que le matériel n'est pas récupéré.
- **Annuaire des employés** avec leur matériel assigné.
- **Rappels quotidiens** par courriel (tâche planifiée) pour les questionnaires non remplis.
- **Journal d'audit** de toutes les actions sensibles et **anonymisation des données personnelles** (pensé pour la Loi 25).

## Stack technique

| Domaine | Choix |
|---|---|
| Front-end | **Next.js 15** (App Router), **React 19**, **TypeScript**, Tailwind CSS 4, shadcn/ui |
| API | **tRPC 11** : appels typés de bout en bout, validation avec **Zod** |
| Données | **PostgreSQL** + **Prisma** |
| Authentification | **Auth.js (NextAuth v5)**, mots de passe hachés avec bcrypt, sessions JWT |
| Courriels | React Email + Resend ou SMTP |
| Tests | **Vitest** + Testing Library — **600+ tests** (routeurs, composants, logique métier) |
| Déploiement | Vercel (application + tâches planifiées) + Neon (PostgreSQL) |

## Choix d'architecture

- **Contrôle d'accès par rôle au niveau de l'API.** Chaque procédure tRPC est enveloppée dans un middleware de rôle (`hrProcedure`, `technicianProcedure`…), avec des permissions ajustables par utilisateur. L'interface masque ce qu'un rôle ne peut pas faire, mais c'est l'API qui fait foi.
- **Une instance par client.** Chaque entreprise cliente a son propre déploiement et sa propre base de données plutôt qu'un schéma partagé : pas de fuite possible entre clients, et l'installation sur les serveurs du client reste possible. Un identifiant de locataire (`tenantId`) est déjà présent sur les comptes et les données de configuration, en préparation d'une version mutualisée.
- **Mises à jour optimistes.** Cocher une tâche met l'interface à jour immédiatement ; l'état est corrigé si le serveur refuse.
- **Événements → notifications.** Les actions métier passent par un répartiteur central qui décide des courriels à envoyer, ce qui garde les routeurs simples et testables.
- **Questionnaires par lien signé.** Le gestionnaire n'a pas besoin de compte : il reçoit un lien à usage unique, signé et expirant.

## Une méthode de développement assistée par IA

Ce projet est aussi une expérience : le construire de bout en bout avec un agent de développement IA
(Windsurf), en suivant une méthode structurée plutôt qu'en « improvisant des prompts ».

1. **Cadrage** : fiche produit, puis cahier des charges (PRD) validé — voir [`docs/planning-artifacts`](docs/planning-artifacts).
2. **Conception** : architecture et spécification UX rédigées et relues avant d'écrire du code.
3. **Découpage** : 11 épopées et ~45 récits utilisateurs avec critères d'acceptation testables — voir [`docs/implementation-artifacts`](docs/implementation-artifacts).
4. **Implémentation récit par récit**, chacun avec ses tests, revue et vérification TypeScript.

Mon rôle : définir le produit, arbitrer les choix techniques, relire et tester le code produit, et corriger
ce que l'IA faisait mal. Chaque récit est documenté (contexte, critères d'acceptation, notes d'implémentation et
de revue) dans `docs/implementation-artifacts`.

## Lancer le projet en local

Prérequis : Node.js 20+, pnpm, PostgreSQL.

```bash
pnpm install
cp .env.example .env        # puis renseigner DATABASE_URL, AUTH_SECRET, etc.
pnpm db:migrate             # crée les tables
pnpm db:seed                # comptes de développement (admin / password, …)
pnpm dev                    # http://localhost:3000
```

Autres commandes utiles :

```bash
pnpm test        # tests unitaires et de composants
pnpm typecheck   # vérification TypeScript
pnpm lint
```

### Mode démo

Pour reproduire la démo publique sur une base **dédiée** (le script la vide) :

```bash
DEMO_MODE=true pnpm db:seed:demo
DEMO_MODE=true NEXT_PUBLIC_DEMO_MODE=true pnpm dev
```

En mode démo, la page de connexion propose les 5 rôles en un clic, aucun courriel n'est réellement
envoyé, les comptes de démonstration ne peuvent pas être modifiés, et la route `/api/cron/demo-reset`
(appelée chaque nuit par Vercel Cron) remet les données à zéro.

## Pistes d'amélioration

- Synchronisation avec Active Directory / Microsoft Entra pour créer et désactiver les comptes automatiquement.
- Procédures pas à pas attachées aux tâches pour guider les techniciens.
- Tests de bout en bout (Playwright) sur les parcours principaux.

---

Conçu et développé par **[Louis Brunon](https://www.louis-brunon.ca)** — développeur web à Québec.
