@echo off
setlocal
cd /d "%~dp0"
echo ATLAS - Installation facultative de l'intelligence locale
echo Telechargement des bibliotheques Python et de MiniLM depuis PyPI et Hugging Face.
echo Aucun profil ni document ne sera envoye.
set "VOICE=0"
if /i "%~1"=="--voice" set "VOICE=1"
if /i "%~1"=="--voice" goto setup
if /i "%~1"=="--without-voice" goto setup
echo Option voix - modules PyPI et modele francais Vosk de Alpha Cephei (41 Mo).
echo La dictee ne s'active que sur ton geste dans ATLAS.
choice /C ON /N /M "Ajouter la voix locale de NOVA ? [O/N] "
if errorlevel 2 goto setup
if errorlevel 1 set "VOICE=1"
:setup
if exist ".venv\Scripts\python.exe" goto packages
if defined ATLAS_BASE_PYTHON (
  "%ATLAS_BASE_PYTHON%" -m venv .venv
) else (
  py.exe -3.12 -m venv .venv
)
if not exist ".venv\Scripts\python.exe" goto failed
:packages
".venv\Scripts\python.exe" -m pip install --only-binary=:all: --disable-pip-version-check -r ml\requirements.txt
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -m pip check
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -X utf8 ml\weights.py minilm
if errorlevel 1 goto failed
if "%VOICE%"=="0" goto done
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check --only-binary=:all: --no-binary=srt -r ml\voice-requirements.txt
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -m pip check
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -X utf8 ml\voice_install.py
if errorlevel 1 goto failed
:done
echo Installation terminee. Ouvrir Lancer ATLAS.
pause
exit /b 0
:failed
echo Verifier Python 3.12 x64 et la connexion internet. Le mode Standard reste disponible.
pause
exit /b 1
