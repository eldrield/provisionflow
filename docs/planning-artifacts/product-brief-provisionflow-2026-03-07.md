---
stepsCompleted: [1, 2, 3, 4, 5]
inputDocuments: []
date: 2026-03-07
author: Louis
---

# Product Brief: provisionflow

## Executive Summary

provisionflow is a structured workflow and IT asset management platform designed to eliminate the chaos of employee onboarding and offboarding. Today, IT teams manage these transitions through emails and manual checklists — a fragile, opaque system where information is lost, requests are incomplete, and nobody has a clear view of what's done or pending. provisionflow replaces this with structured, role-aware workflows and a real-time asset inventory, giving HR, department heads, and IT technicians a single source of truth for every arrival and departure.

Initially developed to solve an internal pain point (250 PCs, 4 techs, 44 sites), provisionflow is designed from day one to be sold to other SMBs and mid-size organizations facing the same structural problem.

---

## Core Vision

### Problem Statement

Managing employee arrivals and departures in mid-size organizations is fragmented and untracked. IT departments receive requests by email or verbally, fill in manual forms with no guarantee of completeness, and have no centralized view of progress or pending actions. Department heads are contacted repeatedly for missing information, and IT asset records are maintained separately (or not at all), leading to wasted hours tracking down license status and hardware history.

### Problem Impact

- IT technicians spend significant time chasing incomplete information from managers
- Requests are forgotten, delayed, or partially completed with no accountability trail
- Hardware and software asset records are unreliable, leading to duplicate purchases, ghost licenses, and compliance risk
- No role has a clear, real-time view of what needs to happen, by whom, and by when

### Why Existing Solutions Fall Short

No formal ITSM tool has been evaluated or adopted. Current process relies on email threads and ad-hoc forms — approachable but providing zero structure, traceability, or role-based clarity. Enterprise ITSM solutions (ServiceNow, FreshService) are too complex and expensive for the target market. provisionflow's differentiator is simplicity combined with structure: purpose-built for the onboarding/offboarding use case, not a general-purpose ticketing system.

### Proposed Solution

provisionflow is a web-based platform (SaaS and on-premise) that:

- Generates a structured, traceable workflow automatically for each employee arrival or departure
- Routes tasks by role: HR creates the request, department heads define needs within the platform, IT executes with full context
- Maintains a real-time IT asset inventory — every PC, license, and device tracked to a person and a status
- (Roadmap V1+) Attaches step-by-step procedures to individual task items to guide IT technicians through complex setups
- (Roadmap V2) Integrates with Active Directory to automate account provisioning and deprovisioning

### Key Differentiators

- **Purpose-built simplicity**: Not a generic ITSM tool — designed specifically for the onboarding/offboarding workflow
- **Role clarity**: Each stakeholder (HR, manager, IT) sees only their tasks with full context, eliminating back-and-forth
- **Integrated asset management**: Combines workflow tracking and IT inventory in one tool — no need to cross-reference separate systems
- **Accessible price point**: Built for SMBs and mid-market (50–500 employees), not enterprise
- **Validated pain**: Built first for an internal client (250 PCs, 4 techs) — real problem, real users from day one

---

## Target Users

### Primary Users

#### Persona 1 — Alex, Technicien IT

**Contexte :** Alex travaille dans une équipe de 4 techniciens supportant ~250 postes et 44 sites. Il reçoit les demandes d'arrivée/départ par email et gère l'ensemble du processus de A à Z.

**Workflow actuel :**

1. Reçoit un email de RH annonçant l'arrivée
2. Contacte le responsable du nouvel employé pour valider les besoins spécifiques
3. Remplit un Google Sheet (formulaire générique, souvent incomplet ou surchargé d'infos inutiles)
4. Crée le compte AD en copiant les accès d'un employé avec la même fonction
5. Installe et configure le PC (logiciels, imprimante, applis par défaut, profil)

**Frustrations :**

- Le responsable est souvent injoignable ou oublie de préciser des besoins
- Le Google Sheet montre tout le formulaire, pas seulement ce dont le tech a besoin
- Certaines installations nécessitent des procédures qu'il doit retrouver lui-même
- Aucun indicateur de complétion — difficile de savoir où on en est

**Vision du succès :**

- Une demande structurée avec uniquement les infos dont il a besoin, dans l'ordre logique d'exécution
- Des procédures intégrées directement dans les étapes concernées
- Un indicateur de progression clair par tâche et par demande
- Ne plus courir après les responsables pour des informations manquantes

**Moment "aha!" :** Ouvrir une demande et trouver toutes les infos déjà là, organisées dans l'ordre où il doit les traiter, avec les procédures attachées là où c'est nécessaire.

---

#### Persona 2 — Sophie, Responsable de département

**Contexte :** Sophie gère une équipe et est sollicitée lors des arrivées pour définir les besoins spécifiques de son nouvel employé.

**Situation actuelle :**

- Contactée par email ou à l'oral, souvent en dehors de son agenda
- Reçoit un formulaire générique qui ne correspond pas à son département
- Parfois oublie de préciser des besoins, parfois est injoignable au bon moment

**Idée clé :** Plutôt qu'un formulaire, lui poser les questions une par une en mode questionnaire guidé (Q&A séquentiel), pour la forcer à porter attention à chaque besoin.

**Besoins :**

- Remplir sa partie rapidement, sans se perdre dans un formulaire complet
- Pouvoir fixer une date butoir pour la livraison du poste
- Voir l'avancement de la demande sans devoir relancer IT

**Moment "aha!" :** Recevoir une notification ciblée ("3 questions sur les besoins de Marie"), y répondre en 2 minutes depuis son téléphone, et suivre l'avancement sans envoyer un seul email.

---

#### Persona 3 — Julie, RH

**Contexte :** Julie initie le processus d'arrivée/départ. Elle envoie actuellement un email groupé à IT, à la paie (numéro d'employé) et au responsable (confirmation des besoins), en utilisant une liste de contacts souvent non à jour.

**Frustrations :**

- La liste de destinataires est rarement à jour
- Les besoins génériques qu'elle envoie sont incomplets — les spécificités du poste ne sont pas capturées
- Elle ne suit pas l'avancement, sauf pour une information précise (heure d'accès à la puce d'entrée)

**Besoins :**

- Lancer une demande structurée en quelques clics, sans email manuel
- Être notifiée automatiquement sur les informations qu'elle attend (accès badge)
- Ne pas avoir à gérer les relances

**Moment "aha!" :** Créer une demande d'arrivée en 3 minutes, et recevoir automatiquement une notification quand l'accès badge est configuré — sans aucun email envoyé.

---

### Secondary Users

#### Persona 4 — Marie, Directrice / Décideur achat

**Contexte :** Pour la cible B2B (PME), la décision d'achat implique le/la Responsable Informatique et le/la Responsable Support Informatique, avec validation de la direction générale.

**Besoins :**

- Visibilité sur le ROI : temps économisé, erreurs évitées, conformité du parc
- Adoption facile pour des équipes non-techniques
- Outil simple à administrer sans intervention d'un intégrateur externe

---

### User Journey

#### Journey — Technicien IT (Alex) : Arrivée d'un nouvel employé

| Étape                    | Aujourd'hui (avant)                        | Avec provisionflow                                                       |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------------------------ |
| **Déclenchement**        | Email RH non structuré, infos manquantes   | Demande créée dans l'outil, tous les rôles notifiés automatiquement      |
| **Collecte des besoins** | Relance le responsable par email/téléphone | Responsable reçoit un questionnaire guidé et y répond dans l'outil       |
| **Exécution**            | Google Sheet générique, risque d'oubli     | Liste de tâches personnalisée, procédures intégrées, progression visible |
| **Livraison**            | Aucune notification, communication ad hoc  | Notification automatique à tous les acteurs à la complétion              |
| **Inventaire**           | Mise à jour manuelle dans un autre système | Parc mis à jour automatiquement à l'assignation du matériel              |

---

## Success Metrics

### User Success Metrics

#### Techniciens IT

- **Réduction du temps de préparation d'un poste** : De 2h-2h30 (+ 15-30 min d'installations) à une cible de 15-20 min de gain dès la V1 grâce à la structuration des demandes et au suivi ; gain amplifié en V2 avec l'automatisation AD et des installations récurrentes (VPN, MetaTracer, antivirus, RMM)
- **Zéro relance manuelle** : Toutes les informations nécessaires disponibles à l'ouverture d'une demande, sans contact externe pour compléter les besoins
- **Inventaire fiable en temps réel** : 100% des PC et licences tracés et synchronisés entre provisionflow et les outils tiers (RMM, antivirus, etc.)

#### Responsables de département

- Complétion du questionnaire de besoins en moins de 5 minutes, depuis n'importe quel appareil
- Visibilité en temps réel sur l'avancement sans aucune relance vers IT

#### RH

- Lancement d'une demande en moins de 3 minutes
- Notification automatique reçue sur les informations attendues (ex. accès badge) sans email manuel

---

### Business Objectives

#### Court terme — 0 à 6 mois (déploiement interne)

- Aucune licence "fantôme" payée pour un employé parti : chaque départ génère une demande ouverte jusqu'à suppression complète et confirmée dans tous les outils (RMM, antivirus, etc.)
- Inventaire du parc synchronisé et cohérent entre provisionflow et les outils tiers — fin des écarts entre systèmes
- Processus d'arrivée et de départ entièrement tracés, aucune demande gérée par email ou à l'oral

#### Moyen terme — 6 à 12 mois (validation et croissance)

- Preuve de valeur interne suffisante pour initier la prospection externe
- Identification des premiers prospects potentiels (PME avec profil similaire : équipe IT lean, multi-sites, parc 100-500 PC)

#### Long terme — 12 mois+ (commercialisation)

- Premiers clients externes signés
- Modèle de revenus opérationnel : achat de licence + support annuel + développement de fonctionnalités personnalisées

---

### Key Performance Indicators

| KPI                                               | Mesure                                                               | Cible                                        |
| ------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------- |
| Temps moyen de traitement d'une demande d'arrivée | Minutes de la création à la livraison                                | Réduction de 15-20 min vs. baseline actuelle |
| Taux de demandes sans relance manuelle            | % de demandes complétées sans contact externe pour info manquante    | > 80% à 3 mois                               |
| Cohérence de l'inventaire parc                    | % de PC présents dans provisionflow = présents dans RMM + antivirus | 100% en continu                              |
| Licences fantômes éliminées                       | Nombre de licences actives pour employés partis                      | 0                                            |
| Cadence des demandes traitées                     | Demandes/semaine complétées via provisionflow                        | ≥ 1/semaine (baseline actuelle)              |
| Prospects identifiés à 12 mois                    | Nombre de PME ciblées pour prospection                               | ≥ 5 prospects qualifiés                      |

---

## MVP Scope

### Core Features (V1)

#### 1. Gestion des demandes d'arrivée et de départ

- Création d'une demande structurée par les RH (arrivée ou départ)
- Formulaire de besoins par rôle/département rempli par le responsable
- Workflow de tâches généré automatiquement pour l'équipe IT selon le type de demande
- Chaque rôle voit uniquement les informations et tâches qui le concernent
- Indicateur de progression par tâche et par demande (complétion visible)
- Possibilité pour le responsable de fixer une date butoir
- Pour les départs : demande reste ouverte jusqu'à confirmation de suppression complète dans tous les outils

#### 2. Inventaire du parc informatique

- Fiche par PC : assigné à qui, état, historique
- Assignation et désassignation d'équipement liées aux demandes d'arrivée/départ
- Suivi des licences logicielles par employé et par poste
- Vue d'ensemble du parc en temps réel

#### 3. Notifications par email

- Notification automatique à chaque rôle lors des actions les concernant (nouvelle demande, tâche assignée, besoin de compléter le formulaire, demande complétée)
- Notification spécifique RH : confirmation de configuration de l'accès badge
- Notification responsable : rappel si formulaire non complété avant date butoir

#### 4. Tableau de bord IT

- Vue centralisée de toutes les demandes actives (arrivées + départs)
- Statut en temps réel par demande et par tâche
- Accès à l'inventaire du parc depuis le même espace

---

### Out of Scope for MVP

| Fonctionnalité                                                      | Version cible | Raison du report                                  |
| ------------------------------------------------------------------- | ------------- | ------------------------------------------------- |
| Intégration Active Directory (création/suppression auto de comptes) | V2            | Complexité d'intégration, valeur dès V1 sans elle |
| Automatisation des installations (VPN, antivirus, RMM, MetaTracer) | V2            | Dépend de l'intégration AD et des outils tiers    |
| Questionnaire guidé Q&A séquentiel pour responsables                | V1.5          | Formulaire structuré suffisant pour MVP           |
| Procédures attachées aux tâches IT                                  | V1.5          | Enhancement post-lancement, valeur dès V1 sans    |
| Application mobile                                                  | V3-V4         | Web suffisant pour les usages initiaux            |
| Gestion des tickets support IT                                      | V3+           | Extension naturelle après validation du core      |

---

### MVP Success Criteria

- 100% des demandes d'arrivée et de départ traitées via provisionflow (zéro email/oral)
- Aucune licence active pour un employé dont le départ est complété
- Inventaire du parc cohérent entre provisionflow et les outils tiers (RMM, antivirus)
- Adoption complète par l'équipe IT interne dans les 30 jours post-lancement
- Retour positif des 3 profils (RH, responsable, IT) sur la lisibilité et la facilité d'usage

---

### Future Vision

**V1.5 — Raffinement de l'expérience (post-lancement)**

- Questionnaire guidé Q&A séquentiel pour les responsables de département
- Procédures attachées directement aux tâches IT (guide étape par étape)

**V2 — Automatisation**

- Intégration Active Directory : création/suppression de comptes automatique
- Automatisation des installations récurrentes (VPN, antivirus, RMM, MetaTracer)
- Synchronisation bidirectionnelle avec les outils tiers (RMM, antivirus)

**V3-V4 — Plateforme IT complète**

- Gestion complète des tickets support IT
- Gestion étendue de l'inventaire IT (tous actifs, pas seulement PC)
- Application mobile pour responsables et IT
- Module multi-entreprise pour la commercialisation B2B
- Automatisation configurable par entreprise (pour ceux sans AD ou sans volonté d'automatiser)
