# PME360 Mobile (Expo / React Native)

Application mobile de PME360 (https://pme360.sitiame-capital.com), pour Android (Play Store) et iOS.
Elle parle à l'API mobile du backend Laravel : `routes/api.php`, préfixe `/api/mobile/v1`, jetons Sanctum.

## Fonctions (v1)

- Connexion avec les identifiants PME360 (jeton stocké dans le coffre sécurisé du téléphone, valable 60 jours)
- Tableau de bord : indicateurs clés, flux de trésorerie, dernières opérations
- Factures : liste, filtres, recherche, détail, PDF à partager (WhatsApp, e-mail…)
- Scanner : photo ou fichier d'une pièce comptable, envoyée à l'OCR (comptabilité Premium)
- Stock : produits, alertes de stock bas, mouvements, création de produit
- Trésorerie : solde et opérations
- Notifications

Les écrans suivent les droits de chaque utilisateur (modules). Restent sur le web : paiements Stripe/FedaPay, validation des pièces OCR et inscription.
Les comptes admin, expert-comptable, analyste et commercial ne sont pas acceptés dans l'application.

## 1. Préparer le serveur (une seule fois)

L'API doit être en ligne avant de pouvoir tester l'application. Sur le serveur PME360, une fois la branche fusionnée :

```bash
composer install --no-dev --optimize-autoloader
php artisan migrate --force   # crée la table personal_access_tokens
php artisan config:cache && php artisan route:cache
```

Vérification : `curl https://pme360.sitiame-capital.com/api/mobile/v1/me` doit répondre 401 en JSON.

## 2. Tester avec Expo Go

1. Installer **Expo Go** sur le téléphone (Play Store).
2. Sur l'ordinateur (Node 20+) :

   ```bash
   cd mobile
   npm install
   npx expo start
   ```

3. Scanner le QR code avec Expo Go. Le téléphone et l'ordinateur doivent être sur le même Wi-Fi ; sinon, lancer `npx expo start --tunnel`.

Pour pointer vers un autre serveur (local ou préproduction), créer `mobile/.env.local` :

```
EXPO_PUBLIC_API_URL=http://192.168.1.20:8000
```

Avec `php artisan serve --host 0.0.0.0`, l'adresse doit être l'IP locale de l'ordinateur, pas `localhost`.

## 3. Vérifications

```bash
npm run typecheck
npm run lint
```

## 4. Publier sur le Play Store

1. Créer un compte Expo, puis :

   ```bash
   npm install -g eas-cli
   eas login
   eas build:configure
   ```

2. Construire le fichier AAB (EAS génère et conserve la clé de signature) :

   ```bash
   eas build --platform android --profile production
   ```

3. Dans la Google Play Console (compte développeur, 25 $ une fois) :
   - Créer l'application, identifiant `com.sitiamecapital.pme360` (on ne peut plus le changer ensuite).
   - Charger l'AAB dans une piste de **test fermé**. Un compte développeur **personnel** doit faire tester l'application par **au moins 12 testeurs pendant 14 jours** avant la production ; un compte **organisation** (avec numéro D-U-N-S de SITIAME Capital) n'a pas cette obligation.
   - Fournir une **URL de politique de confidentialité** (à publier sur le site).
   - Remplir le formulaire **Sécurité des données** : e-mail et nom (compte), données financières (factures, trésorerie), photos/fichiers (pièces scannées), chiffrées en transit, non partagées avec des tiers. Indiquer aussi comment **supprimer le compte**.
   - Donner à l'équipe de revue un **compte de démonstration** (accès à l'application), avec des données d'exemple.
   - Fiche : icône 512×512, bannière 1024×500, au moins 2 captures d'écran, descriptions courte et longue.
4. Envoi automatique possible : `eas submit --platform android`.

À chaque nouvelle version : augmenter `version` et `android.versionCode` dans `app.json`.

## Structure

```
src/app/          écrans (Expo Router)
  (tabs)/         onglets : Accueil, Factures, Scanner, Stock, Plus
  invoice/[id]    détail facture + PDF
  product/        détail et création de produit
src/lib/          API, authentification, types, formats, thème
src/components/   composants d'interface
```
