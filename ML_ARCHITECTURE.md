# Architecture ML locale

## Frontières et circulation

L’interface React reste propriétaire des fiches et des décisions. Une base IndexedDB, deux clés d’espace. L’option Intelligence ajoute une extension typée de schéma 2 sous la racine V1. La sauvegarde reste lisible par l’importateur V2 avec ou sans cette extension. Chaque écriture vérifie la révision de départ. Le rappel d’un calcul ancien est écarté si les données ont changé.

~~~text
Écran React → préparation TypeScript → POST /ml/<opération> sur la même origine
                                         ↓
                           Node sur 127.0.0.1 uniquement
                           contrôle d’origine et de taille
                                         ↓
                            Python local · un processus isolé par calcul
                            JSON sur entrée et sortie standard
                                         ↓
                     rapport ou proposition → état React → validation locale
~~~

Le serveur de la version neutre écoute sur 4179. L’édition privée locale utilise 4178. La passerelle valide Host, Origin, méthode POST, type JSON, en-tête X-Atlas-Client et Sec-Fetch-Site si fourni. Elle utilise une liste d’opérations fermée, refuse la mise en cache des réponses et ne fournit aucun CORS ouvert. Pas de service Python accessible sur un second port. Les fichiers du profil, le code Python et les poids ne sont jamais servis par leur chemin. L’édition privée embarque son profil initial dans son HTML, accessible aux programmes locaux pouvant lire ce port.

Le contrôle d’origine vise les autres sites web. Il n’authentifie pas les autres programmes du compte Windows. Un programme local malveillant pourrait imiter les en-têtes ou lire les sauvegardes en clair. Le pont ne possède aucune méthode de lecture des données IndexedDB. Aucun cookie, secret OAuth ou analytique distante. Les messages ne reproduisent pas les charges utiles. La sortie d’erreur du worker est ignorée. Limites applicatives de 3 calculs simultanés, 90 s, 4 Mo de requête ordinaire et 7,2 Mo pour le PDF encodé. Les PDF sont traités en processus séparé, sans OCR, sans sandbox système supplémentaire. Utiliser uniquement des fichiers de confiance.

### Choix de conception

- **Standard** fonctionne depuis le HTML sans Python. Les pages, calendriers, budgets, scores lexicaux, planning glouton, exports et scénarios déterministes restent disponibles.
- **Intelligence** se détecte au démarrage, lors des changements de visibilité et périodiquement. La sonde vérifie les paquets et la présence de poids. SHA-256 est vérifié lors du chargement. Une erreur laisse l’application utilisable. Le service worker privilégie le réseau local et ne cache aucun résultat ML.
- La passerelle Node et les tubes Python évitent une seconde installation de serveur web. Chaque requête repart sans mémoire du précédent espace. Cela ajoute une latence de démarrage, surtout pour ONNX. Aucun processus d’entraînement en arrière-plan.
- Les poids des encodeurs sont activés explicitement. Les modèles financiers et comportementaux sont de petits objets numériques, sans pickle et sans exécution de code importé. Les registres gardent 8 entrées par famille et espace. L’import JSON supprime ces registres pour imposer un recalcul sur les fiches validées. Refuser les exports tiers non fiables.
- La signature rapide des tableaux préparés invalide les affichages périmés. Elle sert au suivi de fraîcheur uniquement. Les artefacts de démo ne sont jamais des paramètres initiaux pour une personne.

## Répartition des responsabilités

| Opération | Entrée minimale | Calcul et sortie |
|---|---|---|
| status | espace et schéma | état local et identifiants des encodeurs |
| pdf | PDF choisi encodé en base64 | pypdf, texte à relire, maximum 20 pages et 50 000 caractères |
| semantic | passages de l’offre et du profil | tokenisation, ONNX CPU, pooling masqué, normalisation, matrice de cosinus |
| train | agrégats journaliers | validation chronologique, comparaison, ajustement final, signaux et artefacts |
| predict | agrégats et état numérique local | application des paramètres d’une ancienne version, métriques d’origine préservées |
| schedule | disponibilités et métadonnées des tâches sans titres | CP-SAT, état, borne, créneaux proposés |
| simulate / pareto | agrégats, semaine, hypothèses et observations autorisées | bootstrap commun, quantiles et solutions non dominées |
| behavior | observations déclarées et estimation nouvelle | agrégats, évaluation, coefficients et proposition modifiable |

La préparation vit dans [data.ts](src/ml/data.ts), [week.ts](src/ml/week.ts), [language.ts](src/ml/language.ts) et [synthetic.ts](src/ml/synthetic.ts). [worker.py](ml/worker.py) fait la répartition des opérations. Les validations des matrices et observations reposent sur Pydantic. Les règles d’activation figurent dans les [fiches des modèles](MODEL_CARDS.md). Les tableaux d’entrée sont décrits dans le [dictionnaire](DATA_DICTIONARY.md).

## Intégrité temporelle

Pour une origine t, le vecteur de chaque catégorie est calculé avec les lignes de t−30 à t−1 et le calendrier connu en t. La cible à l’horizon h couvre [t, t+h[. Les origines j d’apprentissage satisfont j+h ≤ t. Une origine sur deux limite la redondance. Chaque normalisation est réajustée sur le sous-ensemble d’entraînement. Les revenus et engagements à venir interviennent après inférence. Les changements rétroactifs du journal ne peuvent pas être reconstruits sans un historique de saisie.

Le premier test est fixé à N−h−3×min(h,14), où N est le nombre de jours. La dernière validation précède ce premier test d’au moins h jours. Le choix du modèle ne consulte jamais les quatre erreurs de test. L’enveloppe est recalibrée avec les seuls résultats déjà arrivés à échéance. Après évaluation, le modèle élu est réajusté sur les cibles désormais disponibles. Les versions antérieures permettent des contrôles prospectifs à l’échéance. Les mesures de test ne constituent pas une estimation permanente de l’erreur future.

## Diagnostics interactifs dans la V3

Le registre conserve les paramètres financiers de la famille 2.0. Les nouveaux rapports ajoutent des diagnostics facultatifs dans le même schéma. Les anciens rapports restent consultables et leurs paramètres sont réutilisables. Les diagnostics absents ne sont pas reconstruits avec des données plus récentes. Un réentraînement produit une nouvelle version.

- Dans le ML Lab en mode expert, le jeu actuel est consultable en pages de quatorze jours, par catégorie. Dépenses variables, nombre d’achats, débits fixes et revenus proviennent des mêmes agrégats que le worker. Le profil de ce jeu décrit les fiches du jour, même lorsqu’une ancienne version est sélectionnée.
- Les erreurs par catégorie viennent des mêmes prévisions hors échantillon que les métriques globales. MAE et biais signé restent séparés entre validation et test. Chaque modèle est consultable indépendamment de celui qui a été retenu. Les valeurs sous les graphiques sont disponibles dans des tableaux accessibles au clavier.
- La courbe d’apprentissage de Ridge garde les mêmes dates de validation et place sa coupure d’entraînement à la première d’entre elles. Seules les origines dont la cible est arrivée à échéance sont disponibles. Chaque ajustement utilise une proportion différente des origines les plus récentes. Le jeu de test n’intervient ni dans la courbe ni dans les ablations.
- `stateBytes` mesure la taille de l’état du modèle en JSON compact UTF-8. `matrixBytes` additionne les tailles des matrices NumPy du journal et des caractéristiques. Le [script de profilage](experiments/lab_profile.py) mesure à part le pic d’allocations tracées par Python. Ces trois mesures ont des périmètres différents.

Le [Future Engine](FUTURE_ENGINE.md) et le [Decision Engine](DECISION_ENGINE.md) fonctionnent en TypeScript dans l’interface. Ils partagent les mêmes fiches avec le ML Lab, mais leurs simulations conditionnelles ne sont pas intégrées à la validation des prévisions financières. Les observations comportementales ne sont utilisées pour la charge horaire que lorsque le consentement est actif dans l’espace concerné.

## Reproduire sur Windows

Environnement de référence Windows x64, Node 24, Python 3.12. Les versions des paquets npm sont verrouillées et les versions Python épinglées. Lancer les commandes à la racine de l’archive neutre, dans PowerShell. Les deux commandes de téléchargement sont les seules étapes ML nécessitant Internet. La commande des poids E5 est facultative hors comparaison.

~~~powershell
npm ci
npm run check
npm test
npm run build
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r ml\requirements.txt
.\.venv\Scripts\python.exe ml\weights.py minilm e5
$env:OPENBLAS_NUM_THREADS = '1'
$env:OMP_NUM_THREADS = '1'
$env:PYTHONUTF8 = '1'
node experiments/nlp.mjs
node experiments/nlp.mjs test
.\.venv\Scripts\python.exe ml\compare_encoders.py
.\.venv\Scripts\python.exe experiments\compare.py
.\.venv\Scripts\python.exe experiments\lab_profile.py
node --experimental-strip-types experiments/future.mjs
.\.venv\Scripts\python.exe experiments\deadlines.py
.\.venv\Scripts\python.exe experiments\decisions.py
.\.venv\Scripts\python.exe tests\test_models.py -v
npm start
~~~

Dans un deuxième terminal, lancer successivement **npm run test:ui**, **npm run test:v2** et **node tests/restart.mjs**, avec Chrome disponible. Les parcours utilisent des contextes de test séparés. SHOTS peut désigner un dossier de captures temporaires hors dépôt. La suite V2 nécessite MiniLM et le moteur local. Les scripts compare, deadlines et decisions remplacent leurs fichiers de résultats synthétiques. Les scripts NLP et encodeurs affichent leur JSON. Les temps peuvent fluctuer. Ne pas remplacer un résultat de référence sans consigner sa configuration.

L’[exploration exécutable](experiments/atlas.ipynb) relit les sorties agrégées. Aucun notebook n’a besoin d’un relevé bancaire. Un changement de version de modèle ou de schéma doit expliciter le traitement des artefacts précédents et ajouter une régression dans les tests.
