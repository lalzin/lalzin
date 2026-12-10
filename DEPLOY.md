# 🚀 Déploiement — GitHub + Vercel + Supabase

## 1. Mot de passe admin
```bash
npm run set-admin
```
Choisis ton mot de passe → écrit `.env.local` et affiche `ADMIN_USERNAME`,
`ADMIN_PASSWORD_HASH`, `AUTH_SECRET` (le mot de passe en clair n'est jamais stocké).

## 2. Supabase (persistance / CMS live)
Sans Supabase, le site marche mais l'admin n'est qu'un éditeur local. Avec
Supabase, **tu modifies dans /admin → c'est live pour tous les visiteurs**.

1. Crée un projet sur https://supabase.com (gratuit).
2. **SQL Editor → New query** → colle tout le contenu de
   [`supabase/setup.sql`](supabase/setup.sql) → **Run**.
   (Crée la table `site_content`, la verrouille, et insère le contenu actuel.)
3. **Settings → API** → récupère :
   - `SUPABASE_URL` = *Project URL*
   - `SUPABASE_SERVICE_ROLE_KEY` = clé **service_role** (⚠️ secrète)

## 3. Pousser sur GitHub
Déjà fait (`git push`). Pour la suite : `git add -A && git commit -m "…" && git push`.

## 4. Vercel — variables d'environnement
Vercel → **Settings → Environment Variables** → ajoute les **5** clés
(Production + Preview + Development) :

| Name | Source |
|---|---|
| `ADMIN_USERNAME` | `npm run set-admin` |
| `ADMIN_PASSWORD_HASH` | `npm run set-admin` |
| `AUTH_SECRET` | `npm run set-admin` |
| `SUPABASE_URL` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (service_role) |

⚠️ **Redéploie** après avoir ajouté/modifié des variables
(Deployments → ⋯ → Redeploy) — sinon elles ne s'appliquent pas.

## 5. Domaine
Quand `lalzin.com` est branché (Vercel → Settings → Domains), mets à jour
`site.url` (via /admin → onglet SEO, ou `lib/content.ts`). Le SEO en dépend.

## Sécurité
- Aucun secret dans le repo (tout en variables d'env, `.env.local` gitignoré).
- Mot de passe en hash PBKDF2 salé ; session cookie httpOnly signé (HMAC).
- Clé Supabase **service_role** utilisée uniquement côté serveur (jamais exposée).
- `/admin` protégé par middleware + `noindex`. Fail-closed si non configuré.

## Comment ça marche
- Le site **lit** le contenu depuis Supabase à chaque requête (repli sur les
  valeurs par défaut de `lib/content.ts` si Supabase indisponible).
- `/admin` (login requis) **écrit** dans Supabase via `/api/admin/content`,
  puis rafraîchit le site immédiatement (revalidation).

## Groove Knobs Connect (app de bureau)
L'app Connect installe, met à jour et désinstalle les plugins. Pas de
compte ni de session : au premier lancement, l'app fait vérifier l'adresse
email **une seule fois** (code à 6 chiffres) et garde un jeton signé de
2 ans. Côté site : `/api/connect/catalog`, `/login`, `/verify`,
`/download` (jeton requis), `/event` (anonyme), `/app`, la page publique
`/plugins/connect` et l'onglet **Connect** de `/admin`. Les téléchargements
depuis le site (lien par email) ne changent pas.

1. **Supabase → SQL Editor** : exécute [`supabase/connect.sql`](supabase/connect.sql).
   Idempotent. Crée `connect_emails` (une ligne par adresse vérifiée),
   `connect_blocked` (jetons bloqués), `connect_token_counts` (quotas par
   jeton, purgée après 2 jours), `connect_counts` (compteurs anonymes par
   jour × plugin × OS × type × version) et les fonctions `connect_count`
   et `connect_download`. Supprime les tables de la première version
   (`connect_accounts`, `connect_devices`, `connect_codes`,
   `connect_events`) si elles existent. `plugin_downloads` n'est pas modifiée.
2. **Vercel → Environment Variables** :

| Name | Rôle |
|---|---|
| `CONNECT_TOKEN_SECRET` | Obligatoire. Signe les défis de vérification et les jetons de l'app. Secret, jamais `NEXT_PUBLIC`. Le changer oblige chacun à revérifier son adresse. |
| `CONNECT_R2_KEY_MACOS` | Facultatif. Clé R2 complète de l'installateur macOS de Connect. |
| `CONNECT_R2_KEY_WINDOWS` | Facultatif. Idem pour Windows. |
| `CONNECT_MANIFEST_KEY` | Recommandé (obligatoire pour les mises à jour sans installateur). Clé privée RSA 3072 bits (PEM, ou le PEM en base64 sur une ligne) qui signe le manifeste du catalogue. Voir « Mises à jour sans installateur » ci-dessous. |

   Connect réutilise `RESEND_API_KEY` (envoi des codes, audience newsletter),
   `R2_*` et `SUPABASE_*`.
3. **R2** : le bucket doit rester **privé** (pas d'accès public, pas de
   domaine `r2.dev` ni de domaine personnalisé public). `lib/r2.ts` ne sert
   que des URLs présignées ; pour Connect elles durent **5 minutes**
   (15 pour les liens envoyés par email). Un bucket public rendrait tous
   ces contrôles inutiles.
4. **/admin → onglet Connect** : adresses vérifiées, mises à jour installées
   par plugin et par version, installations, désinstallations,
   téléchargements ; blocage d'un jeton (adresse ou empreinte) ; version
   publiée de l'app (par défaut `0.1.0`, constante `CONNECT_DEFAULT_VERSION`
   de `lib/connect.ts`), dossier R2 et noms des installateurs (clé =
   `dossier/version/fichier`, sinon repli sur les variables ci-dessus,
   sinon « bientôt disponible »), et notes de version de chaque plugin
   (FR / EN), servies dans le catalogue.

5. **Mises à jour sans installateur (macOS) et empreintes** — aucune table
   ni SQL : tout vit dans la configuration des plugins (`site_content`,
   ligne `plugins`), comme les noms de fichiers.
   - **Clé, une seule fois** (dépôt gk-connect) :
     `scripts/make_connect_manifest_key.sh` crée
     `~/.config/groove-knobs/connect_manifest_key.pem` (RSA 3072, mode 600,
     à sauvegarder, jamais dans un dépôt) et écrit la clé publique dans
     `apps/connect/Source/ManifestKey.h` ; recompiler Connect. Coller le
     contenu du `.pem` dans `CONNECT_MANIFEST_KEY` (Vercel, Production).
     Changer de clé = republier Connect (les apps installées refuseraient
     le nouveau manifeste et repasseraient par les installateurs).
   - **Par release** : `make_installer_mac.sh` écrit, à côté du `.pkg`,
     `<Nom>-<version>-macOS-bundles.zip` (VST3 + AU signés, notarisés,
     agrafés) et les fichiers `.sha256` ; `make_installer_win.ps1` écrit le
     `.sha256` de chaque `.exe`. Dans **/admin → Plugins → Envoyer une
     release**, déposer les `.pkg`, `.exe` et `-macOS-bundles.zip` : le
     navigateur calcule leur SHA-256 et les reporte avec les tailles dans
     le brouillon ; vérifier puis **Publier**. À la main sinon, dans la
     fiche du plugin : « SHA-256 de l'installateur » (macOS et Windows),
     « Nom du zip » (vide = déduit du `.pkg`), « SHA-256 du zip »,
     « Taille du zip en octets ».
   - Le catalogue porte alors `manifest` (texte + signature
     RSASSA-PKCS1-v1_5 / SHA-256, format décrit dans
     `lib/connectManifest.ts`) ; `/api/connect/download?…&format=bundles`
     rend le zip (mêmes jeton, limites et comptage). Le zip n'est proposé
     que si son SHA-256 est renseigné. Le catalogue n'est plus mis en cache
     que 60 s : publier les empreintes **avec** les fichiers.
   - Windows : sans certificat Authenticode, une app qui embarque la clé
     publique **refuse** un `.exe` sans SHA-256 signé : renseigner
     l'empreinte Windows à chaque release.

**Limites** (constantes de `lib/connect.ts`) :

| Où | Limite | Compté |
|---|---|---|
| `/download`, par jeton | 5 par plugin et par jour (UTC) ; 30 par heure tous plugins | en base, `connect_download` (un appel, rien d'écrit pour un refus) |
| `/download` et `/app`, par IP | 60 par heure | en mémoire |
| `/event`, par IP | 120 par heure | en mémoire |
| `/login` | 10 codes / heure / IP ; 3 / heure et 10 / jour / adresse | en mémoire |
| `/verify` | 30 essais / heure / IP ; 5 essais par défi | en mémoire |

Au-delà : `429 { ok:false, error:"quota", limit }`. Jeton bloqué : `403
{ error:"blocked" }`. Jeton absent, faux ou expiré : `401 { error:"token" }`
(l'app redemande l'adresse).

**Limites connues** :
- Les compteurs « en mémoire » sont du best-effort sur Vercel : chaque
  instance a les siens, remis à zéro au démarrage à froid.
- Le code de vérification n'est stocké nulle part : `/login` rend un défi
  signé (empreinte HMAC de l'adresse + du code, 15 minutes) que l'app renvoie
  à `/verify`. Un défi ne peut donc pas être « consommé » : pendant ses
  15 minutes, seuls les limiteurs en mémoire freinent les essais (10^6 codes
  possibles). Réussir ne donne qu'un jeton pour l'adresse qui a reçu le code.
- Pas de Turnstile pour Connect : le widget a besoin d'un navigateur.
- Rien de personnel n'est journalisé : le jeton ne porte que l'empreinte de
  l'adresse, les quotas et le blocage n'utilisent que cette empreinte, les
  événements n'ont ni adresse ni identifiant.
