# Calculs Standard et extensions V2

Les calculs historiques restent accessibles en mode Standard. Les règles d’extraction isolent désormais les négations et les ambiguïtés reconnues et gardent les citations. Les modèles directs, l’analyse multidimensionnelle, le solveur CP-SAT, les hypothèses de simulation et le front de Pareto sont détaillés dans [MODEL_CARDS.md](../MODEL_CARDS.md).

## Soldes et projections

Le solde agrégé additionne les soldes initiaux et les flux réalisés jusqu’au jour courant inclus. Un virement déplace une somme entre deux comptes et a un effet nul sur le total. Les récurrences hebdomadaires ajoutent sept jours. Les échéances mensuelles conservent le jour d’origine et utilisent le dernier jour d’un mois plus court. Les modifier recalcule la série complète. Pour conserver le passé, clôturer une ancienne série et en ouvrir une nouvelle.

Le reste à vivre est le solde courant augmenté des flux nets encore programmés dans le mois, diminué des réserves mensuelles d’épargne. Chaque réserve est plafonnée au montant restant à atteindre. Le montant quotidien divise cette valeur par le nombre de jours calendaires jusqu’à la fin du mois, aujourd’hui inclus. La réserve et les progrès d’un objectif sont déclaratifs. Éviter de réserver une somme déjà déduite via une opération.

Pour chaque horizon de 7, 30 ou 90 jours, le calcul ajoute les flux prévus au solde et retranche deux postes.

1. L’enveloppe alimentaire journalière multipliée par l’horizon, diminuée des achats alimentaires déjà planifiés sans descendre sous zéro.
2. Le rythme observé des débits variables hors alimentation, multiplié par l’horizon. L’observation porte sur 90 jours maximum, du premier débit retenu à aujourd’hui. Elle requiert au moins six débits sur quatorze jours civils ou plus. En deçà, la projection indique qu’elle omet cette composante.

La projection est conditionnelle à la stabilité des dépenses et à la qualité de saisie. Elle peut surestimer les dépenses si un achat futur déjà saisi remplace une dépense variable habituelle. Les comptes d’épargne sont inclus dans le solde global. Les montants utilisent des nombres JavaScript et sont arrondis aux centimes aux étapes monétaires principales. L’application vise un suivi personnel.

## Anomalies et dédoublonnage

Un débit ponctuel est comparé aux débits ponctuels de la même catégorie, antérieurs à sa date. À partir de six antécédents, le seuil est la médiane augmentée du plus grand de ces termes.

- 4,4478 × médiane des écarts absolus à la médiane
- 75 % de la médiane
- 5 €

Le plancher limite les fausses alertes lorsque les montants se répètent. Le signal appelle à vérifier une écriture. Les seuils restent heuristiques.

L’empreinte d’un doublon associe compte, date, libellé normalisé, montant et sens. Elle détecte aussi les doublons internes au fichier et les récurrences identiques. Deux achats réellement identiques peuvent être confondus. La saisie manuelle autorise la confirmation explicite d’un doublon. La catégorisation utilise des mots-clés modifiables dans le code et peut être corrigée dans la fiche.

## Simulation « Et si… »

Le brut hebdomadaire est la somme des produits heures × taux pour l’emploi et le tutorat. Le net estimé applique un pourcentage libre, initialisé à 78 % comme hypothèse d’essai. Ce paramètre ne reproduit aucun barème de cotisations. Le montant hebdomadaire disponible en plus vaut le net estimé moins les frais supplémentaires et sept fois l’écart alimentaire quotidien.

L’écart cumulé après N jours est cet impact hebdomadaire multiplié par N/7. Le lissage ne tient pas compte des dates de paie ou du nombre réel de dimanches dans une période. Passer de 9 à 12 € de nourriture sans autre changement représente 270 € supplémentaires sur 90 jours. Les simulations n’alimentent aucun solde réel.

Pour une épargne supplémentaire cible sur 30 jours, on ramène la cible à 7 jours, ajoute les frais et l’écart alimentaire, retranche le tutorat net et divise par le taux net de l’emploi. L’affichage arrondit vers le haut au dixième d’heure et s’arrête à zéro. Un taux nul rend la division indisponible.

L’analyse de temps compare la charge à la marge théorique sur sept jours après le travail proposé. Les pauses entre les nouveaux blocs peuvent réduire cette marge. Une seconde passe réserve un service continu, le trajet aller et le retour, puis relance le planificateur et signale les recouvrements. Le tutorat non daté reste inclus dans le volume global. Les horaires s’étendant au-delà de minuit doivent être décomposés manuellement.

## Planification

Les disponibilités du profil forment les intervalles initiaux. Pour la journée en cours, la borne de départ est arrondie aux cinq minutes suivantes. Le planificateur soustrait repos, événements, examens, séances et blocs fixes avec trajets et pauses.

La priorité est la somme de 20 × (4 − niveau), du maximum entre 0 et (24 − 4 × jours restants), et de la durée en heures plafonnée à 6. Les prérequis et sous-tâches sont traités avant leur parent. L’algorithme glouton cherche le premier créneau compatible, fractionne les tâches selon le plafond du profil et insère des pauses. Une partie de moins de 15 minutes est utilisée uniquement pour finir une tâche. Les tâches en retard peuvent être replanifiées dès aujourd’hui.

Les blocs existants sont conservés et déduits de la durée à réserver. Des créneaux modifiés à la main doivent être revérifiés, notamment en cas de changement d’échéance. L’algorithme ne garantit pas un optimum global. La proposition indique les prérequis manquants et le temps non placé avant validation. Les projets totalisent des sessions réellement enregistrées par le minuteur ou saisies manuellement.

## Université

Moyenne d’une UE = somme des notes connues multipliées par leurs coefficients, divisée par la somme des coefficients connus. Un zéro compte. Une note vide reste inconnue. La moyenne nécessaire sur les évaluations restantes est la différence entre les points ciblés et les points acquis, divisée par le poids restant. Une valeur supérieure à 20 signale une cible hors de portée dans cette configuration.

La moyenne du semestre pondère les moyennes disponibles par les coefficients des UE. Les ECTS sont indépendants des coefficients. Une validation complète suppose toutes les notes renseignées. Sans compensation, chaque UE doit atteindre le seuil. Avec compensation, toutes doivent respecter le plancher et le semestre doit atteindre le seuil. Les ECTS affichés sont indicatifs. Les règles particulières de jury, les absences, les rattrapages et la compensation annuelle ne sont pas modélisés. Les curseurs utilisent une copie temporaire des notes manquantes.

## Candidatures

Le moteur normalise les accents et la casse, repère les compétences dans un lexique complété par le profil et gère quelques synonymes. Le score exprime la part des compétences détectées également déclarées dans le profil. Aucune correspondance détectable donne un score indéterminé. Le message proposé est assemblé localement à partir des informations saisies. Vérifier son contenu, les négations, le niveau et les critères obligatoires avant toute utilisation.

Le classement attribue 70 % du score lexical et jusqu’à 30 points de relance. Chaque jour restant retire 5 points au bonus jusqu’à zéro. Les dossiers conclus sont écartés de la recommandation. Les taux utilisent les dossiers sortis du statut de préparation. Une réponse est déduite d’une date ou d’un statut avancé. Les entretiens utilisent aussi les étapes enregistrées. Seuls les dossiers avec dates de dépôt et de première réponse contribuent au délai moyen.

## Sport et objectifs

La moyenne glissante utilise jusqu’à sept mesures consécutives. La recommandation de tendance compare deux groupes de sept pesées indépendamment de leur espacement. Le volume d’exercice multiplie séries, répétitions et charge. L’allure divise la durée par la distance. Ces indicateurs dépendent des conditions de mesure.

L’énergie alimentaire additionne 4 kcal par gramme de protéines et glucides et 9 par gramme de lipides. L’utilisateur renseigne la composition pour chaque repas. Les fibres, polyols et autres sources d’énergie ne sont pas intégrés. Le coût par gramme de protéines divise le coût par les grammes déclarés, avec une valeur indisponible si le dénominateur est nul.

Chaque objectif contribue à poids égal à la progression globale, avec un plafond de 100 %. Une alerte signale un objectif inachevé à moins de 15 jours de son échéance ou présentant plus de 10 points de retard par rapport à une trajectoire linéaire. Ce repère est une aide à la réévaluation.
