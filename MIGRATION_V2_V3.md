# Passer d’ATLAS V2 à ATLAS V3

**La restauration remplace tout l’espace de destination.** Elle ne fusionne pas deux profils. Garde la V2 et les sauvegardes d’origine jusqu’à la vérification finale.

## 1. Sauvegarder depuis la V2

1. Ouvre la V2 dans le navigateur et le profil habituels. Son adresse d’origine est généralement `127.0.0.1:4178` pour la version privée ou `127.0.0.1:4179` pour la version neutre.
2. Vérifie l’espace actif. Dans **Réglages → Sauvegarder et restaurer**, clique sur **Sauvegarde JSON**. Note le nombre de fiches et quelques éléments de contrôle, comme un solde, un rendez-vous récent et le nom d’une pièce jointe.
3. Pour conserver également une démo modifiée, passe dans cet espace et exporte un second JSON. Les fichiers de démonstration et personnels sont distincts.
4. Garde ces copies en clair dans un emplacement protégé, hors du dossier Git. Un CSV ne suffit pas pour une restauration. Ferme les fenêtres V2.

## 2. Restaurer dans la V3

La V3 démarre sur [127.0.0.1:4183](http://127.0.0.1:4183/) avec une base IndexedDB distincte, `atlas-v3`. L’ancienne base reste dans son profil. Un accueil de démonstration en première ouverture est donc normal.

1. Lance **Lancer ATLAS.vbs** et choisis l’espace correspondant au JSON dans **Réglages → Espace actif**. Si la V3 contient déjà des modifications, exporte-les avant de poursuivre.
2. Sélectionne **Restaurer une sauvegarde JSON**, puis le fichier approprié. La V3 contrôle le mode, la présence d’un profil unique, les identifiants, les types, les références et les extensions connues.
3. Compare les nombres de fiches dans le dialogue de remplacement. Clique sur **Confirmer le remplacement** uniquement pour le bon espace.
4. Attends la fin de la sauvegarde, puis ferme et rouvre ATLAS. Contrôle les nombres de fiches, comptes, dates, pièces jointes, réglages d’observation et informations du CV. Recommence séparément pour le second espace si nécessaire.

| Élément | Comportement après restauration |
| --- | --- |
| Fiches, historique des candidatures, pièces jointes, événements | Repris si le fichier respecte le schéma validé. |
| Extension ML de V2 | Les observations, préférences et champs de CV compatibles sont conservés. Revérifie l’autorisation des observations. |
| Modèles financiers et comportementaux | Les registres appris sont retirés avant l’import. Relance l’entraînement sur le poste. |
| Poids génériques, Python et dépendances | Installés séparément sur le PC. Ils ne font pas partie du JSON. |
| Préférences V3, journal des imports, choix et décisions | Valeurs initiales pour une sauvegarde V2 sans extension V3. Les références historiques d’import absentes ne sont pas inventées. |
| Autorisation du micro, minuterie, choix de la voix | Hors sauvegarde JSON. À vérifier dans le navigateur et la nouvelle session. |

La numérotation des formats est indépendante de celle du logiciel. L’enveloppe des fiches reste en `version: 1`. Le bloc optionnel `lab` conserve le schéma 2. Le bloc `atlas` de la V3 utilise le schéma 3. Ne modifie pas ces numéros à la main.

## 3. Recalculer puis contrôler

- Dans **ML Lab → Prévisions**, clique sur **Entraîner et comparer** puis, si nécessaire, sur **Mode expert**. Les métriques peuvent évoluer si les données ou les dates ont changé.
- Dans **ML Lab → Comportement**, vérifie les observations, l’autorisation et les données disponibles avant de choisir **Évaluer mes habitudes**.
- Pour tester les 18 mois synthétiques fournis, utilise uniquement la **Démo**. La commande **Réinitialiser la démo** remplace ses modifications après confirmation.
- Exporte une sauvegarde V3 avec un nom distinct. Le sélecteur de restauration accepte les fichiers jusqu’à 64 000 000 octets. Si une ancienne sauvegarde dépasse ce seuil ou échoue à la validation, conserve l’original, vérifie sa provenance et reste sur la copie V2 intacte jusqu’à résolution.

## Retour à la V2

Sauvegarde la V3 avant de rouvrir l’ancienne installation dans son profil d’origine. Si la V2 est intacte, il suffit d’y revenir. Sinon, restaure le JSON **V2** correspondant. Les décisions et autres extensions propres à la V3 n’ont pas d’équivalent garanti dans la V2. Les données saisies après le changement de version ne sont pas synchronisées entre les deux bases.
