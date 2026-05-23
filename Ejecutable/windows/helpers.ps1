<#
.SYNOPSIS
    Gameboxd – Despliegue automático en Windows 10/11.
    Llamar desde iniciar_gameboxd.bat (requiere privilegios de administrador).
.PARAMETER Raiz
    Ruta raíz del proyecto (carpeta que contiene docker-compose.yml).
.PARAMETER Auto
    Modo silencioso: sin preguntas interactivas.
#>
param(
    [Parameter(Mandatory)][string]$Raiz,
    [switch]$Auto
)

Set-StrictMode -Off
$ErrorActionPreference = 'SilentlyContinue'

# ── Verificar privilegios de administrador ─────────────────────────────────────
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Error "Ejecuta iniciar_gameboxd.bat; no llames a helpers.ps1 directamente."
    exit 1
}

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding              = [System.Text.Encoding]::UTF8

# ── Log ────────────────────────────────────────────────────────────────────────
$LogFile = Join-Path $Raiz 'deploy.log'
try   { '' | Out-File $LogFile -Append -Encoding UTF8 }
catch { $LogFile = Join-Path $env:TEMP 'gameboxd-deploy.log' }

function Log([string]$msg, [string]$lvl = 'INFO') {
    "$(Get-Date -f 'HH:mm:ss') [$lvl] $msg" | Out-File $LogFile -Append -Encoding UTF8 -ErrorAction SilentlyContinue
}

function Step([int]$n, [int]$of, [string]$label) {
    Write-Host ""
    Write-Host "  [$n/$of] $label" -ForegroundColor Cyan
    Log "--- PASO $n/$of : $label ---"
}
function OK  ([string]$m) { Write-Host "  [OK] $m" -ForegroundColor Green;  Log "[OK] $m" }
function Nota([string]$m) { Write-Host "       $m";                          Log $m }
function Alrt([string]$m) { Write-Host "  [!]  $m" -ForegroundColor Yellow; Log $m 'WARN' }

function Fail([string]$m, [int]$c = 1) {
    Write-Host ""
    Write-Host "  [ERROR] $m" -ForegroundColor Red
    Write-Host "  Log: $LogFile" -ForegroundColor DarkGray
    Write-Host ""
    Log $m 'ERROR'
    exit $c
}

function Ask([string]$prompt, [string]$default = 'S') {
    if ($Auto) { Log "Auto: '$default' para '$prompt'"; return $default }
    Write-Host "  >> $prompt [$default]: " -NoNewline -ForegroundColor Yellow
    $r = Read-Host
    if ([string]::IsNullOrWhiteSpace($r)) { return $default } else { return $r.Trim().ToUpper() }
}

function RefreshPath {
    $env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' +
                [System.Environment]::GetEnvironmentVariable('Path','User')
}

function SetRunOnce([string]$batPath) {
    $cmd = "cmd /k `"$batPath`""
    try { Set-ItemProperty 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce' -Name 'GameboxdSetup' -Value $cmd -Force }
    catch { Log "RunOnce no se pudo configurar: $_" 'WARN' }
}

# ── Banner ─────────────────────────────────────────────────────────────────────
Log "=== INICIO DESPLIEGUE === Raiz=$Raiz Auto=$Auto"
Write-Host ""
Write-Host "  ================================================" -ForegroundColor DarkGray
Write-Host "     GAMEBOXD - Despliegue Local" -ForegroundColor White
Write-Host "  ================================================" -ForegroundColor DarkGray
if ($Auto) { Write-Host "  [Modo automatico]" -ForegroundColor DarkGray }
Write-Host ""

# Códigos de salida: 0=OK, 1=preflight, 2=wsl, 3=nodejs, 4=docker,
#                   5=xampp, 6=puertos, 7=mysql, 8=bd, 9=compose

# ════════════════════════════════════════════════════════════════════════════════
# PASO 0 — Preflight
# ════════════════════════════════════════════════════════════════════════════════
Step 0 8 'Comprobaciones previas'

# Versión y arquitectura
$os    = Get-CimInstance Win32_OperatingSystem
$build = [int]$os.BuildNumber
if ($build -lt 17763) { Fail "Windows 10 build 17763 (1809) o superior requerido. Build actual: $build" 1 }
$is64  = $env:PROCESSOR_ARCHITECTURE -eq 'AMD64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'AMD64'
if (-not $is64) { Fail "Se requiere Windows de 64 bits." 1 }
OK "Windows $($os.Caption) build $build, 64-bit"

# Virtualización en BIOS
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
if (-not $cpu.VirtualizationFirmwareEnabled) {
    Alrt "Virtualizacion no habilitada en BIOS (Intel VT-x / AMD-V)."
    Alrt "Docker con WSL2 puede no funcionar. Habilitala en la BIOS y reinicia."
    if ($Auto) { Fail "Virtualizacion requerida en modo automatico." 1 }
    if ((Ask "Continuar de todas formas? (S/N)" "N") -ne 'S') { Fail "Abortado: habilita la virtualizacion en la BIOS." 1 }
} else { OK "Virtualizacion habilitada en BIOS" }

# Espacio en disco (10 GB libres)
$drv = (Split-Path -Qualifier $Raiz) -replace ':'
$dsk = Get-PSDrive $drv -ErrorAction SilentlyContinue
if ($dsk) {
    $gb = [math]::Round($dsk.Free / 1GB, 1)
    if ($gb -lt 10) { Fail "Espacio libre insuficiente: ${gb} GB. Se requieren 10 GB." 1 }
    OK "Espacio libre: ${gb} GB en ${drv}:"
}

# Conectividad a internet
$inet = $false
try {
    $tcp  = [System.Net.Sockets.TcpClient]::new()
    $conn = $tcp.BeginConnect('8.8.8.8', 53, $null, $null)
    $inet = $conn.AsyncWaitHandle.WaitOne(4000)
    $tcp.Close()
} catch {}
if ($inet) { OK "Conectividad a internet OK" } else { Alrt "Sin internet. Las instalaciones automaticas pueden fallar." }

# Estructura del proyecto
foreach ($f in @('sql.sql','frontend','backend','docker-compose.yml','credenciales.env')) {
    if (-not (Test-Path (Join-Path $Raiz $f))) { Fail "Falta '$f' en: $Raiz" 1 }
}
OK "Estructura del proyecto correcta"

# ════════════════════════════════════════════════════════════════════════════════
# PASO 1 — WSL2
# ════════════════════════════════════════════════════════════════════════════════
Step 1 8 'WSL2'

# IMPORTANTE: No usar regex sobre la salida de wsl.exe porque la codificacion
# de caracteres (tildes, etc.) se corrompe al capturar stdout en algunas consolas,
# haciendo que el match falle aunque WSL este instalado.
# Nos fiamos UNICAMENTE del exit code: 0 = instalado y operativo.

$wslOk = $false

# Metodo 1: wsl --version devuelve exit code 0 si WSL2 esta instalado
try {
    wsl --version 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        $wslOk = $true
        Log "WSL2 detectado via --version (exit code 0)"
    }
} catch {}

# Metodo 2: wsl --status devuelve exit code 0 si WSL esta operativo
if (-not $wslOk) {
    try {
        wsl --status 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            $wslOk = $true
            Log "WSL2 detectado via --status (exit code 0)"
        }
    } catch {}
}

# Metodo 3: llamar wsl.exe por ruta completa
if (-not $wslOk) {
    $wslExe = "$env:SystemRoot\System32\wsl.exe"
    if (Test-Path $wslExe) {
        try {
            & $wslExe --version 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) {
                $wslOk = $true
                Log "WSL2 detectado via ruta directa wsl.exe (exit code 0)"
            }
        } catch {}
    }
}

# NOTA: No se usa Get-WindowsOptionalFeature como criterio porque en WSL2 moderno
# (instalado desde la Microsoft Store) el feature puede aparecer como "Disabled"
# aunque WSL2 funcione correctamente.

if ($wslOk) {
    OK "WSL2 disponible"
} else {
    Nota "WSL2 no detectado. Habilitando via DISM (metodo offline, sin Microsoft Store)..."

    $wslFeature = Get-WindowsOptionalFeature -Online -FeatureName Microsoft-Windows-Subsystem-Linux -ErrorAction SilentlyContinue
    $vmFeature  = Get-WindowsOptionalFeature -Online -FeatureName VirtualMachinePlatform          -ErrorAction SilentlyContinue

    $needsReboot = $false

    if ($wslFeature -and $wslFeature.State -ne 'Enabled') {
        Nota "Habilitando Microsoft-Windows-Subsystem-Linux..."
        $r = dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart 2>&1
        $r | ForEach-Object { Log $_ }
        if ($LASTEXITCODE -eq 0 -or $LASTEXITCODE -eq 3010) { $needsReboot = $true }
    } else { Log "WSL feature: ya habilitado o no disponible en esta edicion" }

    if ($vmFeature -and $vmFeature.State -ne 'Enabled') {
        Nota "Habilitando VirtualMachinePlatform..."
        $r = dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart 2>&1
        $r | ForEach-Object { Log $_ }
        if ($LASTEXITCODE -eq 0 -or $LASTEXITCODE -eq 3010) { $needsReboot = $true }
    } else { Log "VirtualMachinePlatform: ya habilitado o no disponible en esta edicion" }

    if ($needsReboot) {
        $batPath = Join-Path $PSScriptRoot 'iniciar_gameboxd.bat'
        SetRunOnce $batPath
        Write-Host ""
        Write-Host "  Reinicio 1/2: WSL2 requiere reiniciar el equipo." -ForegroundColor Yellow
        Write-Host "  El equipo se reiniciara en 15 segundos." -ForegroundColor Yellow
        Write-Host "  NORMAL: puede haber un segundo reinicio tras instalar Docker." -ForegroundColor Yellow
        Write-Host "  El script continuara automaticamente al iniciar sesion cada vez." -ForegroundColor Yellow
        Log "Reiniciando para WSL2 (DISM)."
        Start-Sleep 15
        Restart-Computer -Force
        exit 0
    }

    # Features ya habilitados (tras reinicio DISM o edicion sin soporte Store):
    # instalar el kernel WSL2 directamente sin Microsoft Store.
    Nota "Descargando kernel WSL2 directamente (sin Store)..."
    if (-not $inet) { Fail "Sin internet: descarga el kernel WSL2 manualmente desde https://aka.ms/wsl2kernel e instala el MSI." 2 }
    $kernelUrl  = 'https://wslstorestorage.blob.core.windows.net/wslblob/wsl_update_x64.msi'
    $kernelPath = Join-Path $env:TEMP 'wsl_update_x64.msi'
    try {
        Invoke-WebRequest $kernelUrl -OutFile $kernelPath -UseBasicParsing -TimeoutSec 90
        Start-Process msiexec.exe -Wait -ArgumentList "/i `"$kernelPath`" /quiet /norestart"
        Remove-Item $kernelPath -Force -ErrorAction SilentlyContinue
        wsl --set-default-version 2 2>&1 | Out-Null
        Log "Kernel WSL2 instalado."
    } catch {
        Log "Error instalando kernel WSL2: $_" 'WARN'
        Fail "No se pudo instalar el kernel WSL2. Descargalo manualmente desde https://aka.ms/wsl2kernel e instala el MSI, luego vuelve a ejecutar." 2
    }

    # Verificar de nuevo
    try { wsl --version 2>&1 | Out-Null; if ($LASTEXITCODE -eq 0) { $wslOk = $true } } catch {}
    if ($wslOk) { OK "WSL2 instalado correctamente" }
    else        { Alrt "WSL2 instalado pero aun no responde. Si el error persiste, reinicia el equipo manualmente y vuelve a ejecutar." }
}

# ════════════════════════════════════════════════════════════════════════════════
# PASO 2 — Node.js
# ════════════════════════════════════════════════════════════════════════════════
Step 2 8 'Node.js'

function Get-NodeMajor {
    try { if ((node --version 2>&1) -match 'v(\d+)') { return [int]$Matches[1] } } catch {}
    return 0
}

if ((Get-NodeMajor) -ge 18) {
    OK "Node.js $(node --version) ya instalado"
} else {
    Nota "Node.js no encontrado (o version antigua). Instalando..."
    $installed = $false

    # Metodo 1: winget
    if (-not $installed -and (Get-Command winget -ErrorAction SilentlyContinue)) {
        Nota "Probando winget..."
        winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements --silent 2>&1 | ForEach-Object { Log $_ }
        RefreshPath
        if ((Get-NodeMajor) -ge 18) { $installed = $true; OK "Node.js instalado via winget" }
    }

    # Metodo 2: Chocolatey
    if (-not $installed -and (Get-Command choco -ErrorAction SilentlyContinue)) {
        Nota "Probando Chocolatey..."
        choco install nodejs-lts -y 2>&1 | ForEach-Object { Log $_ }
        RefreshPath
        if ((Get-NodeMajor) -ge 18) { $installed = $true; OK "Node.js instalado via Chocolatey" }
    }

    # Metodo 3: MSI directo
    if (-not $installed -and $inet) {
        Nota "Descargando instalador MSI de Node.js..."
        $msiUrl = $null
        try {
            $idx = Invoke-WebRequest 'https://nodejs.org/dist/latest-v22.x/' -UseBasicParsing -TimeoutSec 20
            $msiName = [regex]::Match($idx.Content, 'node-v[\d.]+-x64\.msi').Value
            if ($msiName) { $msiUrl = "https://nodejs.org/dist/latest-v22.x/$msiName" }
        } catch {}
        if (-not $msiUrl) { $msiUrl = 'https://nodejs.org/dist/latest-v22.x/node-v22.14.0-x64.msi' }
        $msiPath = Join-Path $env:TEMP 'node-installer.msi'
        try {
            Invoke-WebRequest $msiUrl -OutFile $msiPath -UseBasicParsing -TimeoutSec 120
            Start-Process msiexec.exe -Wait -ArgumentList "/i `"$msiPath`" /quiet /norestart"
            Remove-Item $msiPath -Force -ErrorAction SilentlyContinue
            RefreshPath
            if ((Get-NodeMajor) -ge 18) { $installed = $true; OK "Node.js instalado via MSI" }
        } catch { Log "MSI Node.js fallo: $_" 'WARN' }
    }

    if (-not $installed) {
        Alrt "No se pudo instalar Node.js automaticamente."
        Alrt "Instalalo manualmente desde https://nodejs.org (LTS) y vuelve a ejecutar."
        if ($Auto) { Fail "Node.js es necesario." 3 }
        $null = Read-Host "  >> Pulsa Enter tras instalar Node.js manualmente"
        if ((Get-NodeMajor) -lt 18) { Fail "Node.js LTS (v18+) no detectado." 3 }
        OK "Node.js $(node --version) detectado tras instalacion manual"
    }
}

# ════════════════════════════════════════════════════════════════════════════════
# PASO 3 — Docker Desktop
# ════════════════════════════════════════════════════════════════════════════════
Step 3 8 'Docker Desktop'

function Find-DockerExe {
    foreach ($rp in @('HKLM:\SOFTWARE\Docker Inc.\Docker Desktop','HKCU:\SOFTWARE\Docker Inc.\Docker Desktop')) {
        try {
            $exe = Join-Path (Get-ItemPropertyValue $rp 'AppPath' -ErrorAction Stop) 'Docker Desktop.exe'
            if (Test-Path $exe) { return $exe }
        } catch {}
    }
    foreach ($p in @("$env:ProgramFiles\Docker\Docker\Docker Desktop.exe",
                      "$env:LOCALAPPDATA\Programs\Docker\Docker\Docker Desktop.exe")) {
        if (Test-Path $p) { return $p }
    }
    return $null
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    if (-not $inet) { Fail "Sin internet: no se puede descargar Docker Desktop. Instalalo desde https://www.docker.com/products/docker-desktop/" 4 }
    Nota "Descargando Docker Desktop (~600 MB, puede tardar varios minutos)..."
    $instPath = Join-Path $env:TEMP 'DockerDesktopInstaller.exe'
    & curl.exe -L -o $instPath --retry 3 --show-error 'https://desktop.docker.com/win/main/amd64/Docker%20Desktop%20Installer.exe' 2>&1 | ForEach-Object { Log $_ }
    $dlSize = (Get-Item $instPath -ErrorAction SilentlyContinue).Length
    if (-not $dlSize -or $dlSize -lt 100MB) { Fail "No se pudo descargar Docker Desktop (archivo incompleto). Comprueba la conexion e intentalo de nuevo." 4 }

    Write-Host ""
    Write-Host "  Lanzando instalador de Docker Desktop. Completalo en la ventana que se abre." -ForegroundColor Yellow
    Write-Host "  El script continuara automaticamente al terminar." -ForegroundColor Yellow
    Start-Process $instPath -Wait
    Remove-Item $instPath -Force -ErrorAction SilentlyContinue
    RefreshPath

    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        SetRunOnce (Join-Path $PSScriptRoot 'iniciar_gameboxd.bat')
        Write-Host ""
        Write-Host "  Reinicio 2/2: Docker Desktop requiere reiniciar el equipo." -ForegroundColor Yellow
        Write-Host "  El equipo se reiniciara en 10 segundos." -ForegroundColor Yellow
        Write-Host "  Este es el ULTIMO reinicio. El despliegue continuara solo." -ForegroundColor Yellow
        Log "Reiniciando para Docker."
        Start-Sleep 10
        Restart-Computer -Force
        exit 0
    }
    OK "Docker Desktop instalado"
} else {
    OK "Docker Desktop ya instalado"
}

# Verifica que el motor Linux responde (no solo que el CLI existe)
function Test-DockerRunning {
    docker info 2>&1 | Out-Null
    return $LASTEXITCODE -eq 0
}

if (-not (Test-DockerRunning)) {
    Nota "Iniciando Docker Desktop..."
    $dockerExe = Find-DockerExe
    if ($dockerExe) { Start-Process $dockerExe } else { Start-Process 'Docker Desktop' }

    $limit = 60   # 60 x 5s = 5 min
    for ($i = 0; $i -lt $limit -and -not (Test-DockerRunning); $i++) {
        Start-Sleep 5
        if ($i % 6 -eq 0 -and $i -gt 0) { Nota "Esperando Docker... ($([int]($i*5/60))m $($i*5%60)s)" }
    }
    if (-not (Test-DockerRunning)) {
        Fail ("Docker no arranco en modo Linux Containers en 5 minutos.`n" +
              "  CAUSA MAS PROBABLE: Docker Desktop esta en modo 'Windows Containers'.`n" +
              "  SOLUCION: Clic derecho en el icono de Docker (bandeja del sistema)`n" +
              "            -> 'Switch to Linux containers...' -> espera que reinicie.`n" +
              "  O bien: Docker Desktop -> Settings -> General -> 'Use the WSL 2 based engine'.`n" +
              "  Otras causas: VT-x/AMD-V desactivado en BIOS, ejecuta 'wsl --update'.") 4
    }
}
OK "Docker en ejecucion"

# Configurar mirror de Docker Hub (evita bloqueos CDN)
$dockerSettings = "$env:APPDATA\Docker\settings.json"
if (Test-Path $dockerSettings) {
    try {
        $s = Get-Content $dockerSettings -Raw | ConvertFrom-Json
        if (-not $s.registryMirrors -or $s.registryMirrors.Count -eq 0) {
            $s | Add-Member -Force -NotePropertyName 'registryMirrors' -NotePropertyValue @('https://mirror.gcr.io')
            $s | ConvertTo-Json -Depth 50 | Set-Content $dockerSettings -Encoding UTF8
            Nota "Mirror configurado. Reiniciando Docker..."
            Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue | Stop-Process -Force
            Start-Sleep 4
            $dockerExe = Find-DockerExe
            if ($dockerExe) { Start-Process $dockerExe } else { Start-Process 'Docker Desktop' }
            for ($i = 0; $i -lt 24 -and -not (Test-DockerRunning); $i++) { Start-Sleep 5 }
            if (-not (Test-DockerRunning)) { Fail "Docker no arranco tras aplicar el mirror. Abre Docker Desktop manualmente y vuelve a ejecutar." 4 }
        }
    } catch { Log "Mirror config error: $_" 'WARN' }
}

# ════════════════════════════════════════════════════════════════════════════════
# PASO 4 — XAMPP
# ════════════════════════════════════════════════════════════════════════════════
Step 4 8 'XAMPP'

function Find-XamppDir {
    # 1. Registro
    foreach ($rp in @('HKLM:\SOFTWARE\XAMPP','HKLM:\SOFTWARE\WOW6432Node\XAMPP','HKCU:\SOFTWARE\XAMPP')) {
        try {
            $d = Get-ItemPropertyValue $rp 'Install_Dir' -ErrorAction Stop
            if (Test-Path (Join-Path $d 'mysql\bin\mysql.exe')) { return $d }
        } catch {}
    }
    # 2. Rutas comunes
    foreach ($p in @('C:\xampp','D:\xampp','C:\Program Files\XAMPP','C:\Program Files (x86)\XAMPP')) {
        if (Test-Path (Join-Path $p 'mysql\bin\mysql.exe')) { return $p }
    }
    # 3. Todas las unidades locales
    foreach ($drv in (Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Root -match '^[A-Z]:\\$' })) {
        foreach ($sub in @('xampp','XAMPP','Program Files\XAMPP','Program Files (x86)\XAMPP')) {
            $p = Join-Path $drv.Root $sub
            if (Test-Path (Join-Path $p 'mysql\bin\mysql.exe')) { return $p }
        }
    }
    return $null
}

$XamppDir = Find-XamppDir

if (-not $XamppDir) {
    Nota "XAMPP no detectado."
    if ($Auto) { Fail "XAMPP no encontrado. Instalalo en C:\xampp y vuelve a ejecutar." 5 }
    if ((Ask "Instalar XAMPP automaticamente? (S/N)" "S") -ne 'S') { Fail "XAMPP es necesario para MySQL y Apache." 5 }

    # winget
    if (-not $XamppDir -and (Get-Command winget -ErrorAction SilentlyContinue)) {
        Nota "Probando winget install ApacheFriends.Xampp..."
        winget install ApacheFriends.Xampp --accept-package-agreements --accept-source-agreements 2>&1 | ForEach-Object { Log $_ }
        $XamppDir = Find-XamppDir
        if ($XamppDir) { OK "XAMPP instalado via winget en: $XamppDir" }
    }

    # Descarga directa
    if (-not $XamppDir) {
        $sfUrl = $null
        try {
            $dlPage = Invoke-WebRequest 'https://www.apachefriends.org/download.html' -UseBasicParsing -TimeoutSec 20
            $sfUrl = [regex]::Match($dlPage.Content, 'https://sourceforge\.net/projects/xampp/files/[^"]+xampp-windows-x64[^"]+installer\.exe/download').Value
        } catch {}
        if (-not $sfUrl) { $sfUrl = 'https://sourceforge.net/projects/xampp/files/XAMPP%20Windows/8.2.12/xampp-windows-x64-8.2.12-0-VS16-installer.exe/download' }
        $instPath = Join-Path $env:TEMP 'xampp-installer.exe'
        $dl = $false
        Nota "Descargando XAMPP (~160 MB, puede tardar varios minutos)..."
        try {
            & curl.exe -L -o $instPath --max-time 600 --retry 3 --silent --show-error $sfUrl 2>&1 | ForEach-Object { Log $_ }
            $size = (Get-Item $instPath -ErrorAction SilentlyContinue).Length
            if ($size -gt 50MB) { $dl = $true } else { Log "XAMPP: archivo descargado demasiado pequeno ($size bytes)" 'WARN' }
        } catch { Log "XAMPP curl.exe fallo: $_" 'WARN' }
        if ($dl) {
            Write-Host ""
            Write-Host "  Lanzando instalador de XAMPP. Completalo en la ventana que se abre." -ForegroundColor Yellow
            Write-Host "  Instala en C:\xampp (ruta por DEFECTO). El script continuara solo al terminar." -ForegroundColor Yellow
            Start-Process $instPath -Wait
            $XamppDir = Find-XamppDir
        } else {
            Write-Host ""
            Write-Host "  No se pudo descargar XAMPP automaticamente." -ForegroundColor Yellow
            Write-Host "  Descargalo manualmente desde: https://www.apachefriends.org/download.html" -ForegroundColor Yellow
            Write-Host "  Instala en C:\xampp (ruta por DEFECTO) y pulsa Enter al terminar." -ForegroundColor Yellow
            Start-Process 'https://www.apachefriends.org/download.html'
            $null = Read-Host "  >> Pulsa Enter cuando XAMPP este instalado"
            $XamppDir = Find-XamppDir
        }
    }
    if (-not $XamppDir) { Fail "XAMPP no encontrado tras la instalacion. Instalalo en C:\xampp y vuelve a ejecutar." 5 }
}
OK "XAMPP: $XamppDir"

$MySqlExe  = Join-Path $XamppDir 'mysql\bin\mysql.exe'
$MySqldExe = Join-Path $XamppDir 'mysql\bin\mysqld.exe'
$ApacheExe = Join-Path $XamppDir 'apache\bin\httpd.exe'
$XamppCtrl = Join-Path $XamppDir 'xampp-control.exe'

# ════════════════════════════════════════════════════════════════════════════════
# PASO 5 — Conflictos de puerto
# ════════════════════════════════════════════════════════════════════════════════
Step 5 8 'Puertos'

$conflicts = @()
foreach ($p in @(
    @{Port=3000; Name='Frontend Next.js'},
    @{Port=4000; Name='Backend Node'},
    @{Port=8000; Name='API Python'}
)) {
    $conn = Get-NetTCPConnection -LocalPort $p.Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($conn) {
        $proc  = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
        $pname = if ($proc) { $proc.Name } else { "PID $($conn.OwningProcess)" }
        $conflicts += "  Puerto $($p.Port) ($($p.Name)): usado por '$pname' (PID $($conn.OwningProcess))"
        Log "Puerto $($p.Port) ocupado por $pname" 'WARN'
    }
}

if ($conflicts) {
    Write-Host ""
    Alrt "Conflictos de puerto detectados:"
    $conflicts | ForEach-Object { Write-Host $_ -ForegroundColor Yellow }
    Write-Host ""
    if ($Auto) { Fail "Puertos ocupados. Cierra los procesos indicados y vuelve a ejecutar." 6 }
    if ((Ask "Algunos puertos estan en uso. Continuar de todas formas? (S/N)" "N") -ne 'S') {
        Fail "Abortado: cierra los procesos que ocupan los puertos." 6
    }
    Alrt "Continuando con puertos potencialmente en conflicto."
} else {
    OK "Puertos 3000, 4000, 8000 libres"
}

# ════════════════════════════════════════════════════════════════════════════════
# PASO 6 — MySQL y Apache
# ════════════════════════════════════════════════════════════════════════════════
Step 6 8 'MySQL y Apache'

function Test-MySQL([string]$exe, [string]$pwd) {
    $mysqlArgs = @('-u','root','--connect-timeout=3','-e','SELECT 1;')
    if ($pwd) { $mysqlArgs += "-p$pwd" }
    & $exe @mysqlArgs 2>&1 | Out-Null
    return $LASTEXITCODE -eq 0
}

$mysqlPwd = ''

if (-not (Test-MySQL $MySqlExe '')) {
    Nota "Arrancando MySQL..."

    foreach ($svc in @('mysql','MySQL','mysql80','MySQL80','mariadb','MariaDB')) {
        $s = Get-Service $svc -ErrorAction SilentlyContinue
        if ($s -and $s.Status -ne 'Running') { Start-Service $svc -ErrorAction SilentlyContinue; Start-Sleep 2; break }
    }

    if (-not (Test-MySQL $MySqlExe '')) {
        if (Test-Path $MySqldExe) {
            Start-Process $MySqldExe -ArgumentList '--standalone' -WindowStyle Hidden
        } elseif (Test-Path (Join-Path $XamppDir 'mysql_start.bat')) {
            Start-Process (Join-Path $XamppDir 'mysql_start.bat') -WindowStyle Hidden
        }
        if (Test-Path $XamppCtrl) { Start-Process $XamppCtrl }
        for ($w = 0; $w -lt 10 -and -not (Test-MySQL $MySqlExe ''); $w++) { Start-Sleep 3 }
    }

    if (-not (Test-MySQL $MySqlExe '')) {
        if (-not $Auto) {
            Alrt "MySQL no responde. Si root tiene contrasena, introduzcela (Enter si no la tiene):"
            $mysqlPwd = Read-Host "  >> Contrasena MySQL root"
            if (-not (Test-MySQL $MySqlExe $mysqlPwd)) {
                Alrt "Arrancalo manualmente desde el panel de XAMPP y pulsa Enter para reintentar."
                $null = Read-Host "  >> Enter para continuar"
                if (-not (Test-MySQL $MySqlExe $mysqlPwd)) { Fail "MySQL no responde. Verificalo en XAMPP." 7 }
            }
        } else {
            Fail "MySQL no arranca en modo automatico. Comprueba XAMPP." 7
        }
    }
}
OK "MySQL en ejecucion"

# Apache
if (-not (Get-Process httpd -ErrorAction SilentlyContinue)) {
    Nota "Arrancando Apache..."
    foreach ($svc in @('Apache2.4','apache2.4','Apache','apache')) {
        $s = Get-Service $svc -ErrorAction SilentlyContinue
        if ($s -and $s.Status -ne 'Running') { Start-Service $svc -ErrorAction SilentlyContinue; Start-Sleep 2; break }
    }
    if (-not (Get-Process httpd -ErrorAction SilentlyContinue)) {
        if      (Test-Path $ApacheExe)                               { Start-Process $ApacheExe -WindowStyle Hidden }
        elseif  (Test-Path (Join-Path $XamppDir 'apache_start.bat')) { Start-Process (Join-Path $XamppDir 'apache_start.bat') -WindowStyle Hidden }
        Start-Sleep 4
    }
    if (Get-Process httpd -ErrorAction SilentlyContinue) { OK "Apache en ejecucion" }
    else { Alrt "Apache no arranco (phpMyAdmin no estara disponible, pero la app puede funcionar)." }
} else {
    OK "Apache ya en ejecucion"
}

# ════════════════════════════════════════════════════════════════════════════════
# PASO 7 — Importar base de datos
# ════════════════════════════════════════════════════════════════════════════════
Step 7 8 'Base de datos'

$sqlFile = Join-Path $Raiz 'sql.sql'
Nota "Importando esquema SQL..."

$psi = [System.Diagnostics.ProcessStartInfo]::new($MySqlExe)
$psi.Arguments               = '-u root' + $(if ($mysqlPwd) { " -p`"$mysqlPwd`"" } else { '' })
$psi.RedirectStandardInput   = $true
$psi.RedirectStandardOutput  = $true
$psi.RedirectStandardError   = $true
$psi.UseShellExecute         = $false
$psi.CreateNoWindow          = $true
$proc = [System.Diagnostics.Process]::Start($psi)
$proc.StandardInput.Write([System.IO.File]::ReadAllText($sqlFile, [System.Text.Encoding]::UTF8))
$proc.StandardInput.Close()
$out = $proc.StandardOutput.ReadToEnd()
$err = $proc.StandardError.ReadToEnd()
$proc.WaitForExit()
if ($out) { Log "mysql stdout: $out" }
if ($err) { Log "mysql stderr: $err" }
if ($proc.ExitCode -ne 0) { Fail "Error al importar la base de datos. Revisa el log para ver el error exacto." 8 }
OK "Base de datos importada"

# ════════════════════════════════════════════════════════════════════════════════
# PASO 8 — Docker Compose + Frontend
# ════════════════════════════════════════════════════════════════════════════════
Step 8 8 'Contenedores Docker'

# Docker puede haberse cerrado durante los pasos anteriores (XAMPP, MySQL, etc.)
if (-not (Test-DockerRunning)) {
    Nota "Docker no responde, intentando reiniciar..."
    $dockerExe = Find-DockerExe
    if ($dockerExe) { Start-Process $dockerExe } else { Start-Process 'Docker Desktop' }
    for ($i = 0; $i -lt 24 -and -not (Test-DockerRunning); $i++) { Start-Sleep 5 }
    if (-not (Test-DockerRunning)) { Fail "Docker no responde antes de ejecutar docker compose. Abre Docker Desktop manualmente y vuelve a ejecutar." 4 }
    OK "Docker en ejecucion"
}

Nota "Ejecutando docker compose up -d..."
Nota "(La primera vez puede tardar varios minutos mientras se construyen las imagenes)"
Push-Location $Raiz
docker compose up -d --build 2>&1 | ForEach-Object {
    $line = if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.Exception.Message } else { $_.ToString() }
    Log $line
    if ($line -notmatch '^\s*$') { Write-Host "       $line" -ForegroundColor DarkGray }
}
$composeOk = $LASTEXITCODE -eq 0
Pop-Location

if (-not $composeOk) {
    $errSummary = (Select-String -Path $LogFile -Pattern 'error|failed' -SimpleMatch | Select-Object -Last 5 | ForEach-Object { $_.Line }) -join "`n  "
    Fail ("docker compose up fallo.`n  $errSummary`n`n" +
          "  Ejecuta manualmente para ver el error completo:`n" +
          "    cd `"$Raiz`"`n" +
          "    docker compose up --build") 9
}
OK "Contenedores levantados"

# Esperar al frontend (max 3 min: 12s inicial + 20 x 8s)
Nota "Esperando al frontend (maximo 3 minutos)..."
Start-Sleep 12
$frontendUp = $false
for ($i = 0; $i -lt 20 -and -not $frontendUp; $i++) {
    try {
        $null = Invoke-WebRequest 'http://localhost:3000' -UseBasicParsing -TimeoutSec 4 -ErrorAction Stop
        $frontendUp = $true
    } catch [System.Net.WebException] {
        if ($_.Exception.Response -ne $null) { $frontendUp = $true }
        else {
            if ($i -eq 5 -or $i -eq 10) { Nota "Esperando al frontend... ($($i*8+12)s / 172s)" }
            Start-Sleep 8
        }
    } catch {
        if ($i -eq 5 -or $i -eq 10) { Nota "Esperando al frontend... ($($i*8+12)s / 172s)" }
        Start-Sleep 8
    }
}

if (-not $frontendUp) {
    Fail ("El frontend no responde tras 3 minutos.`n" +
          "  - Revisa los logs con: docker compose logs frontend-next`n" +
          "  - Log completo: $LogFile") 9
}

# ── Fin ────────────────────────────────────────────────────────────────────────
Log "=== DESPLIEGUE COMPLETADO ==="
Write-Host ""
Write-Host "  ================================================" -ForegroundColor Green
Write-Host "     Abriendo http://localhost:3000" -ForegroundColor Green
Write-Host "  ================================================" -ForegroundColor Green
Write-Host ""
Start-Process 'http://localhost:3000'
exit 0
