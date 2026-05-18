@echo off
setlocal enabledelayedexpansion
title Gameboxd - Despliegue Local
color 0A

:: --- Auto-elevacion a administrador ---
:: IMPORTANTE: chcp 65001 va DESPUES de este bloque.
:: Si se pone antes, el echo codifica la ruta en UTF-8 y cscript no la entiende
:: (la a-con-acento de Practicas se corrompe y Windows no encuentra el archivo).
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo  Solicitando permisos de administrador...
    set "vbs=%temp%\elev_gameboxd.vbs"
    echo Set UAC = CreateObject^("Shell.Application"^)  > "!vbs!"
    echo UAC.ShellExecute "%~f0", "%*", "%~dp0", "runas", 1 >> "!vbs!"
    cscript //nologo "!vbs!"
    del "!vbs!" >nul 2>&1
    exit /b
)

:: Code page UTF-8: activo solo cuando ya somos administrador
chcp 65001 >nul

:: Carpeta raiz del proyecto = dos niveles arriba (Ejecutable/windows/ -> raiz)
pushd "%~dp0..\.."
set "RAIZ=%CD%"
popd

:: Verificar que helpers.ps1 existe
if not exist "%~dp0helpers.ps1" (
    echo.
    echo  [ERROR] No se encontro helpers.ps1 en: %~dp0
    echo  Asegurate de tener todos los archivos del proyecto intactos.
    echo.
    pause
    exit /b 1
)

:: Traducir flag --auto a -Auto para PowerShell
set "PS_EXTRA="
:parse_args
if "%~1"=="" goto run
if /i "%~1"=="--auto" set "PS_EXTRA=%PS_EXTRA% -Auto"
if /i "%~1"=="-auto"  set "PS_EXTRA=%PS_EXTRA% -Auto"
shift
goto parse_args

:run
:: Delegar toda la logica al helper de PowerShell
powershell -NoProfile -ExecutionPolicy Bypass ^
    -File "%~dp0helpers.ps1" ^
    -Raiz "%RAIZ%" %PS_EXTRA%

set "EXIT_CODE=%errorlevel%"

if %EXIT_CODE% neq 0 (
    echo.
    echo  [!] El despliegue ha fallado ^(codigo de error: %EXIT_CODE%^).
    echo  Revisa el log detallado en: %RAIZ%\deploy.log
    echo.
    pause
    exit /b %EXIT_CODE%
)

echo.
echo  Pulsa cualquier tecla para cerrar esta ventana.
echo  ^(Los contenedores seguiran corriendo en segundo plano^)
pause >nul
exit /b 0
