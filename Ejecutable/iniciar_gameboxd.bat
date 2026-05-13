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

:: --- Buscar XAMPP ---
set "XAMPP_DIR="
if exist "C:\xampp\mysql\bin\mysql.exe"                          set "XAMPP_DIR=C:\xampp"
if exist "D:\xampp\mysql\bin\mysql.exe" if not defined XAMPP_DIR set "XAMPP_DIR=D:\xampp"
if exist "E:\xampp\mysql\bin\mysql.exe" if not defined XAMPP_DIR set "XAMPP_DIR=E:\xampp"
if exist "F:\xampp\mysql\bin\mysql.exe" if not defined XAMPP_DIR set "XAMPP_DIR=F:\xampp"
set "PF86=%ProgramFiles(x86)%"
if exist "%ProgramFiles%\xampp\mysql\bin\mysql.exe"  if not defined XAMPP_DIR set "XAMPP_DIR=%ProgramFiles%\xampp"
if exist "%PF86%\xampp\mysql\bin\mysql.exe"          if not defined XAMPP_DIR set "XAMPP_DIR=%PF86%\xampp"

if not defined XAMPP_DIR (
    echo.
    echo  [!] XAMPP no encontrado. Descargando instalador...
    set "XAMPP_INSTALLER=%temp%\xampp-installer.exe"
    curl -L --progress-bar -o "!XAMPP_INSTALLER!" "https://sourceforge.net/projects/xampp/files/XAMPP%%20Windows/8.2.12/xampp-windows-x64-8.2.12-0-VS16-installer.exe/download"
    if !errorlevel! neq 0 (
        echo  [!] Descarga fallida.
        pause
        exit /b 1
    )
    echo  Instalando XAMPP... Usa la ruta por defecto ^(C:\xampp^).
    start /wait "" "!XAMPP_INSTALLER!"
    echo.
    if exist "C:\xampp\mysql\bin\mysql.exe"   set "XAMPP_DIR=C:\xampp"
    if exist "D:\xampp\mysql\bin\mysql.exe"   if not defined XAMPP_DIR set "XAMPP_DIR=D:\xampp"
    if exist "E:\xampp\mysql\bin\mysql.exe"   if not defined XAMPP_DIR set "XAMPP_DIR=E:\xampp"
    if exist "F:\xampp\mysql\bin\mysql.exe"   if not defined XAMPP_DIR set "XAMPP_DIR=F:\xampp"
    if not defined XAMPP_DIR (
        echo  [!] XAMPP no encontrado tras instalar. Asegurate de instalarlo en C:\xampp.
        pause
        exit /b 1
    )
    echo  [OK] XAMPP instalado en !XAMPP_DIR!
)

set "MYSQL=%XAMPP_DIR%\mysql\bin\mysql.exe"
set "MYSQLD=%XAMPP_DIR%\mysql\bin\mysqld.exe"
set "APACHE=%XAMPP_DIR%\apache\bin\httpd.exe"
set "XAMPP_CTRL=%XAMPP_DIR%\xampp-control.exe"

echo.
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
curl -L --progress-bar -o "%temp%\DockerDesktopInstaller.exe" "https://desktop.docker.com/win/main/amd64/Docker%%20Desktop%%20Installer.exe"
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