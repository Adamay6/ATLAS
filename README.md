<p align="center"><img src="icon-192.png" width="82" alt="NOVA, la petite perle d’ATLAS"></p>

# ATLAS · Personal Intelligence System

**Understand your present. Explore your futures. Shape your life.**

Si j’accepte ce travail, combien me restera-t-il à la fin du mois ? Où placer les heures dans ma semaine ? Qu’est-ce que je gagne à négocier un autre horaire ?

ATLAS rapproche les réponses dans une application Windows locale. NOVA, son compagnon en 3D, transforme une question en calculs sur le calendrier et le budget. On peut inspecter une hypothèse, changer la priorité, puis revenir sur le choix quand les premiers résultats sont connus.

[Installer](INSTALLATION.md) · [Voir les mesures](BENCHMARKS.md) · [Lire l’architecture](ARCHITECTURE.md) · [Migrer la V2](MIGRATION_V2_V3.md) · [Confidentialité](PRIVACY.md)

![Accueil de démonstration avec les six domaines et NOVA](docs/v3/home.png)

## Une décision en une minute

1. Lance **Lancer ATLAS.vbs** sur le PC configuré. Le premier lancement utilise 18 mois de données fictives. Aucun compte requis.
2. Choisis **Accepter le travail de 20 h ?** ou demande à NOVA « Est-ce que je devrais accepter ce travail ? ». Le micro est facultatif. Relis la transcription avant de l’envoyer.
3. Ouvre **Explorer les scénarios**. Fais varier le taux net, les horaires, le trajet et les frais. La courbe se recalcule et la contrainte de temps peut écarter une option.
4. Passe de **Équilibre** à **Solde final**, puis à **Temps libre**. Enregistre le choix qui te convient. Dans **Mémoire → Décisions**, saisis un constat pour le comparer à la trajectoire initiale.

![Simulation interactive sur trois mois](docs/v3/futures.png)

### Pourquoi un compromis à 12 heures ?

Dans [l’expérience datée du 17 décembre 2026](experiments/future.json), Alex dispose de 2 682,44 € et vise 3 082,44 €. Les hypothèses réservent 12 heures d’étude. Le contrat proposé rémunère 11,50 € nets de l’heure. Les 20 heures ajoutent 3 heures de trajet et 28 € de frais par semaine. La négociation à 12 heures suppose 2 heures de trajet et 18 € de frais.

| Scénario | Solde médian à trois mois | Écart avec la référence | Temps libre la semaine suivante |
| --- | ---: | ---: | ---: |
| Situation actuelle | 2 889,96 € | — | 36 h 40 |
| Accepter 20 h | 5 515,96 € | +2 626 € | 13 h 40 |
| Négocier 12 h | 4 449,96 € | +1 560 € | 22 h 30 |

Dans ces 400 tirages, les deux contrats atteignent la cible. La règle équilibrée préfère alors les 12 heures, qui libèrent 8 h 50 de plus que l’offre initiale. La priorité au solde final favorise les 20 heures. Si la priorité devient le temps libre, la situation actuelle arrive en tête. L’employeur peut refuser la négociation. ATLAS ne peut pas savoir si ces horaires seront reconduits.

> Ces résultats décrivent les hypothèses du profil fictif. La date de démarrage, les données et le calendrier changent le résultat. Les courbes ne démontrent aucun effet causal. Sur le contrôle historique à un mois, la bande P10–P90 contient 8 résultats sur 12. Elle reste indicative.

## Ce qui se passe sur le PC

| Composant | Fonction vérifiable |
| --- | --- |
| [NOVA](COMPANION_SYSTEM.md) | Volumes calculés par rayons sur CPU, dix états, suivi du pointeur, réduction des mouvements et veille. |
| [Voix française](VOICE.md) | Dictée Vosk locale, synthèse Windows ou voix locale du navigateur, interruption et relecture. |
| [Mémoire](DATA_DICTIONARY.md) | Fiches datées, origine, statut de validation, relations, habitudes estimées et historique choisi par l’utilisateur. |
| [Future Engine](FUTURE_ENGINE.md) | Rééchantillonnage de semaines entières, trajectoires à 1, 3, 6 ou 12 mois, incertitude et sensibilité. |
| [Decision Engine](DECISION_ENGINE.md) | Calendrier à sept jours, contraintes impératives, compromis de Pareto et règles de préférence inspectables. |
| [Imports](IMPORTS.md) | Calendrier ICS, relevé CSV, CV, offre et PDF texte. Correction, validation et annulation des lots éligibles. |
| [ML Lab](ML_ARCHITECTURE.md) | Méthodes financières concurrentes, modèles comportementaux, analyse de compétences, dérive et suivi des versions. |

Le dialogue français reconnaît des intentions ciblées et des précisions de suivi. Il s’appuie sur les fonctions d’ATLAS et ne requiert aucun modèle génératif. Une demande ambiguë peut nécessiter une reformulation. Les comptes externes ne sont jamais connectés. L’agenda accepte un export ICS. Les sauvegardes restent en clair.

<table>
<tr><td width="68%"><img src="docs/v3/dark.png" alt="Le paysage nocturne et les commandes de NOVA"></td><td><img src="docs/v3/mobile.png" alt="Navigation tactile de l’accueil"></td></tr>
</table>

## Examiner le travail scientifique

Dans **Réglages → ML Lab**, active **Mode expert**, puis **Entraîner et comparer**. Le jeu synthétique contient 548 jours et 183 observations de travail. Le laboratoire montre les variables, la comparaison chronologique, les résidus, le biais par segment, l’intervalle de prévision, les ablations et les courbes d’apprentissage.

![Courbe d’apprentissage de Ridge et ablations](docs/v3/learning.png)

Le modèle le plus complexe ne gagne pas systématiquement. Dans le [profilage à date fixe](experiments/lab_profile.json), la règle V1 reste retenue à 7 et 90 jours. Dans la [démo interactive du lendemain](docs/v3/models.png), Ridge gagne en validation à 30 jours et perd face à V1 sur les quatre origines de test. L’interface expose les deux résultats.

- [Cartes des modèles et usages à éviter](MODEL_CARDS.md)
- [Protocoles, temps, mémoire et échecs](BENCHMARKS.md)
- [Scripts d’expérience](experiments/) et [tests](tests/)
- [Guide de reproduction et de contribution](CONTRIBUTING.md)

## Démarrage depuis les sources

Node 24 pour le serveur et les tests. Python 3.12 x64 pour les moteurs spécialisés. Le fichier compilé et les polices sont inclus. Avec le ZIP extrait, ouvrir une console dans le dossier du projet pour reconstruire l’interface si nécessaire.

~~~powershell
npm.cmd ci
npm.cmd run check
npm.cmd test
npm.cmd run build
~~~

Double-cliquer ensuite sur **Installer intelligence.cmd** pour installer les composants facultatifs, puis sur **Lancer ATLAS.vbs**. Le serveur écoute uniquement sur [la boucle locale](http://127.0.0.1:4183/). L’installation Windows déjà préparée inclut les dépendances Python et les poids séparément des sources.

La nouvelle base est indépendante des versions précédentes. Pour utiliser tes données, passe en **Personnel**. Lis [Sécurité](SECURITY.md) avant l’import d’une pièce jointe. Les archives de développement, captures et exemples contiennent des données synthétiques.

[Direction artistique](DESIGN_SYSTEM.md) · [Captures](docs/v3/) · [Changements](CHANGELOG.md) · [Limites et prochaines expériences](ROADMAP.md) · [État de réalisation](IMPLEMENTATION_STATUS.md) · [Licences](LICENCES.txt)
