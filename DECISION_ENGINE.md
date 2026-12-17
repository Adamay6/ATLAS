# Decision Engine

Le moteur propose un compromis parmi les scénarios fournis. Le choix reste à la personne. Le calcul seul ne modifie ni le calendrier, ni les tâches, ni les comptes. Les définitions financières et les limites des probabilités sont décrites dans [Future Engine](FUTURE_ENGINE.md).

## Temps réellement disponible

[week.ts](src/v3/week.ts) vérifie les sept jours qui suivent la date de départ. Le revenu simulé suppose ensuite la reconduction du contrat. Vérifier chaque semaine ultérieure, surtout pendant les examens.

1. Les plages autorisées du profil sont découpées par les occupations de l’agenda, les examens, les séances, blocs, pauses, repas et déplacements. Le planificateur V2 réserve les tâches non terminées dues dans la semaine ou sans date, en respectant les dépendances. Les tâches en retard et dues aujourd’hui sont reportées dans cette charge. La copie de calcul donne priorité aux échéances à venir.
2. Avec consentement, le moteur majore la durée estimée d’une tâche par le rapport médian entre durée constatée et prévue, par domaine. Il faut huit observations terminées du même espace au plus tard au départ. Le facteur reste entre 1 et 2. Il s’agit d’une marge de planification prudente. Aucune observation n’est collectée ici.
3. Le moteur explore les ensembles de jours possibles, au plus 127. Il retient la plus grande fenêtre continue par jour compatible avec la politique d’horaires. Il cherche à placer le maximum d’heures, puis à réduire le nombre de journées travaillées. Le trajet hebdomadaire est réparti entre les services et réservé de part et d’autre. Les horaires affichés indiquent le temps payé.
4. Le calcul suppose au plus un service par jour, deux heures minimum sauf si le volume demandé est inférieur, huit heures maximum. Ce sont des conventions de recherche et non des règles de droit. Les tâches universitaires et blocs réservés comptent vers l’objectif d’étude. Des séances supplémentaires, découpées selon le profil, complètent ce volume si possible. Le temps libre correspond uniquement au reliquat des plages ouvertes.

Le calcul réserve les tâches avant de chercher les horaires de travail. Un échec indique que cette organisation n’a pas trouvé de placement. Une autre répartition des tâches ou des services fractionnés pourrait convenir. L’optimiseur CP-SAT V2 reste un outil distinct. Aucun horaire employeur imposé à la minute n’est présumé connu.

## Contraintes et choix

[decision.ts](src/v3/decision.ts) considère le premier scénario comme référence des écarts. La cible initiale additionne le solde du jour et le reliquat du premier objectif financier inachevé en euros par ordre d’échéance. Sans objectif elle conserve le solde initial. L’évaluation se fait au terme choisi. La date de l’objectif doit donc être rapprochée de cet horizon par la personne.

- Une option est écartée pour tâche impossible à placer, travail ou étude sans créneau, réserve de temps insuffisante, risque supérieur au seuil, ou baisse supérieure au montant total moyen du flux. Par défaut, la réserve est de 10 h et le risque toléré de 10 %. Les préférences sont modifiables.
- Une donnée essentielle manquante suspend le conseil. Cela inclut un compte absent, un historique insuffisant, une semaine sans engagement à vérifier et un taux horaire nul pour un travail proposé. Les montants restent explorables sous hypothèses. Les probabilités insuffisamment documentées sont absentes.
- Parmi les choix admissibles, une option domine une autre si elle fait au moins aussi bien sur le solde médian, le temps libre, les études, le risque de découvert et la probabilité d’atteindre la cible, avec au moins une amélioration stricte. La frontière de Pareto ne concerne que les options comparées.
- La priorité financière maximise la médiane finale. La priorité temps maximise les heures libres. Le mode équilibre combine 50 % de fréquence d’atteinte de la cible, 30 % de temps libre rapporté au maximum admissible de la frontière (dénominateur minimal de 1 h) et 20 % de fréquence d’absence de découvert. Ces poids sont une convention explicite, sans apprentissage psychologique. Les égalités sont départagées par le risque le plus bas, le temps libre, le solde, puis l’identifiant.

## Exemple reproductible

La [mesure synthétique](experiments/future.json) du 17 décembre 2026 utilise 400 tirages appariés et trois mois de projection. Le solde initial vaut 2 682,44 € et la cible 3 082,44 €. Les deux offres supposent 11,50 € nets par heure, 12 h d’étude par semaine, des horaires flexibles et des coûts de trajet et de repas déjà inclus dans les frais.

| Option | Frais par semaine | Trajet par semaine | Gain médian sur trois mois | Temps libre la semaine suivante |
|---|---:|---:|---:|---:|
| Situation actuelle | 0 € | 0 h | 0 € | 36,67 h |
| Accepter 20 h | 28 € | 3 h | 2 626 € | 13,67 h |
| Négocier 12 h | 18 € | 2 h | 1 560 € | 22,50 h |

Les deux offres atteignent la cible dans les 400 tirages de cet exemple. Le mode équilibre privilégie donc la négociation à 12 h, qui garde plus de temps disponible. La priorité argent préfère 20 h. La priorité temps conserve la situation actuelle. Il reste à confirmer que l’employeur accepte la négociation et les créneaux proposés. Ces résultats changent avec les données, la date et les hypothèses.
