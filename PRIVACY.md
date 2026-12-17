# Confidentialité dans ATLAS V3

ATLAS utilise le profil du navigateur ouvert sur `http://127.0.0.1:4183/`. Le serveur local n’exige aucun compte. **ATLAS ne chiffre ni les fiches du navigateur ni les sauvegardes.** Toute personne ayant accès à ta session peut potentiellement les consulter. Protège le compte Windows, le profil du navigateur et l’emplacement de tes exports.

## Où restent les informations

| Emplacement | Contenu et maîtrise |
| --- | --- |
| IndexedDB, base `atlas-v3`, magasin `espaces` | Les clés `demo` et `perso` séparent les fiches, pièces jointes, réglages du compagnon, décisions, traces d’import et données du ML Lab. Elles partagent la même session du navigateur. Les deux modes ne constituent pas deux comptes protégés par mot de passe. |
| Stockage local du navigateur | Choix du thème, espace actif, état des minuteries par espace et éventuelle référence de projet. |
| Cache applicatif | Le service worker conserve l’interface, le manifeste et les icônes. Les réponses aux calculs et les POST contenant des données restent hors de ce cache. |
| Mémoire des processus | Une opération locale peut transmettre au moteur Python un extrait de tes données, un PDF, une question audio ou une réponse à lire. Le processus de calcul s’arrête après l’opération. ATLAS ne crée aucun enregistrement audio sur disque. |
| Dossier de l’installation | Code, dépendances et poids génériques facultatifs. Les paramètres appris pour ton espace se trouvent dans le navigateur. |
| Téléchargements | Chaque export JSON ou CSV et chaque copie de pièce jointe reste sous ton contrôle. Ces fichiers peuvent être recopiés par un logiciel de synchronisation configuré sur le PC. |

## Choisir ce que NOVA conserve

- **Conversation.** Par défaut, la question et la réponse courantes restent en mémoire de la session. Dans **Réglages**, activer **Conserver les 30 derniers échanges sur cet appareil** ajoute les questions envoyées et réponses au journal de cet espace. Dans **Mémoire → Conversations**, utilise **Oublier cet échange** pour retirer une entrée ou **Effacer le journal** pour les retirer toutes. Désactiver l’option vide également ce journal. Les fiches, imports et décisions enregistrés séparément restent en place.
- **Micro.** Aucune écoute au démarrage. La dictée commence au clic après autorisation du navigateur et se termine au plus tard à 20 secondes. Relis ou efface le texte avant de l’envoyer. Une autorisation peut rester accordée au site dans le navigateur. Tu peux la révoquer dans ses réglages. La [documentation vocale](VOICE.md) précise le trajet du son et les limites.
- **Observations comportementales.** **ML Lab → Comportement** permet d’autoriser ou de suspendre l’apprentissage à partir des déclarations. Suspendre conserve les anciennes observations. Pour les retirer, utilise **Effacer toutes les observations** et confirme. Les données fictives de démonstration peuvent déjà comporter des observations.
- **Imports.** Les propositions de calendrier, de relevés et d’offres sont à vérifier avant validation. Retire les éléments sensibles dans l’aperçu. Les champs sélectionnés peuvent inclure des descriptions complètes. Le journal des imports peut retirer les fiches encore intactes et non référencées. Le CV se valide dans **Carrière → CV et preuves**. Les pièces ajoutées explicitement aux fiches restent jointes à celles-ci.
- **Sauvegardes.** Le JSON comprend tout l’espace actif, avec pièces jointes, observations, configurations, résultats et journal si celui-ci est conservé. Le CSV ne contient que les fiches, sans les pièces jointes. Il peut inclure des informations personnelles en clair.

## Connexions

En utilisation normale, l’application interroge le serveur local pour son état et ses calculs. Le serveur écoute sur la boucle locale IPv4. Les importations se font à partir de fichiers ou de texte choisis par l’utilisateur. Aucune connexion automatique à la banque, à Google Agenda, à un service d’analyse d’audience ou à une API de conversation n’est configurée.

Les clics sur des liens externes ouvrent les sites choisis. L’installation depuis les sources peut contacter GitHub, le registre npm, PyPI, Hugging Face et Alpha Cephei. Les scripts d’installation ne joignent aucune fiche aux requêtes. Les réglages propres au navigateur, à Windows, à leurs extensions et à la synchronisation des dossiers restent indépendants d’ATLAS.

## Sauvegarder et effacer

1. Dans **Réglages**, exporte une **Sauvegarde JSON** pour chaque espace que tu souhaites conserver. Vérifie que le fichier pourra être relu avant une opération de remplacement.
2. Pour retirer l’espace personnel, choisis **Effacer mon espace personnel**, vérifie l’espace ciblé et confirme le remplacement. La démo possède sa propre commande de réinitialisation.
3. Pour effacer aussi le cache et le stockage local des **deux** espaces, ferme les fenêtres ATLAS puis efface les données du site `127.0.0.1:4183` dans le profil concerné. Vérifie les autres sites locaux que le navigateur propose éventuellement de supprimer en même temps. Une installation V2 sur un autre port requiert une vérification séparée.
4. Supprime séparément les exports, pièces téléchargées et copies synchronisées dont tu ne veux plus. Le retrait du raccourci ou du dossier de l’application ne supprime pas le stockage du navigateur.

Le stockage dépend du profil et de l’[origine du site](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy). Un changement de port, la navigation privée ou les [limites de stockage du navigateur](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) peuvent rendre les données indisponibles. Garde des sauvegardes protégées en dehors du dépôt. Voir aussi [Migration](MIGRATION_V2_V3.md) et [Sécurité](SECURITY.md).
