# MFA3 - Authentification Multi-Facteurs

Projet de démonstration d'une authentification multi-facteurs (MFA) en 3 étapes, réalisé par **LEO Andrea**.

L'application simule un flux complet de connexion sécurisée :
1. **Email + mot de passe** - authentification classique
2. **Code email** - vérification par code à 6 chiffres envoyé par email
3. **Code SMS** - vérification par code à 6 chiffres envoyé par SMS

> **Note :** Les codes MFA ne sont pas réellement envoyés par email/SMS. Ils sont affichés dans la console du serveur et enregistrés dans les logs de la base de données, à des fins de démonstration.

---

## Stack technique

| Composant   | Technologie                        |
|-------------|------------------------------------|
| Backend     | Node.js, Express 5                 |
| Base de données | SQLite (via better-sqlite3)    |
| Hachage     | bcrypt                             |
| Sessions    | express-session (cookie, 30 min)   |
| Frontend    | HTML, CSS, JavaScript (vanilla)    |
| UI          | Bootstrap 5 (thème dark, glassmorphism) |

---

## Structure du projet

```
.
├── server.js              # Serveur Express (API + logique MFA)
├── app.db                 # Base de données SQLite (générée automatiquement)
├── package.json
├── public/
│   ├── index.html         # Interface utilisateur (SPA)
│   └── assets/
│       ├── script.js      # Logique côté client (appels API, navigation)
│       └── style.css      # Styles (glassmorphism, thème sombre)
└── README.md
```

---

## Prérequis

- **Node.js** v18 ou supérieur
- **npm** (inclus avec Node.js)

> Sur Windows, des outils de build natifs peuvent être nécessaires pour compiler `better-sqlite3` et `bcrypt`. Si l'installation échoue, installer les **Build Tools** via :
> ```bash
> npm install -g windows-build-tools
> ```

---

## Installation

```bash
# Cloner ou copier le projet, puis :
cd mfa3-projet

# Installer les dépendances
npm install
```

---

## Lancement

```bash
node server.js
```

Le serveur démarre sur **http://localhost:3000**.

Au premier lancement, un **utilisateur de test** est automatiquement créé :

| Champ         | Valeur                 |
|---------------|------------------------|
| Email         | `aleo759291@gmail.com` |
| Mot de passe  | `!@t3stMDP@!`          |
| Téléphone     | `+33703242519`         |

---

## Utilisation

1. Ouvrir **http://localhost:3000** dans un navigateur
2. Saisir l'email et le mot de passe de l'utilisateur de test
3. Récupérer le **code email** dans la console du serveur (ligne `[MFA EMAIL] Code pour ...`)
4. Saisir le code email dans l'interface
5. Récupérer le **code SMS** dans la console du serveur (ligne `[MFA SMS] Code pour ...`)
6. Saisir le code SMS dans l'interface
7. L'accès est accordé : un tableau de bord affiche l'email connecté et permet de consulter le **journal d'activité** (logs)

---

## API

Toutes les routes sont préfixées par `/api`.

| Méthode | Route                   | Description                                    | Auth requise |
|---------|-------------------------|------------------------------------------------|:------------:|
| POST    | `/api/login`            | Etape 1 : vérification email + mot de passe    | Non          |
| POST    | `/api/verify-email-code`| Etape 2 : vérification du code email           | Session MFA  |
| POST    | `/api/verify-sms-code`  | Etape 3 : vérification du code SMS             | Session MFA  |
| GET     | `/api/status`           | Vérifie si l'utilisateur est authentifié        | Non          |
| POST    | `/api/logout`           | Déconnexion (destruction de la session)         | Non          |
| GET     | `/api/logs`             | Récupère les 200 derniers logs d'activité       | Oui          |

---

## Base de données

La base SQLite (`app.db`) est créée automatiquement au démarrage et contient 3 tables :

- **users** : `id`, `email`, `password_hash`, `phone`
- **mfa_codes** : `id`, `user_id`, `type` (email/sms), `code`, `created_at`, `used`
- **logs** : `id`, `timestamp`, `action`, `email`, `ip`, `details`

### Actions enregistrées dans les logs

| Action             | Description                              |
|--------------------|------------------------------------------|
| `LOGIN_ATTEMPT`    | Tentative de connexion                   |
| `LOGIN_FAIL`       | Echec de connexion (identifiants invalides) |
| `MFA_EMAIL_SENT`   | Code email généré et "envoyé"            |
| `MFA_EMAIL_VERIFY` | Tentative de vérification du code email  |
| `MFA_EMAIL_FAIL`   | Code email incorrect                     |
| `MFA_SMS_SENT`     | Code SMS généré et "envoyé"              |
| `MFA_SMS_VERIFY`   | Tentative de vérification du code SMS    |
| `MFA_SMS_FAIL`     | Code SMS incorrect                       |
| `LOGIN_SUCCESS`    | Connexion MFA3 réussie                   |
| `LOGOUT`           | Déconnexion                              |

---

## Auteur

**LEO Andrea** - Projet MFA3
