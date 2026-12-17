# Importer des données dans ATLAS

Dans **Importer**, choisis une source, charge un fichier ou colle du texte, puis clique sur **Prévisualiser**. Vérifie les propositions et retire les informations que tu préfères garder hors d’ATLAS. Les corrections restent en mémoire jusqu’à la validation. Le bouton **Valider et importer** enregistre les fiches sélectionnées sur toutes les pages. Le compteur exclut les doublons détectés.

Pour essayer le parcours en démonstration, utilise des données fictives. Les documents originaux ne sont pas joints aux fiches. Le texte d’une offre, les descriptions d’événements et les champs financiers validés font partie des données locales et des sauvegardes.

## Calendrier

Choisis un fichier ICS de 5 Mo au maximum ou colle son contenu. Tu peux utiliser un export de calendrier, y compris depuis Google Agenda. ATLAS ne se connecte à aucun compte externe et ne met pas à jour les événements automatiquement.

- Les heures UTC et les fuseaux reconnus par le navigateur sont convertis vers l’heure du PC. Une heure sans fuseau est conservée telle quelle. La précision est la minute.
- Les journées entières occupent 1 440 minutes. Les événements traversant minuit sont séparés par journée. Vérifie leur effet sur les créneaux libres avant validation.
- Quand la fin et la durée manquent, l’aperçu propose 60 minutes pour un événement horaire et signale cette hypothèse.
- Les répétitions quotidiennes et hebdomadaires acceptent une fréquence, un intervalle, des jours, une borne et les exceptions simples `EXDATE`. Pour une série sans borne, indique une date de fin dans l’interface ou laisse ATLAS l’écarter.
- Les séries avec des occurrences déplacées, les règles complexes et les fuseaux inconnus sont signalés. Exporte leurs occurrences séparément. Les annulations du calendrier source ne suppriment aucune fiche existante.
- Un lot contient au plus 2 000 créneaux, avec au plus 500 occurrences par série sur une fenêtre d’environ dix ans. Un événement peut couvrir jusqu’à 31 jours. Les descriptions répétées ont une limite cumulée de six millions de caractères.

Exemple à coller dans le champ ICS

```ics
BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
SUMMARY:Atelier local
DTSTART:20270111T170000
DURATION:PT45M
RRULE:FREQ=WEEKLY;COUNT=3
LOCATION:Salle A
END:VEVENT
END:VCALENDAR
```

## Relevé bancaire

Sélectionne un CSV de 5 Mo maximum avec en-têtes, jusqu’à 2 000 lignes et 100 colonnes. Choisis le compte de destination ou crée-le depuis l’écran d’import. Vérifie l’association automatique des colonnes. Si la colonne « Type » n’indique pas exactement « Dépense » ou « Revenu », désassocie-la et contrôle le signe des montants.

- Dates au format jour/mois/année ou année-mois-jour.
- Montant signé en euros ou colonnes débit et crédit. Une ligne avec les deux colonnes remplies de valeurs non nulles demande une correction.
- Le séparateur peut être un point-virgule, une virgule, une tabulation ou une barre verticale. Les fichiers texte sont décodés en UTF-8 ou, en cas d’échec, en Windows-1252.
- Les catégories proposées sont modifiables. Les virements entre comptes se saisissent séparément dans Finances afin de renseigner la destination.

```csv
Date;Libellé;Montant
11/01/2027;Livres;-24,50
12/01/2027;Tutorat;60,00
```

## Offres, PDF et CV

Pour une offre, colle le texte ou ouvre un TXT. L’extraction recherche des lignes comme « Poste », « Entreprise », « Lieu » et « Salaire ». Les règles linguistiques existantes proposent aussi des indices de rémunération, de lieu et de compétences. Contrôle les champs, le texte à conserver et la section de carrière. ATLAS crée une candidature **À préparer**. Le texte est limité à 100 000 caractères.

Avec le moteur Python disponible, un PDF de 5 Mo et 20 pages maximum est envoyé au processus local par `/ml/pdf`. La lecture conserve au plus 12 000 caractères par page et 50 000 au total. Les PDF chiffrés et les images scannées nécessitent une transcription. Vérifie les colonnes, l’ordre du texte et les dernières pages.

La source **CV** ouvre **Carrière → CV et preuves**. Vérifie les rubriques et les compétences avant d’enregistrer le profil. Le CV se gère dans ce profil, séparément des lots réversibles.

## Doublons et journal

L’aperçu recalcule les correspondances après chaque correction et juste avant la validation. Il normalise espaces et casse. Ces rapprochements sont conservateurs. Deux achats identiques le même jour peuvent désigner deux transactions distinctes. Ajoute une référence au libellé pour les différencier.

| Type | Champs de comparaison |
| --- | --- |
| Événement | Intitulé, date et heure de début |
| Transaction | Compte, date, libellé, montant et mouvement, y compris les opérations récurrentes prévues |
| Candidature | Intitulé et entreprise |

**Annuler l’import** affiche les fiches concernées avant toute suppression. Le retrait nécessite une confirmation. Les fiches dont le contenu a changé, dont l’origine ne correspond plus ou qui sont référencées sont préservées. Les annulations restent dans le journal. Une suppression manuelle retire la fiche du lot actif.

## Architecture et extensions

`src/v3/connectors.ts` produit un `Preview` avec source, brouillons et avertissements. `review` prépare et valide les lignes selon le schéma commun. `importPlan` regroupe les lignes et les métadonnées à écrire ensemble. Chaque fiche porte une provenance et une date de vérification. Le journal stocke des identifiants et une empreinte de changement `signature`. Cette empreinte sert à comparer deux états, sans garantie cryptographique d’intégrité.

Pour ajouter un connecteur distant, séparer l’autorisation révocable, la lecture limitée à une plage choisie et la conversion en `Preview`. Présenter le compte et les autorisations avant lecture. Réutiliser la vérification manuelle et le lot atomique. Une synchronisation persistante exigerait aussi une gestion des jetons, des identifiants distants, des conflits et des suppressions. Aucun service de synchronisation n’est activé dans cette version.

## Contrôle

Exécuter `node --experimental-strip-types --test tests/connectors.test.mjs` depuis la racine du dépôt. Les tests emploient des données synthétiques et vérifient les conversions de fuseau, les séries, la normalisation bancaire, la validation, les doublons après correction, les offres, la restauration et l’annulation partielle.
