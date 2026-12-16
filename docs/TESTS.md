# Rapport d’essais · 16 décembre 2026

## V2 · vérifications locales

- 29 tests Node réussis, dont les 23 tests historiques. TypeScript strict et compilation réussis. Les sauvegardes V1 et les espaces y sont contrôlés.
- 12 tests Python réussis avec MiniLM activé, dont mutation des données futures, invariance du choix sur le test, parité avec la projection V1, sérialisation des paramètres, dépendances et impossibilité, répétabilité des simulations et dominance.
- Chrome sur profil temporaire. En mode Standard, 28 vues historiques sur deux largeurs, import, restauration et rechargement hors réseau. En mode Intelligence, huit écrans à 1 440 et 390 px, lecture d’un PDF synthétique, calcul ONNX, réentraînement et reprise après rechargement, export, durée, acceptation du planning, comparaison Monte-Carlo et sélection de points sur le front. Les requêtes d’origine erronée sont refusées et aucun appel de page à une origine distante n’a été observé.
- Le serveur du dossier privé a répondu sur 4178 avec MiniLM. Le test de redémarrage de Chrome a retrouvé son objectif dans un profil temporaire.
- Les instructions de reproduction figurent dans [ML_ARCHITECTURE](../ML_ARCHITECTURE.md). La CI utilise des données fictives et saute le test d’inférence ONNX si les poids sont absents. Elle ne contient pas les parcours interactifs complets.
- Les tests ne valident pas toutes les configurations de Windows ni les performances de modèles personnels. L’installation initiale de Python et le téléchargement dépendent des outils disponibles.

## V1 · environnement et résultat avant migration

- Windows, Node.js 24.12.0, npm 11.6.2, Chrome 158.0.8127.109, Playwright Core.
- Compilation esbuild réussie pour l’édition privée et pour l’édition GitHub. Vérification TypeScript stricte réussie, avec contrôle des déclarations et paramètres inutilisés.
- La copie GitHub a été reconstruite dans un autre dossier à partir du fichier de verrouillage avec `npm ci --offline --ignore-scripts --no-audit --no-fund` en utilisant un cache npm déjà alimenté.
- **23 tests métier réussis, aucun échec** sur chacune des deux éditions.
- Le parcours d’intégration Chrome est passé pour les deux éditions, avec contrôle de 28 vues à 1 440 pixels puis des mêmes 28 vues à 390 pixels. Il vérifie l’absence de débordement horizontal du document, d’erreur JavaScript observée et de requête de page vers une origine HTTP externe pendant le parcours.
- Le lanceur Windows a été exécuté avec le serveur privé déjà actif. Chrome a affiché le tableau de bord sur 127.0.0.1, port 4178, et a proposé l’installation.

## Couverture effective

| Domaine | Contrôles effectués |
| --- | --- |
| Calendrier et planification | Dates civiles, changement d’heure, année bissextile, jour d’expiration absent, seuil à 60 jours, trajets, temps de repos, dépendances, cycle refusé, conflit de service, durée non placée et absence de double réservation lors d’une seconde génération |
| Finances | Virement sans création d’argent, réserve, fin de mois, récurrence du 31, deux niveaux d’historique, projection intégrant les achats alimentaires prévus, anomalie robuste, taux nul, écart de −270 € à 90 jours |
| Fichiers | Sauvegarde JSON, restauration, rejet du mauvais mode, incohérences d’identifiants et de solde, pièce jointe, CSV avec guillemets, virgule décimale, doublon interne et externe, débit et crédit séparés, neutralisation des formules |
| Université et carrière | Note nulle, note absente, seuil, moyenne à coefficients, compensation, ECTS, détection lexicale, limites de mots, réponse, entretien et délai |
| Sport et objectifs | Génération de 48 séances, étendue de 12 semaines, énergie calculée, moyenne mobile, détection de retard et plafonnement |
| Interactions | Ctrl+K, thème clair et retour au sombre, menu rétractable, création rapide, modification, suppression confirmée, rechargement, export de fichiers, restauration avec confirmation, import CSV depuis un fichier synthétique |
| Scénarios complets | Génération et validation d’un planning, minuteur démarré puis interrompu et enregistré, déplacement d’une carte Kanban, analyse d’une offre, action sur deux simulateurs, génération de courses, case d’habitude et ajout d’une pièce jointe de test |
| Stockage | Changement d’espace, refus de restaurer la démo en personnel, création d’un compte et d’un programme sur profil isolé, retour aux données de démonstration, rechargement hors connexion après disponibilité du service worker |
| Redémarrage | Dans deux profils temporaires séparés, création d’un objectif unique, fermeture de Chrome, réouverture et recherche du même objectif. Test réussi pour le serveur privé et le fichier autonome privé. |

Les captures du tableau de bord à 1 440, 1 024 et 390 pixels ont été inspectées visuellement. Les écrans de simulation et de planning ont également fait l’objet de contrôles visuels ciblés. Les tests de données ont utilisé des profils temporaires séparés du navigateur quotidien. Le tableau de bord de démo a été ouvert dans le navigateur habituel pour la prévisualisation.

## Incidents corrigés

- Une valeur de trajet absente dans la démonstration empêchait de restaurer certaines candidatures. Les jeux de données passent désormais la validation de restauration.
- La modification d’une habitude déplaçait la ligne. Les mises à jour préservent l’ordre existant.
- Le premier contrôle automatisé de valeurs invalides détectait à tort la suite de lettres « nan » dans « Finances ». La détection utilise désormais les limites de mots. Les deux parcours ont été rejoués.
- Le serveur lancé dans un environnement isolé ne répondait pas au navigateur. Le serveur local écoutant sur la boucle locale du poste a ensuite été validé.

## Reproduire les essais

Après `npm ci`, lancer `npm run check`, `npm test` puis `npm run build`. Avec `npm start` actif, lancer dans un autre terminal `npm run test:ui` puis `node tests/restart.mjs`. Chrome doit être installé. Les tests de redémarrage créent un dossier temporaire dédié. Le test d’interface utilise des données fictives et des téléchargements isolés. Le script `node tests/screen.mjs` produit des captures dans `captures`.

## Limites de vérification

Aucun essai sur téléphone physique, Safari, Firefox ou Edge. L’installation PWA dans le système n’a pas été effectuée. Les tests mobiles utilisent une fenêtre Chrome réduite. Le test du minuteur ne couvre pas un cycle réel de 25 minutes. Les exports volumineux, les pannes de disque, les quotas saturés, la concurrence prolongée entre onglets et l’accessibilité avec lecteur d’écran n’ont pas fait l’objet d’un audit complet. Les CSV bancaires sont synthétiques. Les recommandations ne constituent pas une validation médicale, réglementaire, académique ou financière. Les essais ne couvrent pas chaque combinaison de champs possible.
