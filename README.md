# ATLAS 2.0

**Gestion personnelle et apprentissage local.** Deux modes partagent la même interface. Standard fonctionne sans Python. Intelligence active à la demande les modèles CPU, l’optimisation et la simulation. Aucun compte distant requis.

[Guide de migration V1](MIGRATION_V1_V2.md) · [Architecture ML](ML_ARCHITECTURE.md) · [Mesures V1/V2](BENCHMARKS.md) · [Fiches des modèles](MODEL_CARDS.md) · [Dictionnaire](DATA_DICTIONARY.md)

![Comparaison chronologique des modèles dans ML Lab](docs/backtest.png)

## Visite de démonstration

1. Choisir le mode démo. Si une ancienne démo est déjà présente, lire le guide de migration pour conserver sa sauvegarde.
2. Dans **ML Lab**, sélectionner **Entraîner et comparer**, puis **Mode expert**. Explorer les horizons, les écarts entre validation et test, les résidus, les poids et le registre. Le premier calcul peut prendre plusieurs secondes.
3. Dans **Carrière**, vérifier les preuves d’un CV fictif et analyser une offre. Comparer les missions avec MiniLM. Consulter **Compétences** pour les manques les plus fréquents.
4. Dans **Productivité**, consulter **Durées réelles**. Les observations sont volontaires. Ajuster ou refuser la durée avant l’optimisation. Le solveur indique quand une solution est prouvée optimale. L’ajout au calendrier est explicite.
5. Dans **Atlas Intelligence**, comparer plusieurs hypothèses avec les mêmes tirages et explorer les points de Pareto. Les résultats dépendent des hypothèses affichées.

La démonstration contient 548 jours de données fictives. Les résultats ne prouvent pas les performances sur un utilisateur réel.


Application web personnelle en français pour organiser une semaine d’études, suivre un budget et comparer les conséquences d’un changement d’emploi du temps. Toutes les fonctions de calcul et de stockage s’exécutent sur le poste, sans compte ni clé API.

![Accueil d’ATLAS dans l’espace fictif](docs/accueil.png)

## Lancement sous Windows

1. Extraire entièrement l’archive dans un dossier stable.
2. Avec Node.js 24 installé, double-cliquer sur **Lancer ATLAS.vbs** pour ouvrir une fenêtre sans terminal. Le lanceur privilégie Chrome puis le navigateur par défaut. Le serveur silencieux cesse après environ 30 minutes sans requête. Si Windows désactive VBScript, **Lancer ATLAS.cmd** ouvre le navigateur par défaut et conserve une fenêtre serveur que Ctrl+C arrête. Utiliser le même profil de navigateur.
3. ATLAS démarre en **Mode démo**, avec Alex Martin et des données fictives. Pour commencer son propre suivi, cliquer sur **Mode démo** en bas du menu, puis sur **Passer en mode personnel**.
4. Dans **Réglages**, vérifier le profil, les disponibilités et les pauses. Un clic sur le nom d’une fiche ouvre son édition. Le bouton de suppression demande une seconde action.

**Activer Intelligence depuis cette archive.** Installer Python 3.12 x64 avec le lanceur py, puis exécuter **Installer intelligence.cmd**. Une connexion est nécessaire pour les bibliothèques et les poids quantifiés MiniLM. L’installation crée .venv et vérifie les empreintes des fichiers du modèle. Après cette étape, relancer ATLAS. Le moteur fonctionne sans accès à Internet. Les poids préentraînés et les dépendances ne sont pas inclus dans le ZIP source.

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
- **Réglages → Sauvegarde JSON** télécharge les données. Pour restaurer, choisir le même espace puis sélectionner le JSON et confirmer le remplacement. Conserver d’abord une copie de la version actuelle. Le CSV sert aux analyses tabulaires. La V2 peut inclure dans ses sauvegardes le CV en texte, les observations et les paramètres appris. Après restauration, les modèles sont à recalculer.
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

La compilation détecte le fichier facultatif et privé `profil.prive.json`. La version GitHub livrée ne le contient pas. Ne jamais versionner l’édition privée, les poids, les journaux ou les sauvegardes. Le script de compilation avec --public désigne uniquement l’édition neutre, sans publication en ligne. La démo repose sur des données synthétiques recalées au premier lancement.

## Documentation

- [Architecture et persistance](docs/ARCHITECTURE.md)
- [Calculs et limites](docs/ALGORITHMES.md)
- [Formations, démarches et références](docs/SOURCES.md)
- [Contrôles exécutés](docs/TESTS.md)
- [Licences des composants distribués](LICENCES.txt)
