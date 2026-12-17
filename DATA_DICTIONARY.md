# Dictionnaire des données

## Extension de l’espace V3

Le type [Space](src/v3/state.ts) enrichit la racine sans changer les fiches V1 et V2. Une sauvegarde antérieure ne possède pas encore cette extension. Les valeurs par défaut sont calculées selon le mode.

| Champ sous atlas | Unité ou type | Origine et durée de conservation |
| --- | --- | --- |
| schema, mode, ready | 3, demo ou perso, booléen | Cloisonnement et état de l’accueil guidé |
| spheres, language | 0 à 6 domaines distincts, fr ou en | Choix de l’utilisateur. La traduction couvre l’accueil principal et les commandes de navigation, partiellement. |
| name, color, eyes, quality, companion, reduce | Chaîne, hexadécimal, énumérations et booléens | Apparence et préférences. La voix choisie reste dans la session. |
| proactive, snoozed | Niveau et date civile | Priorisation locale. Une suspension pour aujourd’hui expire au changement de date. |
| keep, history | Booléen et liste de 30 couples maximum | Question soumise, réponse et date, uniquement avec accord. Aucun audio. |
| records | id de fiche, date de mise à jour, provenance et validation | Une modification conserve l’origine initiale. La suppression retire la trace. Les fiches reprises sans trace sont à vérifier. |
| imports | Lots datés et empreintes des lignes | L’empreinte FNV sert à détecter une modification pour l’annulation. Elle ne sert pas à authentifier les données. |
| decisions | Liste de snapshots | Choix, ensemble d’options, règles de préférence, motif, graine, horizon, flux connus, quantiles et résultat déclaré facultatif. |
| decisions[].actual | Date, solde en euros, heures hebdomadaires et texte | Constat saisi par la personne, modifiable et supprimable. Les écarts automatiques proviennent des opérations du compte. |

Le [jumeau personnel](src/v3/twin.ts) constitue une vue calculée. Un compte, une tâche ou une formation sont reliés aux fiches par leurs identifiants. Le statut de validation porte sur la saisie. Les probabilités de réalisation sont des estimations séparées. Pour chaque tranche horaire, avec k tâches terminées sur n déclarations, la moyenne de la loi Beta(k+1, n−k+1) vaut (k+1)/(n+2). L’interface montre la dispersion à partir de huit observations et ne confond pas cette valeur avec un effet causal. Le calcul est refait à chaque modification lorsque le consentement est actif.

## Persistance dans le navigateur

La base atlas-v3 utilise le magasin espaces. Les clés demo et perso ne sont jamais jointes. Les dates civiles sont au format AAAA-MM-JJ. Les heures sont locales. Les montants sont exprimés en euros et les durées en minutes sauf indication explicite.

| Champ | Type | Rôle |
|---|---|---|
| version, mode, stamp | 1, enum, nombre | Contrat des fiches, espace propriétaire, contrôle des écritures concurrentes |
| rows | liste de fiches | id, kind, title et champs autorisés dans [schema.ts](src/schema.ts) |
| lab.schema, lab.mode | 2, enum | Extension facultative de la V2 et seconde vérification de l’espace |
| lab.cv | objet | Texte du CV validé, projets, lieu, disponibilités, contrat, années pertinentes ou null |
| lab.weights | huit nombres de 0 à 100 | Poids des critères de carrière |
| lab.obs, lab.consent | liste, booléen | Durées et reports volontairement enregistrés, autorisation locale |
| lab.runs | jusqu’à 8 versions | État financier, modèle retenu, origine, métriques par pli, paramètres, prédictions, empreinte de fraîcheur et date de calcul |
| lab.behaviors | jusqu’à 8 versions | Coefficients des modèles de comportement retenus, métriques et statistiques |
| lab.normal | liste d’identifiants | Transactions ou jours reconnus comme normaux |
| lab.annotations | liste de dates et motifs | Injections de la démo, exclues de l’entraînement |
| lab.expert | booléen | Détails d’analyse supplémentaires |

Les pièces jointes restent dans les fiches V1. Le PDF de la page CV est lu temporairement, le brouillon reste en mémoire tant qu’il n’est pas validé. Les sauvegardes JSON contiennent des données sensibles. Le CSV des fiches omet les pièces jointes et l’extension ML. Les rapports locaux contiennent des agrégats potentiellement identifiants. Les imports JSON ignorent les registres de modèles.

## Séries financières

Les flux sont développés aux dates prévues par [money.ts](src/money.ts). Le solde au jour courant inclut les comptes, les revenus, les débits et les transferts internes. Les virements ne sont jamais une dépense à prédire. L’historique commence au premier débit variable observé, plafonné à 2 200 jours. À froid, une seule ligne nulle représente la date courante.

Ordre des neuf catégories · Alimentation, Logement, Transport, Abonnement, Loisirs, Santé, Études, Salaire, Autre. Une catégorie inconnue rejoint Autre. Pour K catégories, les indices commencent à zéro.

| Matrice | Dimension | Contenu |
|---|---|---|
| daily | N × (2K+2) | K montants des débits variables, K nombres de débits, somme des débits fixes, somme des revenus |
| variable | N | Revenus ponctuels non fixes, utilisés uniquement si le scénario le demande |
| future | 90 × (K+1) | Débits saisis par catégorie et encaissements connus de demain à J90 |
| cash, food, risk | scalaires | Solde cumulé, budget alimentaire quotidien et seuil de solde égal à zéro |
| X | origine × catégorie × (16+K) | Calendrier, moyennes 7/14/30, variance 30, volatilité 14, tendance sur deux semaines, même jour de semaine, fréquence, débits fixes et revenus passés, catégorie indicatrice |
| y | origine × catégorie | Somme variable entre l’origine et la fin exclusive de l’horizon |

Les heures, noms de commerçants, justificatifs et numéros de compte n’ont pas d’utilité dans ces matrices. Les intervenants en carrière et les tâches ne sont jamais des variables de prévision de dépenses.

## Carrière, temps et comportement

- Evidence conserve la forme canonique skill, le statut level, la citation quote, le fragment token et les positions start inclus, end exclu en unités de chaîne JavaScript. Le texte peut contenir des coordonnées. Les passages choisis partent uniquement au processus local.
- Week contient slots sous forme de paires de minutes depuis aujourd’hui à minuit, borne supérieure exclue. Les tâches sont identifiées par id avec durée restante, priorité pondérée, échéance due, parents, caractère impératif hard et bornes des créneaux existants. Un délai négatif indique une date passée. La fin de semaine est à 10 080 min.
- Observation contient date, heure entière 0–23, group, estimate et actual de 1 à 1 440 min, postponed et interruptions de 0 à 100, finished booléen. La date de calcul exclut les déclarations futures. Supprimer une observation retire les versions apprises de cette famille.
- Decision contient heures hebdomadaires, taux net, trajet, achat immédiat, budget repas, report de versement et annulation en pourcentage, heures réservées, réduction des semaines 3 et 4, activation des revenus irréguliers. Les percentiles sont rangés P10, P25, P50, P75 et P90. Les probabilités retournées sont entre 0 et 1.

## Générateur de démonstration

[synthetic.ts](src/ml/synthetic.ts) complète les structures V1. Une suite congruentielle sur 32 bits de graine 2741 détermine les valeurs. À jour d’ancrage constant, les séries et les déclarations sont identiques. Les UUID restent aléatoires. Le jeu du banc est ancré au 16 décembre 2026.

548 jours, achats alimentaires fréquents avec effet week-end, modération en fin de mois et niveau relevé pendant les 155 derniers jours. Déplacements, sorties, fournitures, tutorat, bourse, logement, remplacements irréguliers et hausse d’un forfait. Réparations annotées à J−462, −302, −176, −77 et −6. Une observation comportementale tous les trois jours. Les ratios de durée dépendent de la catégorie et des interruptions. Les reports dépendent de l’horaire. Les examens changent le taux de réalisation. Offres, refus, séances et activités historiques complètent la semaine active.

Il s’agit de mécanismes programmés. Ils ne représentent ni une population ni le comportement d’une personne réelle. La fonction refuse un espace personnel. Les données existantes de démo ne sont remplacées qu’après confirmation dans Réglages.
