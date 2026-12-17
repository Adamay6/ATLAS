# Sécurité d’ATLAS V3

## Périmètre

ATLAS est conçu pour un poste personnel avec un compte Windows de confiance. Son serveur HTTP écoute sur `127.0.0.1:4183` et n’est pas destiné à une exposition sur le réseau. Les deux espaces organisent les données dans une même origine et ne fournissent aucune isolation entre utilisateurs du même profil.

Les contrôles HTTP visent principalement les appels depuis d’autres pages web. Un programme local exécuté avec tes droits pourrait lire les fichiers, imiter le client ou modifier le serveur. L’en-tête de version du lanceur n’est pas une preuve d’identité cryptographique. Ne publie pas ce port via un tunnel et garde les sources et l’environnement Python dans un dossier de confiance.

## Frontières et contrôles

| Surface | Contrôles en place |
| --- | --- |
| Ressources statiques | Hôte vérifié, routes explicites, affichage dans une fenêtre tierce interdit, détection MIME désactivée. Le serveur ne fournit aucun parcours libre de répertoires. Le module audio est servi par une route dédiée. |
| Navigateur | Politique de contenu avec empreintes SHA-256 des scripts intégrés et connexions limitées à l’origine locale, ressources intégrées à la compilation et affichage React des champs comme texte. Le service worker met en cache les ressources de démarrage. |
| Requêtes de calcul | Opérations explicitement autorisées, vérifications de l’hôte, de l’origine, de la méthode POST, du type JSON, de `X-Atlas-Client` et de `Sec-Fetch-Site` quand présent. Validation de l’enveloppe `schema=2` avec un espace et un objet de données. Le protocole du moteur ML conserve le numéro 2. |
| Processus Python | Exécutable local défini par l’installation ou `ATLAS_PYTHON`. Au plus trois processus simultanés par serveur, sans commande shell construite depuis le formulaire. JSON via les flux standard, erreurs génériques, interruption après 90 secondes ou à la fermeture de la connexion. |
| Taille des entrées | Généralement 4 000 000 octets par enveloppe. PDF 7 200 000, transcription 855 000, synthèse 4 096 et état vocal 256. Ces tailles comprennent l’encodage JSON et éventuellement base64. Les réponses JSON utilisent `Cache-Control: no-store`. |
| Modèles | Révisions et empreintes SHA-256 fixées pour les encodeurs. Empreinte de l’archive puis vérification des fichiers attendus pour Vosk. Les poids sont chargés depuis le disque et restent hors Git. Les téléchargements se font par les scripts d’installation distincts du serveur. |

## Documents et sauvegardes

- Dans **Importer**, les fichiers sont limités à 5 Mio. L’aperçu vérifie les champs et les doublons avant validation. Le calendrier et le relevé admettent des lots de 2 000 lignes ou événements au maximum. Le CSV accepte jusqu’à 100 colonnes. Les récurrences ICS prises en charge doivent être bornées. Les exceptions complexes sont signalées.
- Les PDF destinés à l’extraction passent par un processus local. Il vérifie le préfixe PDF, le volume, le chiffrement et la limite de 20 pages. Le texte extrait est tronqué à 12 000 caractères par page et 50 000 au total. Il n’y a pas d’OCR. Les règles d’extraction et les encodeurs traitent les documents comme des données. Le contenu d’une offre ou d’un CV ne peut pas appeler un outil de conversation, exécuter une instruction shell ou valider à lui seul un import.
- Les pièces jointes des fiches acceptent les types PDF, PNG, JPEG ou WebP. Le nom doit avoir une extension cohérente avec le type annoncé. ATLAS ne certifie pas l’innocuité d’un document. Le type annoncé peut être trompeur et l’[extraction de texte PDF](https://pypdf.readthedocs.io/en/stable/user/extract-text.html) peut demander beaucoup de mémoire malgré un petit fichier. Il n’existe ni analyse antivirus intégrée ni plafond strict de mémoire par processus. Privilégie les sources connues et garde tes lecteurs à jour. Les [recommandations OWASP sur les fichiers](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) détaillent ces limites.
- Les exports CSV utilisent l’échappement des formules de Papa Parse. Vérifie le comportement du tableur avant d’ouvrir un fichier provenant d’un tiers. Le JSON de restauration doit provenir d’une sauvegarde de confiance. Il est lu comme des données, avec une limite de 64 000 000 octets dans le sélecteur. Les fiches et les extensions sont contrôlées avant remplacement. Les paramètres financiers et comportementaux appris sont supprimés à la restauration. Le fichier ne porte pas de signature.
- Les empreintes du journal des imports aident à détecter une modification de fiche pour l’annulation d’un lot. Elles ne constituent ni un mécanisme d’authentification ni une protection cryptographique contre la falsification du journal.

## Limites et signalement

L’application n’apporte pas de chiffrement au repos ou d’effacement physique garanti. Les paramètres du navigateur, les copies de sauvegarde et l’accès à une session déverrouillée sont importants. Consulte [Confidentialité](PRIVACY.md) pour gérer les données, puis [Installation](INSTALLATION.md) pour reproduire les contrôles.

Signale un problème au responsable du dépôt par un canal privé. Indique la version, le scénario minimal avec des données fictives et le comportement attendu. Évite de joindre une base de navigateur, une sauvegarde personnelle, un CV, un relevé ou un enregistrement audio. Si un secret a été partagé, révoque-le auprès de son fournisseur.
