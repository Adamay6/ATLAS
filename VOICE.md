# La voix de NOVA

## Parler et écouter

1. Dans **Réglages**, choisis une voix française pour la session. **Écouter** permet de vérifier le rendu.
2. Clique sur **Dicter ma question**. Autorise le micro dans le navigateur, puis attends l’indication **À l’écoute**. Parle pendant 20 secondes au maximum.
3. **Terminer la dictée** lance la transcription. **Annuler la dictée** abandonne l’enregistrement. La question transcrite reste modifiable avant **Envoyer**.
4. Sur une réponse, clique sur **Écouter**. **Interrompre** ou une nouvelle dictée coupe la lecture.

La saisie au clavier reste disponible si un module manque. Le test automatique ne sollicite jamais le micro physique.

## Installer le module facultatif

Sous Windows x64, lance **Installer intelligence.cmd** et réponds **O** à l’option voix. Les paquets proviennent de PyPI. Le programme charge également MiniLM et télécharge [Vosk français 0.22, modèle compact](https://alphacephei.com/vosk/models) depuis Alpha Cephei. Le dossier `ml/weights/vosk-model-small-fr-0.22/` occupe environ 68 Mo après extraction et reste exclu de Git. La version PC préparée avec les poids peut fonctionner sans téléchargement.

Pour ajouter uniquement la voix à un environnement Python 3.12 déjà équipé de `ml/requirements.txt`, exécute ces commandes PowerShell à la racine.

```powershell
.\.venv\Scripts\python.exe -m pip install -r ml\voice-requirements.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe ml\voice_install.py
```

Le dernier script accepte également le chemin d’une archive officielle déjà téléchargée. Il vérifie son SHA-256, extrait uniquement les fichiers attendus et vérifie le contenu. L’empreinte de référence est celle de l’archive récupérée en HTTPS lors de l’intégration. Elle détecte une modification ultérieure sans constituer une signature de l’éditeur.

Si aucune voix n’apparaît, installe une voix française dans les options vocales de Windows. Relance ATLAS. Si seule la dictée échoue, vérifie les autorisations du navigateur, la présence du modèle et le lancement via le serveur local. Les erreurs ne déclenchent aucun envoi à un service distant.

## Circuit audio

- **Dictée.** Le clic appelle `getUserMedia`. Un AudioWorklet produit du PCM mono signé 16 bits à 16 kHz. La piste est arrêtée avant le POST local `/ml/transcribe`. Python limite le message audio décodé à 640 000 octets, vérifie le contenu du modèle et passe son chemin explicite à Vosk. Aucune découverte de modèle sur le réseau.
- **Lecture.** ATLAS énumère les [voix installées Windows](https://learn.microsoft.com/en-us/uwp/api/windows.media.speechsynthesis.speechsynthesizer) avec les liaisons [PyWinRT sous MIT](https://github.com/pywinrt/pywinrt). Seules les voix françaises sont proposées. Le moteur lit du texte brut, par fragments de 300 caractères au plus. Web Audio analyse l’amplitude du signal pour animer la bouche de NOVA. Le navigateur peut utiliser à défaut une voix française déclarée [locale par le navigateur](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService), avec les événements de frontière de mot disponibles. Cette animation suit le rythme de parole sans prétendre reproduire chaque phonème.
- **Interruption.** Annuler, masquer l’onglet ou changer de profil ferme les pistes et invalide les traitements en cours. Si une demande d’autorisation est encore visible, elle peut rester ouverte jusqu’à la réponse du navigateur. Une autorisation tardive est immédiatement libérée.
- **Confidentialité.** ATLAS n’écrit aucun fichier audio et ne journalise pas la dictée. Les échanges passent en mémoire sur la boucle locale. Le texte effectivement envoyé suit les réglages de l’historique conversationnel. Une réponse lue peut être entendue par les personnes proches. Les voix Microsoft restent des composants Windows, sans redistribution dans le dépôt.

## Choix techniques et limites

| Piste examinée | Critère retenu |
| --- | --- |
| [Vosk API](https://github.com/alphacep/vosk-api) et [modèle FR](https://alphacephei.com/vosk/models) | Apache 2.0 pour les deux. Modèle de 41 Mo compressé prévu pour CPU. Le paquet [0.3.45 pour Windows x64](https://pypi.org/project/vosk/) est ancien. Vérifié ici avec CPython 3.12 x64. |
| [Whisper](https://github.com/openai/whisper) | Code et poids MIT. Le modèle multilingue tiny compte 39 millions de paramètres. L’intégration Python de référence ajoute PyTorch et FFmpeg. |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | MIT. Le banc de l’auteur mesure 102 s et 1 477 Mo sur 13 min avec small int8, huit threads d’un i7-12700K. Ce matériel et cette charge diffèrent du banc ATLAS. |
| [Piper](https://github.com/OHF-Voice/piper1-gpl) | Moteur GPL-3.0. La [voix SIWIS](https://huggingface.co/rhasspy/piper-voices/blob/main/fr/fr_FR/siwis/medium/MODEL_CARD) indique un corpus CC BY 4.0. Poids et licence de chaque voix à examiner séparément. |
| [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) | Poids Apache 2.0, 82 millions de paramètres et [une seule voix française annoncée](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md). WinRT réutilise ici trois voix françaises installées sans poids supplémentaires. |
| [Ollama](https://github.com/ollama/ollama/blob/main/LICENSE) | Serveur de modèles sous MIT. Les licences des modèles varient. L’[installation Windows](https://docs.ollama.com/windows) demande au moins 4 Go avant les modèles. Aucun serveur génératif requis pour la dictée ou la synthèse. |

Seule la solution Vosk et WinRT a été chronométrée sur le poste. Les autres chiffres proviennent des projets liés. La latence de la dictée inclut une nouvelle ouverture du modèle à chaque message. Aucune écoute continue, aucun mot de réveil et aucune identification du locuteur.

## Vérification reproductible

Le 17 décembre 2026, sous Windows x64, CPU Intel Core i5-10300H, Python 3.12, voix Microsoft Julie, huit questions françaises synthétiques ont été lues puis décodées par Vosk. Le banc tourne dans un processus Python, avec rechargement du décodeur par question. Il inclut la vérification des poids et exclut le navigateur, le transport HTTP et le démarrage du processus.

| Mesure | Observation |
| --- | --- |
| Durée synthétisée | 24,97 s |
| Synthèse médiane | 126,5 ms |
| Transcription médiane | 2,73 s |
| Temps de transcription divisé par la durée audio | 0,869 |
| Pic du jeu de travail du processus Python | 197,3 Mio |
| Erreurs après normalisation | 1 substitution sur 57 mots, soit 1,75 % |

Le calcul utilise la distance d’édition sur les mots en minuscules, avec séparation des apostrophes et traits d’union. « Déménageais » est devenu « déménager ». Ce petit test propre et synthétique vérifie le fonctionnement. Il ne permet pas de prédire la précision au micro. L’éditeur publie [des taux d’erreur de 19,30 à 27,25 %](https://alphacephei.com/vosk/models) sur trois corpus français distincts. Relis particulièrement les nombres, noms propres et dates.

```powershell
.\.venv\Scripts\python.exe tests\test_voice.py -v
.\.venv\Scripts\python.exe -X utf8 ml\voice_bench.py "Microsoft Julie"
node tests\voice.mjs
```

Les sept tests Python couvrent la validation, le modèle absent ou invalide, le silence et une boucle vocale. Les cas dépendant d’un moteur facultatif absent sont signalés comme ignorés. Playwright utilise Chrome sans interface, un serveur éphémère, un flux synthétique en mémoire et la sortie audio coupée. Il vérifie l’animation, l’interruption, la dictée, son annulation, le refus simulé et le rejet d’une origine tierce.
