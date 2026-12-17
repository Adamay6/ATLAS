# Fiches des modèles et règles d’activation

## Niveaux

0 · règles déterministes avec historique insuffisant. 1 · agrégats descriptifs ou règle de référence conservée. 2 · modèle simple ou candidats effectivement évalués. 3 · modèle personnalisé plus avancé retenu en validation. Les niveaux ne sont ni des notes de confiance ni un objectif à atteindre. L’absence de gain maintient la méthode de référence.

## Finance directe 2.0

**Cible** · dépenses variables cumulées par catégorie à 7, 30 et 90 jours, agrégées pour sélectionner une famille par horizon. Les soldes ajoutent les encaissements connus et déduisent les paiements certains. La cible repas inclut les repas saisis pour éviter une deuxième déduction. Les autres achats saisis à l’avance s’ajoutent aux dépenses variables projetées. Si l’un remplace une dépense habituelle, la projection peut la compter deux fois.

| Candidat | Paramètres | Garde-fou |
|---|---|---|
| V1 | Budget repas et moyenne sur les 90 derniers jours | 6 achats hors repas sur 14 jours au moins pour extrapoler hors repas |
| Saisonnier | Répétition des sept dernières dates par catégorie | Comparaison sur les mêmes plis que Ridge |
| Ridge | StandardScaler, α 15, sortie limitée aux valeurs positives | 30 jours de contexte, 20 jours d’origines historiques au minimum avant la première validation |
| GradientBoostingRegressor | scikit-learn, 28 arbres de profondeur 2, pas 0,09, 10 lignes par feuille, graine 2741 | Au moins 120 jours avant la première validation après retrait de l’horizon et 80 cases de dépenses non nulles avant validation |

Le seuil commun de cinq validations et quatre tests donne un minimum théorique de 120, 238 et 418 jours, respectivement, plus 28 jours actifs avant la première validation. Cette exigence fournit au moins quatre semaines avec achats et évite de comparer principalement des zéros. Les seuils de diversité et la marge de gain sont des choix d’ingénierie à éprouver, sans garantie statistique. Les journées absentes sont traitées comme sans transaction. Un import incomplet biaise les résultats.

La meilleure référence simple par MAE de validation est comparée à Ridge puis au boosting. Le changement exige plus de 2 % de gain et moins d’erreur sur au moins la moitié des origines. Une règle de moyenne ou de répétition affiche son nombre de jours, un modèle ajusté son nombre de lignes catégorie × origine. Les coefficients standardisés et les réductions d’impureté décrivent une sensibilité globale. Leur interprétation causale serait injustifiée. SHAP n’est pas calculé.

Le risque final est la fraction des résidus signés passés, réel moins estimé, excédant le solde prévu. Minimum huit résidus. Cette fréquence est grossière et conditionnelle à des flux fixes. Les bandes nécessitent cinq résidus arrivés à terme et ne couvrent pas les retards de paie. Voir la couverture réalisée dans [BENCHMARKS](BENCHMARKS.md).

### Diagnostics ajoutés au ML Lab V3

Le modèle financier conserve les candidats, hyperparamètres et règles de sélection de la famille 2.0. Les diagnostics complémentaires sont descriptifs. Une expérience d’ablation favorable ne suffit pas pour remplacer une méthode après avoir vu les résultats sur le même historique.

**Courbe Ridge.** Couper l’entraînement avant la première origine de validation. Parmi les origines dont la cible est déjà connue, garder les 25 %, 50 %, 75 % puis 100 % les plus récentes, arrondis au supérieur. Réajuster le scaler et Ridge pour chaque taille et mesurer la MAE du total en euros sur les origines d’apprentissage puis sur le même ensemble de validation. Les caractéristiques des dates de validation sont mises à jour avec les observations antérieures à chacune d’elles. Les paramètres restent figés dans ce diagnostic. Les écarts à la comparaison principale sont attendus, car celle-ci réajuste à chaque origine.

**Ablation.** Réentraîner à taille complète en retirant successivement les six variables calendaires, les huit statistiques des dépenses variables, le contexte des flux passés puis l’identité de catégorie. L’écart est la MAE réduite moins la MAE complète. Dans le [profil synthétique](experiments/lab_profile.json), retirer le calendrier à 30 jours dégrade la MAE de 6,31 €, alors qu’à 90 jours le retrait l’améliore de 178,24 €. Les huit origines sont peu nombreuses et les longues fenêtres se recouvrent. Ce contraste justifie de conserver les références simples dans le comparatif.

**Segments et calibration.** Pour chaque catégorie, le biais moyen est calculé dans le sens estimation moins observation. La somme des biais est le biais global. Les MAE par catégorie ne s’additionnent pas directement car les erreurs peuvent se compenser. Les tableaux d’origines permettent de vérifier chaque intervalle et les dates auxquelles sa calibration était impossible. Avec quatre origines de test, une seule erreur de couverture déplace la fréquence de 25 points lorsque les quatre intervalles sont présents.

**Coûts.** Le profilage s’effectue sur 548 jours synthétiques, un thread BLAS, dans un processus déjà lancé. Il chronomètre séparément cinq entraînements et vingt reprises intégrales des paramètres, tous horizons et détection de dérive compris. Le pic `tracemalloc` est recueilli sur un autre entraînement et exclut les allocations natives non tracées, le chargement initial et l’interface. Une règle sans paramètres appris contient seulement l’objet JSON vide.

### Surveillance

- Le seuil robuste d’une opération est la médiane augmentée du maximum entre 3 × 1,4826 × MAD, 75 % de la médiane et 5 €. Au moins six débits antérieurs de la catégorie.
- Isolation Forest, 60 arbres, contamination automatique, graine 2741. Apprentissage sur toutes les journées sauf les 30 dernières, dès 120 jours et 60 montants journaliers positifs tous postes confondus. Signaler un score de décision négatif. L’unité est la journée.
- Dérive si le cumul variable de la catégorie précédente est au moins 15 €, avec hausse supérieure à 30 % et d’au moins 20 € sur les 30 jours suivants. Hausse d’abonnement si deux paiements du même nom montent. Les échéanciers à montant fixe n’ont pas d’historique de leurs modifications.
- « C’est normal » masque localement une opération ou une journée. Le calcul des soldes et l’apprentissage restent inchangés.

## Langage FR/EN

[MiniLM multilingue](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2), licence Apache 2.0, vecteurs de 384 composantes, troncature à 128 tokens, version ONNX quantifiée AVX2. [Multilingual E5 small](https://huggingface.co/intfloat/multilingual-e5-small), licence MIT, vecteurs de 384 composantes, troncature à 512 tokens, variante quantifiée AVX512 VNNI. Préfixe query suivi de deux-points et d’une espace des deux côtés pour la similarité symétrique E5. Les variantes et les empreintes exactes figurent dans [weights.py](ml/weights.py). Le modèle de langue est figé. Les mesures du [banc de choix](experiments/encoders.json) utilisent des missions courtes. Le résultat varie sur d’autres CPU. Les fichiers de modèles ne sont pas redistribués dans l’archive source.

Le lexique extensible reste responsable des compétences. Les expressions contextuelles conservent le passage cité et l’offset. Pondération maximale par compétence sur les mentions répétées. Obligatoire 1, souhaité 0,6, facultatif 0,2, mention 0,4, incertain ou non requis 0. Le score lexical simple compte les compétences positives sans poids.

| Dimension | Poids initial | Mesure |
|---|---:|---|
| Compétences | 40 | Part pondérée des termes couverts |
| Missions | 16 | Cosinus borné entre 0 et 1 sur action explicite, sinon recouvrement lexical si possible |
| Expérience | 10 | Rapport années déclarées / demandées, plafonné à 1 |
| Formation | 8 | Rapport de niveaux académiques reconnus, plafonné à 1 |
| Disponibilité | 6 | Présence d’un marqueur commun |
| Lieu | 7 | Présence d’un marqueur commun |
| Contrat | 6 | Présence d’un marqueur commun |
| Objectif | 7 | Recouvrement du vocabulaire du métier visé |

Les dimensions inconnues sont exclues puis les poids disponibles renormalisés. Une compétence validée sans citation est explicitement distinguée d’une preuve du CV. La disponibilité, la formation et la mobilité restent des approximations lexicales. Le score ne prédit pas une embauche. L’analyse groupée utilise une similarité de Jaccard de 0,40 contre la première offre de chaque groupe et dépend de l’ordre des dossiers. Le gain mesure uniquement les offres à un seul manque technique.

## Habitudes 2.0

Journal volontaire. Les sessions peuvent être reprises manuellement. Aucun suivi hors application. Au moins 5 essais par tranche de 4 h, 8 tâches terminées pour le biais de catégorie, 10 jours observés pour la charge médiane. Ne pas assimiler cette médiane à la capacité maximale.

Apprentissage dès 60 essais sur 30 jours distincts et 42 jours d’étendue. Trois heures et trois durées différentes dans le train. Ces seuils visent à séparer les dates sans obtenir des plis vides. Partition 60/20/20 des journées et 8 exemples minimum par bloc pour chaque cible. Seul le début de la tâche est connu au moment de la prédiction. Variables log de la durée prévue, heure / 24, jour / 7, catégories présentes dans le train. Les interruptions et les reports déclarés après coup restent exclus des variables.

- Ridge α 4 estime le ratio des durées pour les tâches terminées. Ratio borné entre 0,3 et 4. MAE en minutes contre la durée saisie.
- Régression logistique C 2, maximum 500 itérations, au moins 6 exemples de chaque classe pour le train. Brier contre la fréquence du train. Le seuil 50 % est affiché pour la matrice de confusion. Aucune alerte automatique.
- Un gain d’au moins 2 % sur la validation autorise un réajustement sur les observations disponibles. Les deux cibles sont indépendantes. Les coefficients sont stockés avec les évaluations. La suggestion est modifiable et n’affecte le planning qu’après acceptation.

## CP-SAT et simulations

CP-SAT utilise des intervalles optionnels entiers et un choix de fenêtre par bloc. La durée totale est imposée quand une tâche est incluse. Quinze minutes minimum par bloc sauf petite tâche. Au plus un bloc supplémentaire au-delà du nombre minimal, ce qui borne le temps et peut exclure des découpages très fragmentés. Les blocs existants sont figés, leur durée est déduite. Les prérequis, temps de déplacement, repos et pauses sont stricts. Les horaires s’appliquent en minutes civiles locales.

L’objectif à maximiser vaut 120 000 × somme des priorités terminées, moins 4 × minutes de retard, 900 × nombre de blocs, les minutes entre début de fenêtre et début de bloc, la distance à l’heure préférée et 3 × le maximum de charge journalière. Le délai de démarrage sert d’approximation des temps morts. Priorité de base 4 moins le niveau saisi. Multiplicateurs études 3, examens 5, carrière et finances 3 selon la stratégie. Un seul worker, graine 2741, limite interactive de 0,75 unité déterministe et garde de 6 s. Une solution réalisable peut encore être améliorée. Une infaisabilité vaut pour le domaine de découpages et les contraintes effectivement configurés.

Monte-Carlo nécessite quatre semaines historiques et dix jours actifs. Entre 100 et 50 000 trajectoires. Rééchantillonnage conjoint de semaines alignées sur le jour de semaine de demain. Les dépenses exceptionnelles restent dans les blocs. Les revenus irréguliers sont facultatifs. Les chocs de disponibilité et de paie sont des hypothèses indiquées par la personne. Les comptes de travail supposent quatre versements hebdomadaires regroupés en une paie à J28. Les heures d’étude et la charge concernent la première semaine. Les durées utilisent un facteur empirique commun par trajectoire dès 10 tâches terminées. La surcharge représente un déficit global de temps réservé. Les scénarios ne prouvent pas la faisabilité d’un contrat à heure fixe. Utiliser aussi le contrôle « Et si… » et le planning.

Le front de Pareto traite le revenu, le temps d’étude et les heures libres en maximisation, le risque de découvert et le déficit cumulé maximal aux échéances en minimisation. Pas de pondération implicite. Comparaison exacte sur la grille discrète de deux heures, avec deux ordres d’affectation des fenêtres d’une heure. Les pauses, le sport et les occupations sont déjà soustraits. Les réservations d’heures relèvent d’une exploration de capacité. CP-SAT garde la responsabilité des prérequis et des échéances impératives par tâche.
