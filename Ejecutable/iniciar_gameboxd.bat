@echo off
setlocal enabledelayedexpansion
title Gameboxd - Despliegue Local
color 0A

:: --- Auto-elevacion a administrador ---
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo  Solicitando permisos de administrador...
    set "vbs=%temp%\elev_gameboxd.vbs"
    echo Set UAC = CreateObject^("Shell.Application"^)  > "!vbs!"
    echo UAC.ShellExecute "%~f0", "", "%~dp0", "runas", 1 >> "!vbs!"
    cscript //nologo "!vbs!"
    del "!vbs!" >nul 2>&1
    exit /b
)

:: La carpeta raiz del proyecto es el padre de esta carpeta (Ejecutable)
pushd "%~dp0.."
set "RAIZ=%CD%"
popd
set "SQL=%RAIZ%\sql.sql"
set "DOCKER_EXE=C:\Program Files\Docker\Docker\Docker Desktop.exe"

:: --- Comprobar Node.js ---
node --version >nul 2>&1
if %errorlevel% neq 0 goto instalar_node
goto node_listo

:instalar_node
echo  [!] Node.js no encontrado. Instalando...
winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
set "PATH=C:\Program Files\nodejs;%PATH%"
echo  [OK] Node.js instalado.

:node_listo
if exist "%RAIZ%\frontend\node_modules" goto skip_npm_frontend
echo  Instalando dependencias del frontend...
pushd "%RAIZ%\frontend"
npm install --silent
popd
:skip_npm_frontend

if exist "%RAIZ%\backend\node_modules" goto skip_npm_backend
echo  Instalando dependencias del backend...
pushd "%RAIZ%\backend"
npm install --silent
popd
:skip_npm_backend

:: :: --- Buscar XAMPP ---
:check_xampp
set "XAMPP_DIR="
:: Busqueda en unidades comunes
if exist "C:\xampp\mysql\bin\mysql.exe" set "XAMPP_DIR=C:\xampp"
if exist "D:\xampp\mysql\bin\mysql.exe" if not defined XAMPP_DIR set "XAMPP_DIR=D:\xampp"

if defined XAMPP_DIR goto xampp_detectado

echo.
echo  [!] XAMPP no detectado en el sistema.
echo  ------------------------------------------------
set /p "choice=¿Deseas descargar el instalador automaticamente? (S/N): "

if /i "!choice!"=="S" (
    echo  [1/2] Descargando instalador...
    set "XAMPP_INSTALLER=%temp%\xampp-installer.exe"
    powershell -Command "$ProgressPreference='Continue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://sourceforge.net/projects/xampp/files/XAMPP%%20Windows/8.2.12/xampp-windows-x64-8.2.12-0-VS16-installer.exe/download' -OutFile '!XAMPP_INSTALLER!' -UseBasicParsing -UserAgent 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'"
    if exist "!XAMPP_INSTALLER!" (
        echo  [2/2] Lanzando instalador...
        echo  RECUERDA: Instala XAMPP en la ruta por defecto (C:\xampp).
        start "" "!XAMPP_INSTALLER!"
    ) else (
        echo  [!] Error al descargar. Por favor, bajalo de: https://www.apachefriends.org/
    )
)

echo.
echo  [ESPERANDO] Por favor, completa la instalacion de XAMPP.
echo  El script detectara automaticamente cuando termines...

:loop_wait_xampp
timeout /t 5 /nobreak >nul
if exist "C:\xampp\mysql\bin\mysql.exe" (set "XAMPP_DIR=C:\xampp" & goto xampp_detectado)
if exist "D:\xampp\mysql\bin\mysql.exe" (set "XAMPP_DIR=D:\xampp" & goto xampp_detectado)
goto loop_wait_xampp

:xampp_detectado
echo.
echo  [OK] XAMPP detectado en: !XAMPP_DIR!

:: Definicion de rutas para el resto del script
set "MYSQL=%XAMPP_DIR%\mysql\bin\mysql.exe"
set "MYSQLD=%XAMPP_DIR%\mysql\bin\mysqld.exe"
set "APACHE=%XAMPP_DIR%\apache\bin\httpd.exe"
set "XAMPP_CTRL=%XAMPP_DIR%\xampp-control.exe"

echo  ================================================
echo     GAMEBOXD - Despliegue Local
echo  ================================================
echo.


:: ==============================================
:: PASO 1 - Docker Desktop
:: ==============================================
echo  [1/4] Comprobando Docker Desktop...

docker --version >nul 2>&1
if %errorlevel% neq 0 goto instalar_docker
echo  [OK] Docker encontrado.
goto check_docker_running

:instalar_docker
echo.
echo  [!] Docker Desktop NO esta instalado. Descargando...
curl -L --ssl-no-revoke --progress-bar -o "%temp%\DockerDesktopInstaller.exe" "https://desktop.docker.com/win/main/amd64/Docker%%20Desktop%%20Installer.exe"
if %errorlevel% neq 0 (
    echo  [!] Descarga fallida.
    pause
    exit /b 1
)
echo  Instalando Docker Desktop...
start /wait "" "%temp%\DockerDesktopInstaller.exe" install
echo.
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [OK] Docker instalado. Reiniciando el PC para continuar automaticamente...
    reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\RunOnce" /v "GameboxdSetup" /t REG_SZ /d "cmd /k \"%~f0\"" /f >nul
    timeout /t 10 /nobreak
    shutdown /r /t 0
    exit /b
)
echo  [OK] Docker instalado.
goto check_docker_running

:check_docker_running
docker info >nul 2>&1
if %errorlevel% equ 0 goto docker_listo

echo      Docker no esta en ejecucion. Iniciando...
if exist "%DOCKER_EXE%" (
    start "" "%DOCKER_EXE%"
) else (
    start "" "Docker Desktop"
)
echo      Esperando a que Docker arranque...

:wait_docker
timeout /t 6 /nobreak >nul
docker info >nul 2>&1
if %errorlevel% neq 0 goto wait_docker

:docker_listo
echo  [OK] Docker en ejecucion.

:: Configurar mirror de registro si no esta ya en settings.json (evita bloqueos CDN Cloudflare)
powershell -Command "& { $sf = [Environment]::GetFolderPath('ApplicationData') + '\Docker\settings.json'; if (Test-Path $sf) { $s = [IO.File]::ReadAllText($sf) | ConvertFrom-Json; if (-not $s.registryMirrors -or $s.registryMirrors.Count -eq 0) { Add-Member -InputObject $s -NotePropertyName 'registryMirrors' -NotePropertyValue @('https://mirror.gcr.io') -Force; [IO.File]::WriteAllText($sf, ($s | ConvertTo-Json -Depth 50)); Write-Host MIRROR_ADDED } else { Write-Host MIRROR_OK } }" > "%temp%\mirror_result.txt" 2>nul
set /p MIRROR_RESULT=<"%temp%\mirror_result.txt"
del "%temp%\mirror_result.txt" >nul 2>&1
if not "!MIRROR_RESULT!"=="MIRROR_ADDED" goto mirror_done
echo      Mirror de registro configurado. Reiniciando Docker...
taskkill /f /im "Docker Desktop.exe" >nul 2>&1
timeout /t 3 /nobreak >nul
if exist "%DOCKER_EXE%" (start "" "%DOCKER_EXE%") else (start "" "Docker Desktop")
:wait_docker_mirror
timeout /t 6 /nobreak >nul
docker info >nul 2>&1
if %errorlevel% neq 0 goto wait_docker_mirror
echo  [OK] Docker listo con mirror configurado.
:mirror_done
echo.


:: ==============================================
:: PASO 2 - XAMPP (MySQL + Apache)
:: ==============================================
echo  [2/4] Iniciando XAMPP (MySQL + Apache)...
echo  [OK] XAMPP en: %XAMPP_DIR%

:: -- Arrancar MySQL si no esta activo --
"%MYSQL%" -u root --connect-timeout=3 -e "SELECT 1;" >nul 2>&1
if %errorlevel% neq 0 (
    echo      Arrancando MySQL...
    net start mysql >nul 2>&1
    timeout /t 3 /nobreak >nul
    "%MYSQL%" -u root --connect-timeout=3 -e "SELECT 1;" >nul 2>&1
    if %errorlevel% neq 0 (
        if exist "%XAMPP_DIR%\mysql_start.bat" (
            start /b "" "%XAMPP_DIR%\mysql_start.bat" >nul 2>&1
        ) else (
            start /b "" "%MYSQLD%" --standalone >nul 2>&1
        )
        timeout /t 5 /nobreak >nul
    )
)

:: -- Arrancar Apache si no esta activo --
tasklist /fi "imagename eq httpd.exe" 2>nul | findstr /i "httpd.exe" >nul 2>&1
if %errorlevel% neq 0 (
    echo      Arrancando Apache...
    net start apache2.4 >nul 2>&1
    timeout /t 3 /nobreak >nul
    tasklist /fi "imagename eq httpd.exe" 2>nul | findstr /i "httpd.exe" >nul 2>&1
    if %errorlevel% neq 0 (
        if exist "%XAMPP_DIR%\apache_start.bat" (
            start /b "" "%XAMPP_DIR%\apache_start.bat" >nul 2>&1
        ) else (
            start /b "" "%APACHE%" >nul 2>&1
        )
        timeout /t 4 /nobreak >nul
    )
)

:: -- Abrir panel de XAMPP --
if exist "%XAMPP_CTRL%" start "" "%XAMPP_CTRL%"
timeout /t 2 /nobreak >nul

:: -- Verificar MySQL --
"%MYSQL%" -u root --connect-timeout=3 -e "SELECT 1;" >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  [!] MySQL no responde. Arrancalo desde el panel de XAMPP y pulsa una tecla.
    pause
    "%MYSQL%" -u root --connect-timeout=3 -e "SELECT 1;" >nul 2>&1
    if %errorlevel% neq 0 (
        echo  [!] MySQL sigue sin responder. Abortando.
        pause
        exit /b 1
    )
)

:: -- Verificar Apache --
tasklist /fi "imagename eq httpd.exe" 2>nul | findstr /i "httpd.exe" >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  [!] Apache no responde. Arrancalo desde el panel de XAMPP y pulsa una tecla.
    pause
    tasklist /fi "imagename eq httpd.exe" 2>nul | findstr /i "httpd.exe" >nul 2>&1
    if %errorlevel% neq 0 (
        echo  [!] Apache sigue sin responder. Abortando.
        pause
        exit /b 1
    )
)

echo  [OK] MySQL y Apache en ejecucion.
echo.


:: ==============================================
:: PASO 3 - Importar base de datos
:: ==============================================
echo  [3/4] Importando base de datos...

if not exist "%SQL%" (
    echo  [!] No se encontro: %SQL%
    pause
    exit /b 1
)

"%MYSQL%" -u root < "%SQL%"
if %errorlevel% neq 0 (
    echo  [!] Error al importar la base de datos.
    pause
    exit /b 1
)
echo  [OK] Base de datos importada.
echo.


:: ==============================================
:: PASO 4 - Docker Compose
:: ==============================================
echo  [4/4] Levantando contenedores Docker...

cd /d "%RAIZ%"
docker compose up -d
if %errorlevel% neq 0 (
    echo  [!] Error al levantar contenedores.
    pause
    exit /b 1
)
echo  [OK] Contenedores levantados.
echo.


:: ==============================================
:: Esperar frontend y abrir navegador
:: ==============================================
echo  Esperando a que el frontend arranque...
timeout /t 12 /nobreak >nul

:wait_web
curl -s --max-time 3 -o nul http://localhost:3000 >nul 2>&1
if %errorlevel% neq 0 (
    timeout /t 4 /nobreak >nul
    goto wait_web
)

echo  [OK] Frontend listo.
echo.
echo  ================================================
echo     Abriendo http://localhost:3000
echo  ================================================
echo.
start "" "http://localhost:3000"

echo  Pulsa cualquier tecla para cerrar.
echo  (Los contenedores seguiran corriendo en segundo plano)
pause