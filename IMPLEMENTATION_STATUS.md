# Journal de réalisation · ATLAS 3

Point de départ vérifié le 17 décembre 2026 sur la branche de référence `feature/atlas-v2-ml` à `90640b6`. Travail isolé sur `feature/atlas-v3`. Aucune fusion ni publication.

## Audit de départ

Les 104 fichiers de référence répartissent les règles entre React, les fonctions TypeScript pures et un moteur Python sans stockage serveur. IndexedDB conserve deux espaces. Le pont Node sur boucle locale contrôle l’origine, la taille et la commande. Les dates civiles françaises, les relations par identifiant, les contrôles de saisie et les sauvegardes permettent de conserver le format des fiches. Contrôle TypeScript, 29 tests Node et 12 tests Python réussis avant refonte.

Les prévisions directes comparent les méthodes par horizon sur des origines ordonnées. Le comportement dispose de peu d’observations et le classement sémantique provient de tests synthétiques. Le planificateur CP-SAT reste utile pour les créneaux contraints. La V2 sépare trop le simulateur, les décisions et les données de suivi. L’affichage chargé en indicateurs, l’orientation universitaire et le démarrage à froid des processus ML limitent son usage quotidien.

## Décisions

Conserver le socle testé et les moteurs spécialisés. Nouvelle scène, espace de stockage indépendant et extension versionnée, port 4183. Moteur conditionnel local et navigation indépendante des modèles lourds. Les fichiers restent des entrées inertes. Démonstration isolée et hypothèses explicites. Le budget d’animation dépend des capacités du poste.

## Première intégration

Moteur conditionnel et analyse de décision testés sur dix cas. Rendu 3D CPU personnalisé et contrôlé en navigateur sans WebGL. Reconnaissance et synthèse françaises exécutées localement. État enrichi de la mémoire, des importations, des décisions et des préférences. Navigation, interpréteur et dialogue reliés aux calculs.

## Validation

Les tests de type, 56 tests Node et 22 tests Python sont passés. Les parcours Chrome ont vérifié 46 vues en deux tailles, le mode hors ligne, l’isolation des espaces, la migration de démonstration, la voix synthétique et le suivi de la décision. Les premiers contrôles ont révélé un débordement à 390 px, une transition de palette au démarrage et un défaut de restitution du focus. Corrections vérifiées dans la seconde série.

## Finitions

La transition de 1 440 à 320 pixels pouvait provoquer une perte du contexte Canvas dans Chrome. Les surfaces utilisent désormais un contexte adapté à la lecture des pixels et un rappel en cas de restauration. Huit redimensionnements successifs ont conservé l’image de la scène et du personnage. Le test vérifie les pixels des deux canevas. Une redondance de fin de journée a également été retirée de l’accueil.

## Livraison locale

L’API GitHub authentifiée puis la lecture anonyme indiquent que le dépôt amont est public. La livraison conserve la branche et son historique dans une archive Git locale. Le dossier Windows contient les poids et l’environnement Python du poste, exclus de l’archive de sources. Les captures n’utilisent que la démonstration. La V2, les données personnelles et la visibilité distante n’ont pas été modifiées.

La dictée a été testée sur des ondes synthétiques. Le dialogue est limité à des intentions prises en charge. La synchronisation cloud, le chiffrement applicatif et une étude d’usage sur données réelles restent hors de cette version. Voir [Bilan et suites](ROADMAP.md).
