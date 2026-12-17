# Contribuer à ATLAS

Le point de départ de la V3 est le commit `90640b6` de la V2. La branche de travail est `feature/atlas-v3`. L’archive Git fournie s’ouvre avec `git clone -b feature/atlas-v3 ATLAS-V3.bundle ATLAS-V3-dev`. Les fichiers exécutables de l’installation sont séparés du dépôt de développement. Voir [Installation](INSTALLATION.md).

## Avant une modification

Créer un exemple minimal dans `tests/` en utilisant `seed("demo", null, "2026-12-17")` ou un profil vide. Les captures, fixtures et résultats versionnés doivent rester synthétiques. Ne jamais déposer une sauvegarde, une pièce jointe personnelle, un enregistrement vocal, un cookie ou un fichier de poids.

Les modules TypeScript purs s’importent avec l’extension `.ts` afin que Node 24 puisse les tester sans compilation préalable. Un composant reçoit l’espace courant via `useApp()`. Les projections ne modifient pas les fiches. Les mutations passent par `batch`, `configure`, `patchLab` ou une restauration confirmée. Pour un ajout de champ, couvrir aussi la restauration et l’effacement.

## Vérification rapide

~~~powershell
npm.cmd ci
npm.cmd run check
npm.cmd test
npm.cmd run build
.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py"
node experiments/nlp.mjs test
~~~

Les tests dépendant de modèles optionnels peuvent être ignorés lorsque ces fichiers manquent. Consulter le résumé Python avant de comparer deux exécutions. Le workflow Windows dans [.github](.github/workflows/ci.yml) contrôle le cœur sans télécharger les modèles et n’effectue aucun déploiement.

## Contrôle en navigateur

Lancer `npm.cmd start` puis, dans une deuxième console, avec Chrome installé et le module Python disponible, exécuter les vérifications ci-dessous. Le dossier des captures est facultatif. Les processus créent des profils temporaires séparés.

~~~powershell
$env:SHOTS = "captures"
node tests/ui.mjs
node tests/v2.mjs
$env:ATLAS_SPEECH = "1"
node tests/v3.mjs
node experiments/resize.mjs
node tests/nova.mjs
node tests/voice.mjs
node tests/lab-v3.mjs
~~~

Le premier parcours vérifie les vues, le clavier, la migration et l’utilisation hors ligne. Le second active les moteurs, du PDF à l’optimisation et à la reprise des modèles. Le troisième passe de la question à la décision puis au suivi, jusqu’à l’entraînement de démonstration. La variable de parole requiert la synthèse française installée. Les trois derniers scripts isolent chaque composant. Le test de voix simule le microphone. Les ports de test 4184 à 4186 peuvent être spécifiés via `ATLAS_TEST_PORT` côté serveur et `ATLAS_URL` côté client.

## Revue scientifique et visuelle

Un changement de score exige les mêmes dates, la même graine et les mêmes baselines. Documenter les contre-exemples et les coûts. Ne pas ajuster les seuils en fonction du test final. Vérifier la lisibilité à petite largeur, le focus au retour d’un dialogue, le thème sombre et les mouvements réduits. Archiver les résultats dans [BENCHMARKS](BENCHMARKS.md) avec leur provenance.

Pour reconstruire les icônes de NOVA, utiliser `node experiments/icon.mjs`, puis recompiler. Relire le diff de la page produite pour exclure toute donnée personnelle. Lancer `git diff --check` et vérifier la destination et sa visibilité avant toute publication.
