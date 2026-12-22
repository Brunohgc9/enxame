@echo off
cd /d "%~dp0"
if "%ENXAME_DADOS%"=="" set ENXAME_DADOS=%~dp0repo
set PY=%USERPROFILE%\enxame-venv\Scripts\python.exe
if not exist "%PY%" set PY=python
call "C:\Program Files\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat" >nul 2>&1
set DISTUTILS_USE_SDK=1
set MSSdk=1
"%PY%" -B calibrar.py "%ENXAME_DADOS%"
