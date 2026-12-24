# 🚀 CreatorFlow AI

> **Slogan :** *Une idée. Une création. Tous tes réseaux.*  
> **Version :** 1.0.0 (Architecture de production)

CreatorFlow AI est une plateforme SaaS complète de création, d'adaptation et de publication de contenus numériques assistée par intelligence artificielle (Shorts, Reels, TikTok, LinkedIn, X).

---

## 🏛️ Architecture Technique

Le projet est conçu sous forme de **monorepo modulaire et scalable** :

```
CreatorFlow AI/
├── apps/
│   ├── frontend/         # Application React + Vite + TypeScript + Tailwind CSS (15 vues métier)
│   └── backend/          # API REST Node.js + Express + TypeScript (services crédits, IA, publishing)
├── packages/
│   └── shared/           # Modèles de données, contrats DTOs, rôles RBAC et règles de crédits
├── supabase/
│   ├── migrations/       # Schéma relationnel PostgreSQL (18 tables) avec Row Level Security (RLS)
│   └── seed.sql          # Données de démonstration et configuration initiale
├── package.json          # Configuration Monorepo (workspaces)
└── README.md
```

---

## 💻 Les 15 Modules Fonctionnels Intégrés

1. **Page d'accueil (Landing Page)** : Présentation publique, offres, FAQ et démonstration interactive.
2. **Onboarding** : Configuration guidée (rôles, espaces de travail, langue, directives de marque).
3. **Tableau de bord (Dashboard)** : Synthèse des crédits, tâches actives, flux et métriques clés.
4. **AI Content Generator** : Saisie d'un brief, décomposition en scènes et adaptation multi-réseaux.
5. **AI Video Studio** : Storyboard FFmpeg, sous-titres animés, transitions et synchronisation audio.
6. **Image & Voice Studio** : Génération de miniatures HD et synthèse vocale réaliste (TTS).
7. **Social Accounts (OAuth)** : Gestion des jetons chiffrés pour YouTube, TikTok, Meta (Instagram), LinkedIn et X.
8. **Publisher Automatique** : Contrôles pré-publication, limitation de caractères et diffusion programmée.
9. **Calendrier Éditorial** : Vues mensuelle, hebdomadaire et quotidienne des publications.
10. **Bibliothèque Médias (Cloudflare R2)** : Gestion des assets (vidéos, audio, images) avec URL signées.
11. **Statistiques & Analytics** : Données consolidées (vues, likes, partages, engagement).
12. **Brand Studio** : Charte graphique, palettes de couleurs, typographies et filtres anti-dérapage.
13. **Équipe & Espaces Clients** : Gestion multi-espaces pour agences et contrôle d'accès RBAC.
14. **Facturation & Crédits** : Journal comptable non destructif, formules d'abonnements et recharges.
15. **Console d'Administration** : Surveillance des services, files Redis/BullMQ et journaux d'audit de sécurité.

---

## 🛠️ Démarrage Rapide en Local

### 1. Installation des dépendances
À la racine du projet :
```bash
npm install
```

### 2. Lancer le frontend (Interface Utilisateur)
```bash
cd apps/frontend
npm run dev
```
L'application démarre sur : [http://localhost:5173/](http://localhost:5173/)

### 3. Lancer le backend (API REST)
```bash
cd apps/backend
npm run dev
```
L'API démarre sur : [http://localhost:4000/api/health](http://localhost:4000/api/health)

---

## 🔒 Sécurité et Bonnes Pratiques
* **Row Level Security (RLS)** activée sur toutes les tables Supabase.
* **Jetons OAuth isolés** et chiffrés (aucun secret ni clé privée exposé côté frontend).
* **Gestion des crédits avec clé d'idempotence** : évite les doubles facturations et garantit des remboursements automatiques en cas d'erreur pipeline.
