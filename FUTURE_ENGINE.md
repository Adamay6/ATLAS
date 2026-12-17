# Future Engine

ATLAS compare des futurs conditionnels. Pour chaque option, il calcule les conséquences comptables des montants saisis et vérifie si le travail proposé trouve sa place dans l’agenda. Les résultats décrivent ces hypothèses. Une corrélation entre emploi, dépenses ou notes ne permet pas de déduire une cause. Le moteur ne prédit ni les résultats scolaires ni le bien-être.

## Utilisation

Dans la démonstration, demander à NOVA « Est-ce que je devrais accepter ce travail ? ». Vérifier le salaire net, les frais, le trajet et l’objectif de temps d’étude, puis comparer les horizons. Un scénario peut regrouper une formation, une baisse de loyer et un ordinateur. Pour cela, augmenter les heures d’étude, saisir une variation négative de frais mensuels et ajouter le prix de l’achat initial. Chaque option décrit un changement complet par rapport à la situation observée.

L’appel local est `compare(d, initialChoices(d), { months: 3, priorities: priorities(d) })`. Les fonctions sont exportées dans [future.ts](src/v3/future.ts). Le calcul est indépendant du service Python, de la connexion réseau et des entraînements antérieurs. Les prévisions supervisées du ML Lab et son simulateur V2 restent accessibles séparément.

## Calendrier des flux

| Entrée de Choice | Unité et traitement |
|---|---|
| hours, rate | Heures par semaine et euros nets par heure. Salaire mensuel = heures × taux × 52 / 12. |
| commute, study | Trajet aller-retour total et objectif de travail universitaire en heures par semaine. |
| weeklyCost | Euros supplémentaires par semaine, convertis sur 52 / 12 semaines et répartis chaque jour du cycle. |
| monthlyIncome, monthlyCost | Variations en euros par mois. Les revenus arrivent à terme échu, les frais au premier jour du cycle. Une valeur négative indique une diminution. |
| purchase | Achat ponctuel en euros à J+1. |
| pattern | Plages autorisées par le profil, soirs dès 17 h ou week-end seulement. |

Le départ est le solde de tous les comptes à la clôture du jour choisi. Le moteur réemploie le journal et les récurrences V2, neutralise les virements internes et ajoute les flux à date connue jusqu’à l’horizon, y compris au-delà de 90 jours. Les échéances mensuelles reprennent le quantième initial, plafonné au dernier jour valide. Les calculs de trajectoires utilisent des centimes.

Une dépense marquée fixe dans le passé reste historique sauf si une récurrence ou une échéance future est enregistrée. Les aides, impôts, pertes d’autres revenus et frais induits ne sont pris en compte que s’ils figurent dans les flux ou les variations saisies. Les baisses de dépense supposent une économie réalisable. Vérifier le poste concerné avant de décider.

## Distribution conditionnelle

[book.ts](src/v3/book.ts) constitue au plus 26 semaines complètes de paniers quotidiens de dépenses et d’entrées irrégulières. Un panier conserve les couples montant-catégorie des deux sens. Jours sans saisie et jours sans mouvement valent tous deux zéro. Le calcul demande une première dépense variable remontant à au moins 28 jours de calendrier inclusifs, au moins 8 dates actives et une dépense dans les 28 derniers jours. À défaut, seule une projection mécanique des flux connus et du budget repas apparaît. Le risque et la probabilité d’atteindre la cible restent absents.

1. Chaque trajectoire tire avec remise une semaine de l’historique, alignée sur le jour de semaine de demain, puis répète l’opération tous les sept jours. Les dépendances à l’intérieur de la semaine sont préservées. Les ruptures de régime, une saisonnalité annuelle, les événements inédits et la dépendance entre semaines demeurent hors modèle.
2. Les mouvements variables futurs déjà saisis servent de plancher par date, sens et catégorie. Seul l’excédent échantillonné les complète. Les flux fixes s’ajoutent intégralement.
3. Tous les scénarios reçoivent les mêmes tirages. Les variations contractuelles sont déterministes, ce qui explique des bandes parallèles et un gain identique d’un tirage à l’autre. Changer une option ne modifie pas les chocs des autres. Le générateur pseudo-aléatoire reprend la fonction V2, graine 2741 et 400 trajectoires par défaut.
4. Les quantiles interpolés P10, P50 et P90 sont ponctuels, calculés chaque jour. La bande centrale ne garantit aucune couverture sur l’ensemble de la trajectoire. Les moyennes cumulées des revenus et des coûts ne se réconcilient pas nécessairement avec un solde médian.

Le champ `gain` mesure la différence de médianes finales avec la première option. `extraIncome` et `extraCost` mesurent les cumuls propres à l’hypothèse. `risk` est la fraction des tirages avec au moins une clôture quotidienne future sous zéro, même si le solde redevient positif. `goalChance` est la fraction atteignant la cible à l’horizon. L’absence de cas négatif dans les tirages ne garantit pas l’absence de risque réel.

La sensibilité présente la variation en euros du solde médian final pour un seul changement à la fois. Les chocs portent sur les dépenses variables simulées (+10 %), les entrées irrégulières simulées (suppression), les charges mensuelles (+25 €) et la rémunération horaire (−10 % lorsqu’elle s’applique). Les montants connus restent fixes lors des chocs sur les flux irréguliers. Les écarts ne sont pas des probabilités.

## Suivi et validation

Après sauvegarde, `observe(d, outcome)` compare le solde du journal à la médiane archivée du même jour. Le suivi attend une nouvelle opération datée après le départ, autre qu’un virement, dans l’horizon et au plus tard aujourd’hui. Les identifiants des opérations déjà planifiées ne déclenchent pas ce suivi. Un journal incomplet ou des récurrences corrigées peuvent déplacer le solde reconstitué. L’écart mesure la différence avec les données saisies et ne valide pas les options non choisies.

- `node --experimental-strip-types --test tests/future.test.mjs` vérifie calendrier, taux, combinaisons, contraintes, reproductibilité, données manquantes, consentement et suivi.
- `node --experimental-strip-types experiments/future.mjs` régénère [future.json](experiments/future.json) sur les données synthétiques datées du 17 décembre 2026. Le script retire les opérations ponctuelles postérieures à chaque origine historique et garde les récurrences connues. Il mesure aussi 30 appels après échauffement par horizon, hors rendu.

Sur les douze fenêtres mensuelles consécutives du cas synthétique, la médiane finale présente une erreur absolue moyenne de 105,14 €. Huit soldes sur douze tombent entre P10 et P90. Cette couverture observée, inférieure à 80 %, illustre les limites du rééchantillonnage sur un historique court. Elle ne s’étend pas aux données personnelles. Le classement et les contraintes sont détaillés dans [Decision Engine](DECISION_ENGINE.md).
