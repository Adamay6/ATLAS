@echo off
setlocal
cd /d "%~dp0"
echo ATLAS - Installation facultative de l'intelligence locale
echo Telechargement des bibliotheques Python et de MiniLM depuis PyPI et Hugging Face.
echo Aucun profil ni document ne sera envoye.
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
echo Installation terminee. Ouvrir Lancer ATLAS.
pause
exit /b 0
:failed
echo Verifier Python 3.12 x64 et la connexion internet. Le mode Standard reste disponible.
pause
exit /b 1
