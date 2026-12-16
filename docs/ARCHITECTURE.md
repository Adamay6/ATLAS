# Architecture technique

## Périmètre et exécution

ATLAS est une application monopage React et TypeScript. Le compilateur esbuild assemble les modules, les deux polices variables, les feuilles de style et le code applicatif dans un fichier HTML. La bibliothèque D3 Shape calcule les courbes SVG. Lucide fournit les icônes. Le paysage du tableau de bord est dessiné localement sur un canevas avec une graine déterministe.

La couche métier s’exécute dans le navigateur. Le programme Node.js sert uniquement cinq routes statiques sur 127.0.0.1. Il refuse les méthodes autres que GET et HEAD, les hôtes inattendus et les chemins non prévus. Aucun point d’entrée ne reçoit les transactions ou les pièces jointes. La page utilise une politique de sécurité limitée à ses ressources embarquées et à sa propre origine. Les données saisies sont rendues par React. Les liens de fiches acceptent HTTP et HTTPS et s’ouvrent sans référent.

Le service worker conserve le document racine, le manifeste et les icônes dans un cache dont la version dérive du HTML. Le réseau local est essayé avant le cache. Un déploiement sur un nouvel hôte ou port crée un stockage distinct. Le mode fichier ne repose pas sur le service worker.

## Carte du code

| Module | Responsabilité |
| --- | --- |
| App.tsx, ui.tsx, Editor.tsx | Navigation par fragment, recherche, modales natives, composants partagés, persistance, gestion des erreurs |
| core.ts, schema.ts, seeds.ts | Dates civiles, statistiques, schémas de formulaires, validations, données de démonstration et programme sportif |
| money.ts, io.ts | Flux, prévisions, scénarios, lecture bancaire, validation de sauvegarde et export |
| jobs.ts, sources.ts | Analyse lexicale, classement, statistique des candidatures et liens vérifiés |
| planning.ts, shift.ts | Créneaux libres, contraintes, dépendances et simulation d’un service |
| insights.ts, Intelligence.tsx | Recommandations expliquées et comparaison en temps réel |
| Home.tsx, Finances.tsx, Career.tsx, Study.tsx, Sport.tsx, Time.tsx, Settings.tsx | Pages et interactions propres aux modules |
| Terrain.tsx, style.css, controls.css | Rendu procédural, thèmes, mise en page, styles adaptatifs et réduction des animations |
| build.mjs, server.mjs, src/offline.js | Compilation, serveur statique, cache hors connexion |

## Contrat de données

Une sauvegarde v1 contient une version, un mode, un numéro de révision horodaté et un tableau de fiches. Chaque fiche porte un identifiant UUID, un type et un intitulé. Les champs propres au type sont décrits dans le schéma commun. Les dates civiles ont le format AAAA-MM-JJ, les heures HH:MM. Le calendrier utilise l’heure locale du poste. Les calculs de jour à jour tolèrent les changements d’heure saisonniers.

Les relations utilisent les identifiants. Une note pointe vers une UE, une UE vers son semestre, un exercice vers une séance et un bloc planifié vers sa tâche. Les références en cours empêchent la suppression de leur cible. Les sous-tâches sont également considérées comme des prérequis. Une transaction de virement référence un compte source et une destination distincte.

L’application conserve deux entrées indépendantes dans IndexedDB, base `atlas-1`, magasin `espaces`, clés `demo` et `perso`. Un changement d’espace recharge l’application. Les écritures utilisent une transaction de lecture-modification via idb-keyval et comparent la révision actuelle à la précédente. Un conflit ou un dépassement de quota déclenche une alerte et propose un export de secours. Utiliser de préférence un seul onglet. Le thème, l’état de la barre latérale, le choix du mode et les horloges transitoires utilisent localStorage.

Les pièces jointes PDF, JPEG, PNG ou WebP sont encodées en base64, une par fiche de démarche ou de candidature, 5 Mo maximum. Les références d’autres documents peuvent être ajoutées en texte. Les navigateurs imposent leur propre quota. Une sauvegarde de remplacement vérifie le mode, la version, les identifiants, les types, les références et les principales contraintes métier. Restaurer uniquement des fichiers de confiance.

## Import bancaire

Utiliser un CSV UTF-8 avec en-tête. Le séparateur peut être une virgule, un point-virgule, une tabulation ou une barre verticale. Le lecteur Papa Parse conserve les séparateurs à l’intérieur des champs cités. Limites de 4 Mo et 10 000 lignes par import.

```csv
Date;Libellé;Montant
03/02/2027;Courses;-12,40
04/02/2027;Tutorat;60,00
```

Sélectionner un compte et associer les colonnes. Pour des colonnes débit et crédit séparées, régler « Montant signé » sur « Ignorer ». Sans colonne de type, un montant positif est une entrée. Les lignes invalides, les virements et les doublons détectés sont exclus. Un virement interne s’enregistre directement dans Comptes. Les exportations CSV utilisent des en-têtes techniques stables. Le JSON préserve les relations pour une restauration intégrale.

## Évolution

Pour ajouter une entité, définir ses champs, ses références, ses validations et son affichage. Compléter les tests et introduire une migration explicite en cas de changement du format de sauvegarde. Les instantanés sont réécrits en entier. Une volumétrie élevée de pièces jointes justifierait de séparer les fichiers binaires et d’indexer les opérations par compte et date.

Aucun modèle externe n’est nécessaire. La recherche d’offre, les recommandations et les brouillons sont déterministes. Une extension facultative par API devrait isoler les appels dans un adaptateur local, conserver les clés hors du navigateur, demander un accord distinct pour chaque envoi et présenter le texte exact à transmettre. Cette édition ne contient aucun connecteur de ce type.
