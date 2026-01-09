# Manuel d'utilisation - Application

> Ce document explique l'utilisation fonctionnelle et technique de l'application (client + backend), comment démarrer en développement, gérer les plats, les commandes, et résoudre les erreurs courantes.

---

## Table des matières

- [Présentation](#présentation) ✅
- [Prérequis](#prérequis) ⚙️
- [Installation & démarrage](#installation--démarrage) ▶️
- [Configuration des variables d'environnement](#configuration-des-variables-d-environnement) 🔧
- [Authentification & rôles](#authentification--rôles) 🔐
- [Interface Administrateur](#interface-administrateur) 🧑‍🍳
  - [Gestion des plats](#gestion-des-plats) 🍽️
  - [Gestion des commandes](#gestion-des-commandes) 📦
  - [Gestion des utilisateurs & notifications](#gestion-des-utilisateurs--notifications) 👥
- [API clés / Endpoints](#api-clés--endpoints) 🔗
- [Upload d'images (comportement & debug)](#upload-dimages-comportement--debug) 📸
- [Validation & messages d'erreur courants](#validation--messages-derreur-courants) ⚠️
- [Tests manuels et requêtes cURL](#tests-manuels-et-requêtes-curl) 🧪
- [Production - Déploiement & recommandations](#production---déploiement--recommandations) 🚀
- [Fichiers importants / Où modifier le code](#fichiers-importants--où-modifier-le-code) 📁
- [Support / Contact](#support--contact) ✉️

---

## Présentation

Cette application permet de gérer un catalogue de plats et de prendre / traiter des commandes. Elle est composée d'un backend Node/Express (Prisma) et d'un client Next.js.

---

## Prérequis

- Node.js (>= 16 recommandé)
- npm ou yarn
- Une base de données compatible avec Prisma (SQLite / Postgres / MySQL selon config)
- (Optionnel en prod) Compte Cloudinary pour héberger les images

---

## Installation & démarrage

1. Installer les dépendances :

```bash
# Backend
cd backend
npm install

# Client
cd ../client
npm install
```

2. Lancer en développement :

```bash
# Backend
cd backend
npm run dev

# Client
cd client
npm run dev
```

> Le backend écoute par défaut sur http://localhost:3005 et le client sur http://localhost:3000 (vérifiez `NEXT_PUBLIC_API_URL` si modifié).

---

## Configuration des variables d'environnement

Fichier `.env` (surtout côté backend) — variables importantes :

- DATABASE_URL (Prisma)
- CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET (optionnel en dev)
- DEFAULT_DISH_IMAGE (optionnel)

Sans Cloudinary configuré, le backend stocke en fallback l'image encodée en data URL (base64) pour usage en dev.

---

## Authentification & rôles

- Inscription / connexion via l'API Auth.
- Rôles supportés : **USER**, **ADMIN**, **SUPER_ADMIN** (contrôles d'accès via `authorize` middleware).
- Les routes d'administration (création, modification, suppression de plats) nécessitent `ADMIN` ou `SUPER_ADMIN`.

---

## Interface Administrateur

Accessible via : `/admin` (front-end).

### Gestion des plats

- Créer un plat : fournir `name`, `description`, `price` et une image (fichier). Le formulaire envoie un `FormData` au serveur.
- Modifier un plat : le formulaire d'édition permet de changer l'image. Si un fichier est envoyé, le backend le traite.

Comportement important sur les images :

- Le client envoie le fichier dans le champ `image` (multipart/form-data). Si aucun fichier n'est choisi mais qu'une `imageUrl` est renseignée, le champ `imageUrl` sera envoyé.
- Si Cloudinary n'est pas configuré, le serveur convertit le buffer en `data:<mimetype>;base64,...` et stocke cette valeur temporairement dans `imageUrl` (utile en développement).

### Gestion des commandes

- Liste des commandes, possibilité de changer le statut (PENDING → CONFIRMED → PREPARING → READY → COMPLETED).
- Les changements de statut déclenchent des notifications et mises à jour côté serveur.

### Gestion des utilisateurs & notifications

- Voir la liste des utilisateurs et leurs rôles.
- Envoyer / consulter les notifications via l'interface admin.

---

## API clés / Endpoints

Quelques endpoints utiles :

- GET /api/dishes → liste paginée
- GET /api/dishes/:id → détail d'un plat
- POST /api/dishes → créer un plat (multipart/form-data)
- PUT /api/dishes/:id → mettre à jour (multipart/form-data possible)
- DELETE /api/dishes/:id → supprimer

Note : le service frontend `client/src/services/dish.service.js` prend en charge l'envoi des en-têtes `multipart/form-data` quand le payload est un `FormData`.

---

## Upload d'images (comportement & debug) 📸

- Assurez-vous que la requête est envoyée en `multipart/form-data`. Dans DevTools > Network, vérifiez que l'en-tête `Content-Type` contient `multipart/form-data; boundary=...`.
- Si le serveur ne reçoit pas `req.file` :
  - Vérifier que `upload.single('image')` est présent dans la route (côté backend).
  - Vérifier que le client a bien ajouté le fichier dans un `FormData` et n'a pas forcé `Content-Type: application/json`.
  - Le service `dish.service` gère maintenant automatiquement `Content-Type` pour les `FormData`.
- Fallback de stockage : si Cloudinary non configuré, le backend convertit le buffer en base64 et sauvegarde dans `dish.imageUrl`.

---

## Validation & messages d'erreur courants ⚠️

- **Nom** : min 3 caractères
- **Description** : min 10 caractères
- **Prix** : doit être positif

Message courant : `Erreur lors de la mise à jour`

- Vérifier la réponse de l'API : souvent la clé retournée est `error` ou `message` (l'UI affiche ces textes améliorés).
- Vérifier la validation Zod dans `backend/src/validations/dish.validation.js`.

---

## Tests manuels et requêtes cURL 🧪

- Tester la mise à jour d'un plat avec une image via cURL :

```bash
curl -X PUT "http://localhost:3005/api/dishes/<ID>" \
  -H "Accept: application/json" \
  -F "name=Nouveau nom" \
  -F "description=Description mise à jour..." \
  -F "price=1500" \
  -F "image=@/chemin/vers/photo.jpg"
```

- Si vous souhaitez mettre à jour sans image :

```bash
curl -X PUT "http://localhost:3005/api/dishes/<ID>" \
  -H "Accept: application/json" \
  -F "name=Nom mis à jour" \
  -F "description=..." \
  -F "price=1200"
```

- Pour vérifier la réponse côté client, ouvrez DevTools > Network, sélectionnez la requête PUT et inspectez `Request Payload` / `Form Data` et la réponse.

---

## Production - Déploiement & recommandations 🚀

- Configurez Cloudinary (variables d'environnement) en production pour stocker les images sur CDN.
- Configurez correctement la base de données (Postgres recommandé) et exécutez :

```bash
cd backend
npx prisma migrate deploy
```

- Mettez en place des variables d'environnement sécurisées pour les clés API.

---

## Fichiers importants / Où modifier le code 📁

- Backend :
  - `backend/src/controllers/dish.controller.js` → logique création / mise à jour / upload
  - `backend/src/validations/dish.validation.js` → règles Zod
  - `backend/src/routes/dish.routes.js`
- Client :
  - `client/src/app/(dashboard)/admin/dishes/[id]/edit/page.js` → formulaire d'édition
  - `client/src/services/dish.service.js` → envoi des requêtes (multipart config)

---

## Support / Contact ✉️

Si vous rencontrez des problèmes :

1. Exécutez les étapes de debug listées ci-dessus (Network headers, logs backend).
2. Envoyez une capture d'écran du Network tab et la réponse JSON retournée par l'API.

---

Merci — ce manuel est un point de départ : dites-moi si vous voulez que je le rende plus détaillé (exemples de tests automatisés, checklist de déploiement, captures d'écran, etc.). 💡
