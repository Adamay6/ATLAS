# Installer et lancer ATLAS V3

## Sur le PC déjà configuré

1. Double-clique sur le raccourci ATLAS V3 ou sur **Lancer ATLAS.vbs**. Le lanceur démarre le serveur sans terminal, vérifie sa réponse locale puis ouvre une fenêtre Chrome ou le navigateur par défaut.
2. Vérifie que tu es dans le bon espace, **Démo** ou **Personnel**. Au premier lancement, l’exemple fictif démarre par défaut. Retrouve les commandes de changement d’espace dans **Réglages**.
3. Dans **Réglages**, vérifie l’indication du moteur Python. Dans **ML Lab → Moteurs**, vérifie les encodeurs disponibles. Pour le son, choisis une voix française et clique sur **Écouter**. La dictée ne démarre qu’après une action sur le micro.
4. Si tu as déjà utilisé la V2, suis la [migration par sauvegarde JSON](MIGRATION_V2_V3.md). La V3 utilise une autre adresse locale.

La copie Windows préparée contient son environnement `.venv` et ses modèles locaux dans `ml/weights/`. Elle dépend du Node.js et du Python de base du poste. Pour installer ailleurs, reconstruis l’environnement depuis les sources. Le lanceur cherche le port fixe `4183`. Le serveur en mode bureau s’arrête après environ 30 minutes sans requête. Pour le remettre en service, relance le raccourci.

## Installer depuis les sources

Environnement de validation Windows x64, Node.js 24, npm, Python 3.12 x64 et Chrome avec IndexedDB activé. Aucun GPU ni abonnement requis. Utilise un dossier où ton compte peut écrire. Le dépôt ne contient pas les dépendances installées, les poids, les profils personnels ou les sauvegardes.

Depuis le dossier contenant l’archive Git livrée, récupère la branche locale dans un répertoire distinct. Avec le ZIP des sources, extrais le dossier ATLAS-V3 et commence à la deuxième commande.

```powershell
git clone --branch feature/atlas-v3 --single-branch ATLAS-V3.bundle ATLAS-V3
Set-Location ATLAS-V3
npm.cmd ci
npm.cmd run check
npm.cmd run build
```

Le build produit `index.html`, les icônes et le service worker. **Lancer ATLAS.vbs** permet déjà d’utiliser l’accueil, les fiches, les scénarios et les outils locaux en JavaScript. Pour créer un raccourci Windows, utilise le menu contextuel du fichier VBS et choisis **Envoyer vers → Bureau (créer un raccourci)**. Garde le dossier du programme à la même adresse.

### Ajouter les calculs Python et la voix

Double-clique sur **Installer intelligence.cmd**. Le script crée `.venv` si nécessaire, installe les bibliothèques Python, vérifie leur cohérence et télécharge MiniLM. Réponds **O** pour ajouter Vosk français et les liaisons Windows de synthèse vocale. Réponds **N** pour ignorer cette option. Le téléchargement de bibliothèques et modèles requiert Internet. Les calculs ensuite utilisent les ressources locales.

Pour choisir directement l’option voix dans PowerShell, exécute `& ".\Installer intelligence.cmd" --voice`. L’option `--without-voice` conserve le moteur principal seul lors d’une installation neuve. Si le lanceur `py.exe` est absent, définis `ATLAS_BASE_PYTHON` dans la session avant d’exécuter le script, avec le chemin vers l’exécutable Python 3.12 x64 de base.

Pour une installation manuelle ou un diagnostic, les étapes équivalentes sont les suivantes.

```powershell
py.exe -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r ml\requirements.txt
.\.venv\Scripts\python.exe ml\weights.py minilm
.\.venv\Scripts\python.exe -m pip install -r ml\voice-requirements.txt
.\.venv\Scripts\python.exe ml\voice_install.py
.\.venv\Scripts\python.exe -m pip check
```

Les deux commandes contenant `voice` sont facultatives. E5 est un autre encodeur proposé pour les expériences. Si tu le souhaites, `.\.venv\Scripts\python.exe ml\weights.py e5` charge les fichiers correspondants. Les poids sont vérifiés par empreinte. Les [tests de voix](VOICE.md) précisent les prérequis, le fonctionnement et les limitations de chaque moteur.

## Vérifier l’installation

- Lance **Lancer ATLAS.vbs**. Si les scripts VBS sont désactivés, **Lancer ATLAS.cmd** ou `npm.cmd start` démarre le serveur avec une console visible. Dans ce dernier cas, ouvre [ATLAS local](http://127.0.0.1:4183/).
- Dans **Démo**, consulte **ML Lab → Prévisions**, choisis **Entraîner et comparer** puis **Mode expert**. Le bouton devient **Réentraîner** lorsqu’un résultat existe déjà. Le calcul demande une action explicite.
- Exécute les tests ci-dessous à la racine pour contrôler les sources. Le test Playwright de voix utilise Chrome et son propre serveur temporaire. Il nécessite le module vocal, une voix française installée et Vosk. Il n’ouvre pas le microphone physique.

```powershell
npm.cmd test
.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py"
node tests\voice.mjs
```

## Résoudre un problème

| Problème | Point à vérifier |
| --- | --- |
| Aucune fenêtre | Vérifie Node.js et lance **Lancer ATLAS.cmd** pour lire le message d’erreur. Le fichier HTML seul n’offre aucun accès au pont Python. |
| Port occupé | Ferme l’ancienne instance identifiée ou laisse expirer le serveur inactif. Évite de modifier le port, qui fait partie de l’origine du stockage. |
| Profil apparemment vide | Vérifie le navigateur, son profil, le mode actif et l’adresse locale avant toute restauration. Évite de supprimer les données du site. |
| Moteur Python absent | Vérifie `.venv\Scripts\python.exe` et `-m pip check`. Si le programme a été déplacé sur un autre PC, réinstalle dans un nouveau dossier. La variable facultative `ATLAS_PYTHON` du serveur doit viser un exécutable de confiance. |
| Pas de voix disponible | Vérifie les composants vocaux français installés dans Windows, les dépendances et la présence du modèle Vosk. Consulte [La voix de NOVA](VOICE.md). |
| Conflit de sauvegarde | Exporte la copie de secours proposée. Ferme les autres fenêtres de cet espace avant de recharger. |

Conserve les exports hors du dépôt. Les dossiers de données du navigateur restent indépendants du répertoire d’installation. Voir [Confidentialité](PRIVACY.md).
