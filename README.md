# ATLAS

Application web personnelle en français pour organiser une semaine d’études, suivre un budget et comparer les conséquences d’un changement d’emploi du temps. Toutes les fonctions de calcul et de stockage s’exécutent sur le poste, sans compte ni clé API.

![Accueil d’ATLAS dans l’espace fictif](docs/accueil.png)

## Lancement sous Windows

1. Extraire entièrement l’archive dans un dossier stable.
2. Double-cliquer sur **Lancer ATLAS.cmd**. Avec Node.js installé, le lanceur ouvre le navigateur par défaut sur la boucle locale. Il suffit de conserver la fenêtre du serveur ouverte durant l’utilisation. Pour l’arrêter, utiliser Ctrl+C.
3. ATLAS démarre en **Mode démo**, avec Alex Martin et des données fictives. Pour commencer son propre suivi, cliquer sur **Mode démo** en bas du menu, puis sur **Passer en mode personnel**.
4. Dans **Réglages**, vérifier le profil, les disponibilités et les pauses. Un clic sur le nom d’une fiche ouvre son édition. Le bouton de suppression demande une seconde action.

Sans Node.js, le lanceur ouvre directement le HTML autonome. On peut aussi ouvrir manuellement `index.html` dans l’édition GitHub ou `ATLAS.html` dans l’édition personnalisée. Pour un usage quotidien, privilégier le lanceur avec Node.js 24 et conserver le même navigateur et la même adresse.

**Important** — l’adresse locale et le fichier ouvert directement disposent de stockages distincts. L’adresse de l’édition privée est [127.0.0.1 sur le port 4178](http://127.0.0.1:4178/). L’édition GitHub utilise [le port 4179](http://127.0.0.1:4179/). Avant de changer de méthode de lancement, de profil de navigateur ou d’ordinateur, transférer les données avec une sauvegarde JSON.

Pour installer l’application, ouvrir la version servie dans Chrome ou Edge, puis utiliser la commande d’installation proposée par le navigateur. Après un premier chargement, le service worker conserve les ressources sur le poste. Si le navigateur supprime son cache, relancer le serveur.

## Explorer le produit

| Objectif | Chemin et résultat |
| --- | --- |
| Préparer la journée | **Tableau de bord** affiche trois priorités, les événements, les échéances et une synthèse. **Ctrl+K** ouvre les pages, les actions et les fiches. |
| Comparer deux hypothèses | **Atlas Intelligence → Et si…** permet de faire varier travail, tutorat, part nette supposée, trajets et alimentation. Enregistrer une variante pour la comparer aux autres. |
| Gérer son budget | **Finances → Comptes** permet d’ajouter soldes initiaux et virements. **Récurrences** applique les flux hebdomadaires ou mensuels. **Prévisions** présente trois horizons et les montants inhabituels. |
| Candidater | **Carrière** sépare jobs étudiants, alternances et masters. Déplacer les cartes ou changer le statut dans la fiche. Coller une offre dans **Analyser une offre**. Vérifier les sources de **Formations 2027** avant chaque dépôt. |
| Simuler un semestre | **Université** permet de créer un semestre, des UE et des évaluations. Laisser vide la note attendue pour activer le curseur. Vérifier les seuils dans les modalités de contrôle des connaissances. |
| Planifier le travail | **Productivité → Planning** génère des créneaux sur sept jours. Vérifier les tâches non placées et valider la proposition. Cliquer sur un créneau enregistré pour le déplacer. |
| Consigner une séance | **Sport & nutrition** propose un cycle de douze semaines. Renseigner les séries, le poids réellement mesuré et les repas. Le journal de nutrition reste indépendant des débits bancaires. |
| Suivre un document | **Administratif** propose des listes de contrôle et des rappels visibles dans l’application. Une échéance au mois seul laisse les rappels quotidiens en attente. |

## Sauvegarde et confidentialité

- Les espaces personnel et démo sont distincts. Les sauvegardes JSON sont propres à chaque espace et incluent les fiches, pièces jointes et paramètres du profil. Les réglages visuels et les minuteries en cours restent liés au navigateur.
- **Réglages → Sauvegarde JSON** télécharge les données. Pour restaurer, choisir le même espace puis sélectionner le JSON et confirmer le remplacement. Conserver d’abord une copie de la version actuelle. Le CSV sert aux analyses tabulaires.
- Le stockage local et les sauvegardes sont en clair. Utiliser un profil Windows privé, éviter les ordinateurs partagés, effectuer des sauvegardes régulières et ne pas déposer d’exports ou de documents sensibles dans un dépôt Git.
- Les données du navigateur peuvent être supprimées lors d’un nettoyage du site ou à la fermeture d’une session privée. L’application ne synchronise pas les appareils.
- Les liens institutionnels nécessitent Internet à l’ouverture. Aucun service de suivi, de paiement, de publicité, de banque ou d’IA distant n’est configuré.

## Développement

La version déjà compilée fonctionne sans téléchargement. Pour reconstruire les sources, utiliser Node.js 24 et npm. L’installation des dépendances nécessite un accès au registre ou un cache complet.

```sh
npm ci
npm run check
npm test
npm run build
npm start
```

Dans un second terminal, avec Google Chrome installé, exécuter `npm run test:ui`. Un profil temporaire est créé pour les tests. La variable `BROWSER` permet de choisir un canal Playwright compatible. La variable `ATLAS_URL` définit l’adresse des tests.

La compilation détecte le fichier facultatif et privé `profil.prive.json`. La version GitHub livrée ne le contient pas. Utiliser cette archive expurgée pour un dépôt public, après lecture des licences. La démo repose sur des données synthétiques recalées au premier lancement.

## Documentation

- [Architecture et persistance](docs/ARCHITECTURE.md)
- [Calculs et limites](docs/ALGORITHMES.md)
- [Formations, démarches et références](docs/SOURCES.md)
- [Contrôles exécutés](docs/TESTS.md)
- [Licences des composants distribués](LICENCES.txt)
