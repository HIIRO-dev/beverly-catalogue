# Beverly Hub — Catalogue communautaire

Ce dossier est un **dépôt GitHub clé en main** pour le catalogue en ligne de Beverly Hub : gratuit, sans serveur à louer pour la lecture, prévu pour quelques contributeurs de confiance (4-5 personnes).

- `catalog.json` : le catalogue que Beverly Hub lit (catégories, collections, outils, compteurs de téléchargements).
- `scripts/` : validation et relevé des compteurs de téléchargements.
- `.github/workflows/` : validation à chaque modification + relevé des compteurs toutes les 6 h.
- `LISEZMOI.md` : ce fichier.

Les outils eux-mêmes (`.exe`, `.msi`, `.zip`, jusqu'à ~2 Go) sont stockés dans les **Releases GitHub** du dépôt (étiquette `outils`), pas dans le dépôt Git. Les utilisateurs du hub les téléchargent directement depuis GitHub.

## Mise en route (5 minutes)

1. Crée un dépôt GitHub **public** (par exemple `beverly-catalogue`).
2. Copie **tout le contenu de ce dossier** à la racine du dépôt (branche `main`).
3. Dans Beverly Hub : **Paramètres → Catalogue → Dépôt GitHub du catalogue communautaire** → `ton-pseudo/beverly-catalogue` → Enregistrer → Actualiser maintenant.
4. Déploie le **dashboard web** (ajout / modification / suppression d'outils par les quelques personnes autorisées) sur ton serveur, voir `PROMPT-VPS.md` s'il est fourni.

## Publier un outil

Deux possibilités :

- **Dashboard web** (recommandé) : les personnes autorisées se connectent, glissent un fichier et remplissent la fiche. Le serveur envoie le fichier dans les Releases GitHub, met à jour `catalog.json` et le hub le voit au prochain rafraîchissement.
- **À la main sur GitHub** : crée la release `outils`, dépose le fichier, puis modifie `catalog.json` via l'éditeur web. Le workflow `validate.yml` vérifie la fiche.

Les compteurs de téléchargements sont relevés automatiquement depuis l'API GitHub toutes les 6 h (`counts.yml`), et le hub incrémente aussi le compteur localement à chaque installation.

## Règles pour une fiche (rappel)

- `id` : minuscules, chiffres et tirets (`mon-outil`), unique, 60 caractères max.
- `name` (≥ 2 caractères), `tagline` (≥ 5 caractères), `description` (≥ 20 caractères), `version`, `author` non vides.
- `category` doit exister dans `categories` ; `collection` (optionnelle) doit exister et appartenir à la catégorie.
- `size` en octets (> 0), `last_update` au format `AAAA-MM-JJ`.
- `filename` sans espace : `.zip`, `.exe` (ou `.msi`), et `download_url` doit être de la forme `https://github.com/<owner>/<repo>/releases/download/outils/<fichier>` avec le même nom de fichier.
- `archive` : `zip` pour une archive à extraire, `none` pour un exécutable seul.
- `download_count` : entier ≥ 0.
- `icon` : nom d'icône simple ou URL http(s) ; `icon_url`, `banner_url`, `screenshots` : URL http(s).
- `launch` : `{ "exe": "MonOutil.exe", "args": [], "elevated": false }` (`exe` relatif au dossier installé ; pour un exe seul, le hub le déduit automatiquement).
- `bundled:` dans `download_url` = ressource intégrée au hub (non supprimable, fichier non remplaçable).
