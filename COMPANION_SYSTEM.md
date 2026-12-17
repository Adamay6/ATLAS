# NOVA, le compagnon d’ATLAS

NOVA a la silhouette d’une petite perle flottante. Son plumet asymétrique, ses deux nageoires et les reflets de ses yeux permettent de la reconnaître à petite taille. Le nom, la couleur de la nacre, la forme des yeux, la qualité du rendu, la réduction des mouvements et l’activation sont des préférences de l’espace local.

## Rendu hors ligne

`src/v3/novaGeometry.ts` calcule chaque vue par lancer de rayons orthographiques sur le processeur. Il présente le résultat via Canvas 2D. Ce choix donne les mêmes volumes sur une machine avec ou sans WebGL, y compris si l’accélération vidéo est désactivée. Le moteur ne charge ni avatar, ni texture, ni bibliothèque 3D.

Le corps est une surface de révolution. À la hauteur normalisée `v`, le rayon relatif vaut `sqrt(1 − v²) × (1 + t v + p v²)`. Les coefficients de profil règlent le galbe. À chaque image, le moteur recalcule les positions articulées, la taille et la déformation respiratoire. Il résout l’intersection des rayons, déduit la normale par dérivation du profil et teste la profondeur dans un tampon Z. Les nageoires se raccordent au corps avec un fondu de profondeur.

Une table indexée par la normale en projection stéréographique simule deux sources de studio, les reflets pêche et aigue-marine et la transparence en bordure. C’est une approximation artistique de la nacre. Les traits vectoriels du visage s’ancrent sur le corps en coordonnées 3D. Une ombre elliptique varie avec le flottement.

## Animation et interaction

`src/v3/Nova.tsx` sépare les poses cibles de l’interpolation. Un ressort à amortissement critique conserve la position et la vitesse à chaque changement d’état. Le clignement suit un intervalle aléatoire. Le regard suit légèrement le pointeur. Le passage au centre rapproche NOVA et un appui provoque une impulsion amortie.

| État | Expression |
| --- | --- |
| idle | Respiration, flottement et geste occasionnel |
| listening | Rapprochement et yeux agrandis |
| thinking | Regard vers le haut et changement de volume |
| speaking | Articulation et hochement de tête |
| happy | Rebond et sourire, yeux plissés |
| curious | Inclinaison et nageoire levée |
| sleeping | Yeux clos et respiration lente, après deux minutes sans interaction au repos |
| celebrating | Nageoires ouvertes, rebonds et éclats de couleur |
| uncertain | Sourcils asymétriques et bouche entrouverte |
| error | Petite oscillation de tête et expression soucieuse |

L’interface choisit l’état à partir de la conversation et des actions. Le moteur de parole déclenche `speaking` pendant la lecture. Chaque événement local `atlas:voicebeat` accentue l’ouverture de la bouche aux frontières que le synthétiseur expose. Si la voix ne fournit aucun repère, une cadence approximative prend le relais pendant la lecture. Il n’y a pas d’alignement phonème par phonème.

## Coût et accessibilité

| Qualité | Côté maximal du tampon | Cadence visée |
| --- | ---: | ---: |
| light | 268 px | 20 images/s |
| auto | 432 px | 30 images/s |
| high | 616 px | 60 images/s |

Les cadences sont des plafonds cibles. Le coût augmente avec le nombre de pixels. La boucle s’interrompt hors écran et en arrière-plan. La préférence système de réduction des mouvements ou l’option ATLAS fige une pose par état. Avec `active={false}`, le composant libère ses écouteurs et son canevas. Le canevas est purement visuel et les commandes accessibles appartiennent au parent.

Au repos, deux minutes sans interaction déclenchent la veille à 12 images/s. Le mouvement du pointeur, un défilement, un appui ou un changement d’état réveille NOVA. Le test Chrome avance son horloge virtuelle pour vérifier la veille et le réveil.

Le moteur ne consulte ni le microphone, ni les dossiers personnels, ni l’historique de conversation. Les coordonnées du pointeur sont transitoires. Le réveil utilise uniquement l’instant de l’interaction, sans relever les touches saisies.

## Extension et vérification

Le type `Pose` est le contrat entre comportement et géométrie. Pour un accessoire, rattacher sa géométrie à un point d’articulation dans `renderer`. Pour une animation, modifier la cible dans `target`. Garder la voix et la personnalité conversationnelle côté orchestration, ce qui permet de changer de fournisseur sans toucher au matériau.

Exécuter `node tests/nova.mjs` depuis la racine du dépôt. Le test ouvre Chrome sans WebGL et compare les dix expressions. Il vérifie également l’animation, les deux modes de réduction des mouvements, le tampon léger, la désactivation et l’absence de requête réseau. Il ne nécessite ni serveur local ni base utilisateur.
