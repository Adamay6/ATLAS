# ATLAS V3 · Évaluations locales

Toutes les expériences utilisent des données fictives ou des exemples annotés. Les temps proviennent d’un poste Windows x64. La démonstration interactive est datée à sa première création. Les scripts fixent leurs dates. Une journée de décalage modifie les découpes et les événements de la semaine.

## Futurs conditionnels

[Script](experiments/future.mjs) · [Résultats complets et douze origines historiques](experiments/future.json)

`npm.cmd run bench:future` reproduit le calcul du 17 décembre 2026 avec Node 24.12, graine 2741. Les trois options partagent les mêmes 400 suites de semaines tirées. Les 30 répétitions par horizon suivent un échauffement.

| Horizon | Médiane | P95 |
| --- | ---: | ---: |
| 1 mois | 11,22 ms | 21,10 ms |
| 3 mois | 10,18 ms | 12,84 ms |
| 6 mois | 12,91 ms | 15,52 ms |
| 12 mois | 21,78 ms | 31,92 ms |

Le test rétrospectif à un mois retire les opérations ponctuelles postérieures à chaque départ. Les engagements récurrents inscrits sont supposés connus. La MAE du solde atteint **105,14 €**. Le résultat réel synthétique est entre les quantiles 10 et 90 dans **8 cas sur 12**. La couverture empirique de 66,7 % est inférieure aux 80 % nominaux. Ces douze points ne permettent pas une calibration fiable. Il n’existe pas de validation de cette bande à douze mois.

## Modèles financiers

[Profilage](experiments/lab_profile.py) · [Mesures, ablations et courbes](experiments/lab_profile.json)

`python experiments/lab_profile.py` dans l’environnement installé utilise 548 jours arrêtés au 16 décembre 2026. CPU, un thread BLAS, Python 3.12.14, NumPy 2.2.6, scikit-learn 1.7.2. Le test reste fermé pendant la sélection. Les MAE au test sont de **45,45 € à 7 jours pour V1**, **120,66 € à 30 jours pour Ridge**, **128,60 € à 90 jours pour V1**. Le choix simple est donc fréquent.

| Travail en processus chaud, trois horizons | Répétitions | Médiane | P95 |
| --- | ---: | ---: | ---: |
| Entraînement | 5 | 2 469,86 ms | 2 696,87 ms |
| Reprise, variables et signaux inclus | 20 | 160,62 ms | 176,07 ms |

Un entraînement isolé atteint 3 117 936 octets suivis par tracemalloc. Les matrices représentent 1 021 880 octets. Les valeurs ne s’additionnent pas. Les allocations natives non suivies, le navigateur, le lancement, les imports et le transport ne sont pas inclus.

**Contre-exemple visible dans le laboratoire.** Sur la démo créée le 17 décembre, à 30 jours, la validation favorise Ridge (65,56 € contre 80,26 €). Sur quatre origines de test, Ridge obtient 59,73 € contre 51,35 € pour V1. La référence simple reste affichée. Sélectionner à nouveau à partir du test invaliderait ce témoin. [Capture des mesures](docs/v3/models.png).

## Voix, langage et interface

[Protocole voix](VOICE.md) · [Bench voix](ml/voice_bench.py) · [Parcours de décision](tests/v3.mjs)

Sur huit questions lues par la voix Windows Julie, Vosk réalise une substitution en 57 mots normalisés. Les médianes de synthèse et de transcription sont de 126,5 ms et 2,73 s. Le processus Python a atteint 197,3 Mio de mémoire résidente. Une voix synthétique propre ne mesure pas la robustesse à la parole spontanée ou au bruit.

Le contrôle `node experiments/nlp.mjs test` reproduit le F1 micro de 0,972 pour les règles sur les 30 textes de test historiques. Les essais UI ont couvert les données fictives, les deux modes, la voix avec entrée simulée, les imports, l’optimisation et la mémoire des choix dans des profils Chrome temporaires. Aucun test utilisateur longitudinal n’a été réalisé.

---

## Archive ATLAS 2.0 · Bancs d’essai du 16 décembre 2026

**Conclusion.** Dans les cas annotés, les règles V2 réduisent fortement les faux positifs. À dates strictes, le solveur termine 40 tâches de plus sur 245. Sur cette trajectoire financière, la V1 reste difficile à battre. Aucune mesure ci-dessous ne provient d’un suivi personnel réel.

Les expériences sont reproductibles depuis la [notice technique](ML_ARCHITECTURE.md). Les mesures proviennent d’un poste Windows x64, CPU Intel famille 6 modèle 165, Node 24.12, Python 3.12.14. Horloges monotones, un passage sauf mention. Temps dans le processus, hors lancement, import des bibliothèques et transport. Ce sont des ordres de grandeur. Les données numériques sont fixées au 16 décembre 2026, la démonstration interactive se recale à sa création. Les identifiants de fiches ne participent pas aux caractéristiques.

## 1 · Extraction bilingue d’exigences

Le [moteur V1 conservé](tests/baseline-jobs.ts) et le [moteur V2](src/ml/language.ts) reçoivent le même profil Python. Les 12 exemples de [développement](experiments/nlp-dev.json) servent aux corrections. Les 30 autres [exemples annotés](experiments/nlp-test.json) servent au bilan final. Une observation est un ensemble de compétences positives par texte. Mesure micro, sans crédit partiel pour un synonyme non canonisé. Les compétences facultatives et les simples mentions positives comptent. Les négations et incertitudes sont exclues.

| Moteur | VP | FP | FN | Précision | Rappel | F1 | Textes exacts | Temps total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| V1 | 42 | 22 | 11 | 65,63 % | 79,25 % | 0,718 | 6/30 | 24,47 ms |
| V2 | 52 | 2 | 1 | 96,30 % | 98,11 % | 0,972 | 27/30 | 16,90 ms |

La V2 identifie explicitement 12 négations annotées sur 13. La V1 ne représente pas ce statut. Sur les 17 textes contenant un terme ambigu prédéfini, 16 ensembles sont exacts en V2 contre 4 en V1. Le cas de régression « C'est un poste Python. Docker non requis. Tableau de bord. » passe de 25 % à 100 % de couverture technique. Seul Python contribue.

[Erreurs finales détaillées](experiments/nlp-final.json) · oubli de NLP à l’indice 17, React et Docker détectés à tort aux indices 19 et 22. Conserver les règles V2. Échantillon construit par l’équipe de développement, sans seconde annotation indépendante. Le F1 ne mesure ni les six degrés d’exigence, ni la qualité du CV, ni la pertinence pour un recruteur.

### Choix du modèle de missions

[Protocole](ml/compare_encoders.py) et [sortie brute](experiments/encoders.json). Recherche du bon partenaire parmi 12 missions bilingues. Encodage local sur CPU, normalisation L2, cosinus, MRR moyenne de l’inverse du rang. Un seul sens de recherche. Ce jeu sert au choix de l’encodeur. La V1 n’a pas d’encodeur.

| Modèle quantifié | Top 1 | MRR | Chargement vérifié | Encodage du lot |
|---|---:|---:|---:|---:|
| E5 small | 10/12 | 0,903 | 3 362 ms | 222 ms |
| MiniLM multilingue | 11/12 | 0,944 | 3 054 ms | 217 ms |

Priorité à MiniLM sur ce poste. Une paire sépare les modèles. Les temps incluent les vérifications et varient avec les caches. La similarité intervient dans les missions, séparément de l’extraction. Le calcul lexical reste disponible hors moteur.

## 2 · Prévision directe des dépenses variables

[Résultats complets, dates et points](experiments/results.json). Une seule série de 548 jours, 515 actifs. Quatre familles réajustées sur les mêmes origines pour chaque horizon. Le domaine évalué est la somme des dépenses variables hors récurrences, transferts et débits fixes, par horizon en euros. Les encaissements futurs et les engagements déjà saisis sont ajoutés lors de la projection. Sans historique des dates de saisie, les performances rétrospectives du solde complet resteraient invérifiables.

8 origines de validation puis 4 de test, pas de 7 ou 14 jours. La dernière cible de validation se termine avant la première cible de test. Chaque modèle peut incorporer les nouvelles étiquettes devenues disponibles aux dates suivantes. La sélection est figée sur la validation. Les cibles à 30 et 90 jours se chevauchent au sein des blocs. Les quatre erreurs finales ne sont donc pas quatre expériences indépendantes.

| Jours | Méthode | MAE val. | MAE test | RMSE test | WAPE test | Couverture | Ajustement ms | Inférence ms |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 7 | **V1** | 48,47 | 45,45 | 62,14 | 27,78 % | 2/4 | 0,01 | 0,95 |
| 7 | Semaine | 80,75 | 58,50 | 69,76 | 35,76 % | 3/4 | 0,01 | 0,22 |
| 7 | Ridge | 50,33 | 49,61 | 66,67 | 30,33 % | 2/4 | 39,76 | 0,54 |
| 7 | Boosting | 47,96 | 43,72 | 60,91 | 26,72 % | 3/4 | 1 530,00 | 3,75 |
| 30 | V1 | 97,58 | 79,07 | 102,84 | 13,82 % | 3/4 | 0,01 | 0,85 |
| 30 | Semaine | 174,86 | 386,21 | 443,95 | 67,48 % | 2/4 | 0,01 | 0,34 |
| 30 | **Ridge** | 69,09 | 120,66 | 136,58 | 21,08 % | 3/4 | 34,28 | 0,51 |
| 30 | Boosting | 68,65 | 74,13 | 100,50 | 12,95 % | 3/4 | 1 420,79 | 4,71 |
| 90 | **V1** | 153,12 | 128,60 | 187,82 | 7,67 % | 3/4 | 0,02 | 1,41 |
| 90 | Semaine | 385,43 | 365,59 | 436,68 | 21,82 % | 4/4 | 0,02 | 0,76 |
| 90 | Ridge | 228,58 | 341,11 | 356,85 | 20,36 % | 2/4 | 43,60 | 0,73 |
| 90 | Boosting | 169,74 | 327,23 | 348,20 | 19,53 % | 2/4 | 856,12 | 3,76 |

Les temps par méthode cumulent les plis. Le pipeline complet a pris 4,23 s. La MAE est la moyenne des erreurs absolues, la RMSE la racine de l’erreur quadratique moyenne, la WAPE le rapport des sommes des écarts absolus et des dépenses réelles. Elle est absente si le dénominateur est nul.

**Décision en gras.** À 7 jours, le gain de validation du boosting n’atteint pas les 2 % requis. À 30 jours, Ridge franchit le seuil face à la V1. Le gain supplémentaire du boosting est inférieur à 2 %. Ridge se dégrade de 41,59 € face à la V1 sur le test. Le choix reste celui de la validation, avec avertissement. À 90 jours, garder la V1. Aucun avantage financier généralisable n’est démontré. Une évaluation prospective sur davantage de périodes est nécessaire avant une utilisation décisionnelle.

La bande utilise le quantile empirique supérieur à 80 % des erreurs absolues déjà arrivées à échéance, avec au moins cinq erreurs. La couverture constatée est parfois de 50 %. Ce dispositif ne garantit aucune couverture future.

### Anomalies

La V1 compare les opérations à la médiane de leur catégorie. La V2 conserve cette règle et ajoute variations d’abonnement, dérive mensuelle et Isolation Forest sur les dépenses journalières. Parmi les 30 jours réservés, l’unique injection annotée fait partie des 8 jours signalés. Les 7 autres jours sont à examiner. Aucun taux de précision fiable ne peut être extrapolé. Calcul inclus dans les 4,23 s. Conserver comme aide à la revue manuelle.

## 3 · Ordonnancement

[Jeu de 40 semaines contraintes](experiments/cases.mjs), graine 847. 245 tâches de 15 à 90 minutes avec dépendances, 3 jours ouverts de 9 h à 13 h, cours, trajets, pause de 10 min, repos de 30 min. Chaque moteur reçoit les mêmes disponibilités. Le [contrôleur indépendant](experiments/compare.py) recalcule les fenêtres, pauses, ordre, durées et valeur. Une tâche partielle ne compte pas comme terminée. Une tâche omise ne contribue pas au retard. Les tâches sont facultatives dans ce banc. Les obligations impossibles sont testées séparément.

| Moyenne par semaine | Complètes | Retard cumulé min | Contraintes respectées | Découpes supplémentaires | Objectif ↑ | Temps ms |
|---|---:|---:|---:|---:|---:|---:|
| V1 glouton | 4,375 | 0 | 40/40 | 1,825 | 1 157 037 | 0,36 |
| [CP-SAT dates strictes](experiments/deadlines.json) | 5,375 | 0 | 40/40 | 1,275 | 1 331 175 | 833 |
| [CP-SAT dates souples](experiments/results.json) | 5,850 | 1 353 | 40/40 | 1,650 | 1 447 867 | 1 001 |

L’objectif privilégie les tâches terminées. Il est propre au projet. La variante souple permet de terminer davantage de tâches au prix de retards importants. Les dates strictes sont activées par défaut. 20 optima prouvés et 20 solutions réalisables à dates strictes, 13 et 27 en mode souple. Le solveur a un budget de 0,1625 unité déterministe et une garde de 1,3 s par cas. Les limites murales peuvent changer les solutions selon la machine. Garder V1 pour la rapidité et CP-SAT pour arbitrer. Les dates passées et les préférences subjectives ne sont pas couvertes par ce jeu.

## 4 · Durées et reports

[Observations synthétiques et mesures](experiments/decisions.json). 183 déclarations, dont 169 tâches terminées. Découpage par journée, validation à partir du 11 mai 2026, test à partir du 30 août. Régression Ridge du ratio durée réelle / estimation, puis régression logistique du report. La V1 conserve la durée saisie et ne calcule aucun risque de report. On ajoute une référence constante égale à la fréquence du train pour ce dernier.

| Mesure ↓ | Référence validation | V2 validation | Référence test | V2 test | n test |
|---|---:|---:|---:|---:|---:|
| MAE en minutes | 17,00 | 7,59 | 12,59 | 7,73 | 34 |
| Brier du report | 0,151 | 0,141 | 0,232 | 0,201 | 37 |

Conserver la suggestion modifiable de durée sur la démo. Le modèle apprend en partie les règles du générateur. Le Brier est une erreur quadratique de probabilité. Au seuil de 0,50, 24 vrais négatifs et 13 faux négatifs, aucune prédiction positive. Conserver la valeur exploratoire et écarter toute alerte automatique. Calcul combiné de l’ordre de 0,08 s. Les créneaux les plus productifs sont des agrégats descriptifs exposés aux biais de sélection.

## 5 · Simulation et compromis

La V1 lisse les hypothèses de travail. La V2 compare 10 000 trajectoires conditionnelles avec les mêmes tirages par scénario, graine 2741. [Paramètres et script](experiments/decisions.py), [résultats](experiments/decisions.json). Le deuxième passage produit exactement les mêmes valeurs hors temps. Le test vérifie l’écart théorique de 144 € entre A et B. Pas d’évaluation probabiliste en conditions réelles.

| Hypothèse | Solde P10 | P25 | Médiane | P75 | P90 | Passage sous zéro |
|---|---:|---:|---:|---:|---:|---:|
| A · 4 h × 12 € | 2 779,88 | 2 878,62 | 2 967,19 | 3 019,67 | 3 057,75 | 0/10 000 |
| B · 6 h × 14 € | 2 923,88 | 3 022,62 | 3 111,19 | 3 163,67 | 3 201,75 | 0/10 000 |
| C · 20 h × 12 €, achat de 2 600 € et aléas | 173,10 | 513,53 | 765,36 | 904,08 | 961,65 | 9 998/10 000 |

C suppose 20 % de paiements après J30, 10 % de services annulés et 50 % d’heures en moins pendant les semaines 3 et 4. Le solde médian final positif peut masquer un découvert en cours de mois. Les trois scénarios prennent environ 0,23 s dans le processus.

Le front discret retient 181 vecteurs sur 323 distincts, en environ 0,34 s, avec la même hypothèse financière que A sauf pour les heures. Un second ordre des créneaux est envisagé quand travail et étude coexistent. Aucun point unique ne maximise tous les critères. À taux horaire nul, le test vérifie que le travail sans revenu est dominé. Les heures entières et le déficit de capacité constituent une approximation, à vérifier avec le planning détaillé. La V1 n’a pas d’équivalent multiobjectif. Conserver cette exploration en complément.

## Résultats visuels

[ML Lab](docs/lab.png) · [Validation et erreurs](docs/backtest.png) · [Carrière](docs/nlp.png) · [Optimisation](docs/solver.png) · [Monte-Carlo](docs/simulation.png) · [Pareto](docs/pareto.png) · [Mobile](docs/lab-mobile.png)

Les captures proviennent d’une session interactive en démo. Elle accepte notamment un planning avant le calcul des compromis. Ses disponibilités diffèrent de celles du scénario fixe de 8 h du banc d’essai.
