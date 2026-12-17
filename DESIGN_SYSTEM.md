# Le lac des possibles

![La scène de jour](docs/v3/home.png)

L’accueil place le choix quotidien au milieu d’un paysage. Les montagnes encadrent la zone de travail. Le vide de la vallée détache la silhouette de NOVA. Le ciel indique le thème et le lac porte les outils de dialogue. La date, le prénom et une question courte introduisent la scène. Les prochains engagements et l’avancement d’un objectif se lisent en bas.

## Matières et typographie

| Rôle | Jour | Nuit |
| --- | --- | --- |
| Fond | #F0F5F6 | #111F32 |
| Texte | #142F45 | #F2F7FF |
| Texte secondaire | #486178 | #C1D0E0 |
| Commande principale | #18394C sur texte blanc | #A4ECDB avec texte #0B373B |
| Surface translucide | Blanc à 66 % | Bleu nuit à 86 % |
| Accent positif | #156957 | #87E3C9 |

Manrope porte les titres et les noms des sphères. Inter porte les valeurs, textes et commandes. Les polices variables sont embarquées. Les rayons sont de 13 px pour les champs, 18 à 30 px pour les groupes et circulaires pour les actions ponctuelles. Un liseré lumineux définit le plan du verre. Le flou et les ombres restent décoratifs. Les commandes gardent leur libellé et leur état sans ces effets.

[Les variables de la scène](src/v3/studio.css) décrivent profondeur, verre, mouvement et typographie. [Les vues de travail](src/v3/rooms.css) réutilisent ces règles sur des surfaces plus opaques. Les domaines ont des encres propres sur des volumes pastel. Sélection, libellé, tracé discontinu, position et texte des contraintes rendent les comparaisons lisibles sans s’appuyer uniquement sur la couleur.

## Mouvement et repérage

Le [panorama](src/v3/Landscape.tsx) est redessiné lors des changements de thème ou de taille. Le relief, les conifères, les nuages et les reflets proviennent d’un générateur déterministe. Seules les micro-interactions et le compagnon nécessitent un mouvement récurrent. Le test de redimensionnement contrôle les pixels du paysage et de NOVA après des changements de largeur. Le niveau léger retire le grain et réduit la résolution. Les six positions des sphères restent fixes pour un même choix de domaines. L’utilisateur peut les retirer depuis Réglages, puis les réintroduire dans un autre ordre.

Les durées vont de 160 ms pour une commande à 550 ms pour un volume survolé. Le compagnon a sa propre interpolation physique. Le système et les réglages locaux peuvent limiter les animations. L’animation de transition des espaces est une entrée de 12 pixels sur 400 ms.

![Le ciel de nuit](docs/v3/dark.png)

## Navigation et accessibilité

En dessous de 761 px, les quatre commandes principales descendent à portée du pouce. Les trajectoires, hypothèses puis explications passent sur une colonne. La comparaison chiffrée accepte un défilement horizontal local. Les points du graphique se parcourent avec les flèches et les touches de début et fin. Le texte des modes d’écoute est annoncé par une région de statut.

- Tabulation pour avancer, Entrée pour ouvrir un domaine, Échap pour fermer un dialogue.
- Ctrl + K pour les pages, les fiches et les ajouts rapides.
- Aucun texte essentiel n’est inscrit dans le canevas. Une commande accessible porte l’action du compagnon.
- Les parcours Chrome ont contrôlé les largeurs de 320, 390, 1 280 et 1 440 px selon les vues. Une revue avec un lecteur d’écran et des personnes malvoyantes reste à réaliser.

La scène, les icônes de l’application et le compagnon sont produits par le code. Les pictogrammes fonctionnels proviennent de Lucide. [Le script d’icônes](experiments/icon.mjs) appelle le même moteur de rendu que le compagnon.
