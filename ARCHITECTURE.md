# Architecture d’ATLAS V3

## Du besoin au choix

Le problème de référence demande de comparer des emplois dont les horaires ne sont pas encore fixés. Une réponse exploitable doit réunir le calendrier, le budget, l’incertitude et les préférences tout en laissant l’utilisateur modifier un seul chiffre. Le calcul principal s’exécute dans le navigateur. Les entraînements, l’encodage sémantique, la programmation par contraintes et la voix passent par un processus séparé.

~~~mermaid
flowchart TD
  U[Accueil, clavier, dictée] --> I[Interprétation locale]
  S[(IndexedDB)] <--> A[App et transactions]
  A --> T[Mémoire temporelle]
  T --> I
  I --> P[Planning, objectifs, carrière]
  I --> F[Futurs]
  T --> W[Calendrier et tâches]
  T --> B[Flux et paniers historiques]
  W --> F
  B --> F
  F --> D[Contraintes, Pareto et préférences]
  D --> C[Comparaison interactive]
  C -->|choix explicite| A
  A --> L[ML Lab]
  L --> N[Serveur Node local]
  N --> X[Processus Python par calcul]
  X --> L
  L -->|version contrôlée| A
  R[ICS, CSV, PDF et texte] --> V[Prévisualisation]
  V -->|validation| A
~~~

## Carte des modules

| Contrat | Point d’entrée | Invariant |
| --- | --- | --- |
| Navigation et persistance | [App](src/App.tsx), [ui](src/ui.tsx) | Un seul espace actif. Toute écriture vérifie la révision précédente. |
| Scène et voix | [Studio](src/v3/Studio.tsx), [NOVA](COMPANION_SYSTEM.md), [voix](VOICE.md) | La prise de son requiert un geste. La navigation annule les échanges audio. |
| Fiches | [schéma](src/schema.ts), [import et restauration](src/io.ts), [état V3](src/v3/state.ts) | Références, types, mode, choix et extensions vérifiés avant remplacement. |
| Acquisition | [connecteurs](src/v3/connectors.ts), [interface](src/v3/Imports.tsx) | Calcul d’un aperçu. Application atomique des lignes retenues et de leur origine. |
| Mémoire | [projection](src/v3/twin.ts), [inspection](src/v3/Memory.tsx) | Relations reconstruites depuis les identifiants. Les prédictions périmées sont écartées de la synthèse. |
| Dialogue | [interpréteur](src/v3/conversation.ts) | L’interpréteur produit une intention et des valeurs. Le code sélectionne des fonctions autorisées en lecture. |
| Budget et temps | [argent](src/money.ts), [planning](src/planning.ts), [semaine](src/v3/week.ts) | Dates civiles, flux dédoublonnés et créneaux réservés. |
| Futurs et arbitrage | [comptabilité](src/v3/book.ts), [trajectoires](src/v3/future.ts), [décision](src/v3/decision.ts), [vue](src/v3/Paths.tsx) | Hypothèses et résultats enregistrés uniquement après confirmation. |
| Moteurs spécialisés | [contrat TypeScript](src/ml/data.ts), [pont](ml/bridge.mjs), [worker](ml/worker.py) | Lancement sans shell, JSON local, opérations autorisées, durée et volume bornés. |

## Décisions d’architecture

- L’application V2 possède déjà des tests de bout en bout, un modèle de fiches stable et une chaîne de compilation qui livre une page autonome. Réutiliser React et esbuild conserve le démarrage sans environnement de développement. Le manifeste, les polices embarquées et le cache servent l’interface hors ligne.
- Le stockage v3 est une nouvelle origine sur le port 4183 et une nouvelle base. La migration est volontaire. Une écriture remplace l’objet de l’espace en entier. C’est simple à vérifier, mais le coût augmente avec les pièces jointes et les longues séries. Un second onglet obsolète doit exporter sa copie et recharger.
- Le graphe associe des objets déjà reliés, par exemple un compte et ses opérations, un projet et ses tâches. Chaque relation peut être suivie dans Mémoire. Il n’y a ni inférence de relations privées ni index distant. Les contrôles de validation sont qualitatifs. Les incertitudes chiffrées sont réservées aux estimations pour lesquelles le calcul existe.
- Le point d’extension `Interpreter.parse` peut être remplacé par un modèle local. Le moteur livré normalise le français, extrait les heures, coûts, horizons et préférences, et maintient les paramètres de l’échange précédent. Un document importé ne sert jamais de commande. Un fournisseur futur devra valider ses sorties, demander un consentement distinct et préserver la liste fermée d’outils.
- Le rééchantillonnage et les affectations courtes sont calculés dans la vue avec mémorisation. Les calculs Python isolés ne bloquent pas le rendu React. Le coût de chargement à froid est réel, surtout pour Vosk. Aucun processus Python partagé ne conserve le contexte entre espaces.
- Les effets financiers proviennent des hypothèses saisies. Les observations de durée modulent la charge avec accord. Les prévisions supervisées restent séparées du bootstrap afin d’éviter de compter deux fois les mêmes variations historiques.

## Versions et vérification

Le poste de validation utilise Windows x64, Node 24.12, Python 3.12.14 et Chrome. Le verrou npm fixe React 19.3.1, TypeScript 5.9.3, esbuild 0.25.12 et Playwright Core 1.66.0. Les versions Python sont dans [requirements](ml/requirements.txt) et [voice-requirements](ml/voice-requirements.txt). Le chargement de ces versions a été contrôlé par les tests et par `pip check`. Les composants Python de V2 restent épinglés pour pouvoir comparer les résultats.

La [documentation React](https://react.dev/versions) et le [cycle de maintenance Node](https://nodejs.org/en/about/previous-releases) servent de références pour les mises à niveau. Les coupures temporelles sont spécifiques aux horizons financiers. Le [principe de validation temporelle](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) et le [solveur CP-SAT](https://developers.google.com/optimization/cp/cp_solver) précisent les concepts sous-jacents. La partie calendrier couvre un sous-ensemble de [iCalendar](https://www.rfc-editor.org/rfc/rfc5545). Les limites et les alternatives de rendu et de voix figurent dans les documents spécialisés.

Pour ajouter une intention, commencer par un test de question et de clarification, étendre le type de commande, brancher une fonction pure et vérifier une entrée absente. Pour une nouvelle modalité d’import, fournir d’abord un aperçu, des erreurs typées et une empreinte de dédoublonnage, puis réutiliser le circuit de consentement. Voir [Contribuer](CONTRIBUTING.md).
