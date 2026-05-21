#!/usr/bin/env bash
# Gameboxd – Despliegue automático en Linux
# Distros soportadas: Ubuntu/Debian, Fedora/RHEL/CentOS, Arch/Manjaro/EndeavourOS, openSUSE

# ── Auto-elevación ─────────────────────────────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
    echo " Solicitando permisos de administrador..."
    exec sudo -E bash "$0" "$@"
fi

ORIGINAL_USER="${SUDO_USER:-$USER}"

# ── Rutas ──────────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$SCRIPT_DIR/../.." && pwd)"
LOG_FILE="$RAIZ/deploy.log"
: > "$LOG_FILE" 2>/dev/null || LOG_FILE="/tmp/gameboxd-deploy.log"

# ── Colores y helpers ──────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; WHITE='\033[1;37m'; GRAY='\033[0;37m'; RESET='\033[0m'

log()  { printf '%s [%s] %s\n' "$(date '+%H:%M:%S')" "$1" "$2" >> "$LOG_FILE"; }
step() { printf '\n  %b[%s/%s] %s%b\n' "$CYAN" "$1" "$TOTAL" "$2" "$RESET"; log "INFO" "--- PASO $1/$TOTAL : $2 ---"; }
ok()   { printf '  %b[OK]%b %s\n' "$GREEN" "$RESET" "$1"; log "INFO" "[OK] $1"; }
nota() { printf '       %s\n' "$1"; log "INFO" "$1"; }
alrt() { printf '  %b[!]  %s%b\n' "$YELLOW" "$1" "$RESET"; log "WARN" "$1"; }
fail() {
    local msg="$1" code="${2:-1}"
    printf '\n  %b[ERROR]%b %s\n  Log: %s\n\n' "$RED" "$RESET" "$msg" "$LOG_FILE"
    log "ERROR" "$msg"
    exit "$code"
}

TOTAL=8
log "INFO" "=== INICIO DESPLIEGUE === Raiz=$RAIZ"

# ── Banner ─────────────────────────────────────────────────────────────────────
printf '\n  %b================================================%b\n' "$GRAY" "$RESET"
printf '     %bGAMEBOXD - Despliegue Local (Linux)%b\n' "$WHITE" "$RESET"
printf '  %b================================================%b\n\n' "$GRAY" "$RESET"

# ── Detección de gestor de paquetes ───────────────────────────────────────────
if   command -v apt-get &>/dev/null; then PKG=apt
elif command -v dnf     &>/dev/null; then PKG=dnf
elif command -v yum     &>/dev/null; then PKG=yum
elif command -v pacman  &>/dev/null; then PKG=pacman
elif command -v zypper  &>/dev/null; then PKG=zypper
else fail "Gestor de paquetes no reconocido.\nDistros soportadas: Ubuntu/Debian, Fedora/RHEL/CentOS, Arch/Manjaro, openSUSE." 1
fi

pkg_update() {
    nota "Actualizando listas de paquetes..."
    case $PKG in
        apt)    apt-get -o DPkg::Lock::Timeout=120 update -qq 2>&1 | tee -a "$LOG_FILE" ;;
        dnf)    dnf check-update -q 2>&1 | tee -a "$LOG_FILE" || true ;;
        yum)    yum check-update -q 2>&1 | tee -a "$LOG_FILE" || true ;;
        pacman) pacman -Sy --noconfirm 2>&1 | tee -a "$LOG_FILE" ;;
        zypper) zypper refresh -q 2>&1 | tee -a "$LOG_FILE" ;;
    esac
}

pkg_install() {
    case $PKG in
        apt)    apt-get -o DPkg::Lock::Timeout=120 install -y -q "$@" 2>&1 | tee -a "$LOG_FILE" ;;
        dnf)    dnf install -y -q "$@" 2>&1 | tee -a "$LOG_FILE" ;;
        yum)    yum install -y -q "$@" 2>&1 | tee -a "$LOG_FILE" ;;
        pacman) pacman -S --noconfirm --needed "$@" 2>&1 | tee -a "$LOG_FILE" ;;
        zypper) zypper install -y -q "$@" 2>&1 | tee -a "$LOG_FILE" ;;
    esac
}

# ════════════════════════════════════════════════════════════════════════════════
# PASO 0 — Preflight
# ════════════════════════════════════════════════════════════════════════════════
step 1 'Comprobaciones previas'

# Arquitectura
ARCH=$(uname -m)
[[ "$ARCH" != "x86_64" && "$ARCH" != "aarch64" ]] && fail "Arquitectura no soportada: $ARCH (se requiere x86_64 o aarch64)." 1
ok "Arquitectura: $ARCH"

# Espacio en disco (10 GB libres)
RAIZ_DISK=$(df -BG "$RAIZ" | awk 'NR==2 {gsub("G",""); print $4}')
[[ "$RAIZ_DISK" -lt 10 ]] && fail "Espacio libre insuficiente: ${RAIZ_DISK} GB. Se requieren al menos 10 GB." 1
ok "Espacio libre: ${RAIZ_DISK} GB"

# Asegurar curl disponible antes de usarlo
if ! command -v curl &>/dev/null; then
    nota "Instalando curl..."
    pkg_update
    pkg_install curl
fi

# Conectividad a internet
INET=false
if curl -s --connect-timeout 4 -o /dev/null https://google.com 2>/dev/null || \
   curl -s --connect-timeout 4 -o /dev/null https://cloudflare.com 2>/dev/null; then
    INET=true; ok "Conectividad a internet OK"
else
    alrt "Sin internet. Las instalaciones automáticas pueden fallar."
fi

# Estructura del proyecto
for f in sql.sql frontend backend docker-compose.yml credenciales.env; do
    [[ ! -e "$RAIZ/$f" ]] && fail "Falta '$f' en: $RAIZ" 1
done
ok "Estructura del proyecto correcta"

# ════════════════════════════════════════════════════════════════════════════════
# PASO 1 — Node.js
# ════════════════════════════════════════════════════════════════════════════════
step 2 'Node.js'

get_node_major() {
    command -v node &>/dev/null || { echo 0; return; }
    node --version 2>/dev/null | grep -oP '(?<=v)\d+' | head -1
}

NODE_MAJOR=$(get_node_major)
if [[ "$NODE_MAJOR" -ge 18 ]]; then
    ok "Node.js $(node --version) ya instalado"
else
    nota "Node.js no encontrado o versión antigua. Instalando LTS..."
    pkg_update

    case $PKG in
        apt)
            curl -fsSL https://deb.nodesource.com/setup_20.x 2>>"$LOG_FILE" | bash - 2>&1 | tee -a "$LOG_FILE"
            pkg_install nodejs
            ;;
        dnf|yum)
            curl -fsSL https://rpm.nodesource.com/setup_20.x 2>>"$LOG_FILE" | bash - 2>&1 | tee -a "$LOG_FILE"
            $PKG install -y nodejs 2>&1 | tee -a "$LOG_FILE"
            ;;
        pacman)
            pkg_install nodejs npm
            ;;
        zypper)
            zypper install -y nodejs20 npm20 2>&1 | tee -a "$LOG_FILE" || pkg_install nodejs npm
            ;;
    esac

    hash -r
    NODE_MAJOR=$(get_node_major)
    [[ "$NODE_MAJOR" -ge 18 ]] \
        && ok "Node.js $(node --version) instalado" \
        || fail "No se pudo instalar Node.js LTS (v18+). Instálalo manualmente desde https://nodejs.org" 3
fi

# ════════════════════════════════════════════════════════════════════════════════
# PASO 2 — Docker Engine
# ════════════════════════════════════════════════════════════════════════════════
step 3 'Docker Engine'

if ! command -v docker &>/dev/null; then
    nota "Instalando Docker Engine..."
    if [[ "$INET" == true ]]; then
        curl -fsSL https://get.docker.com 2>>"$LOG_FILE" | sh 2>&1 | tee -a "$LOG_FILE" \
            || fail "No se pudo instalar Docker. Revisa el log." 4
    else
        case $PKG in
            apt)    pkg_install docker.io docker-compose-plugin ;;
            dnf|yum) pkg_install docker docker-compose-plugin ;;
            pacman) pkg_install docker docker-compose ;;
            zypper) pkg_install docker docker-compose ;;
        esac
    fi
    usermod -aG docker "$ORIGINAL_USER" 2>/dev/null || true
    systemctl enable docker 2>/dev/null || true
    ok "Docker Engine instalado"
else
    ok "Docker Engine ya instalado"
fi

# Asegurar que docker compose plugin está disponible
if ! docker compose version &>/dev/null 2>&1; then
    nota "Instalando docker compose plugin..."
    case $PKG in
        apt)     pkg_install docker-compose-plugin ;;
        dnf|yum) pkg_install docker-compose-plugin ;;
        pacman)  pkg_install docker-compose ;;
        zypper)  pkg_install docker-compose ;;
    esac
fi

# Arrancar Docker daemon
if ! systemctl is-active --quiet docker 2>/dev/null; then
    nota "Iniciando Docker daemon..."
    systemctl start docker 2>&1 | tee -a "$LOG_FILE"
    sleep 3
fi

# Esperar a que el daemon responda (max 60 s)
for ((i=1; i<=12; i++)); do
    docker info &>/dev/null 2>&1 && break
    sleep 5
    [[ $((i % 3)) -eq 0 ]] && nota "Esperando Docker... ($((i*5))s / 60s)"
done
docker info &>/dev/null 2>&1 || fail "Docker no arrancó en 60 segundos.\nEjecuta: sudo systemctl start docker" 4
ok "Docker en ejecución"

# ════════════════════════════════════════════════════════════════════════════════
# PASO 3 — MySQL/MariaDB + Apache
# ════════════════════════════════════════════════════════════════════════════════
step 4 'MySQL/MariaDB y Apache'

case $PKG in
    apt)
        MYSQL_PKG="default-mysql-server"; MYSQL_CLI="mysql"; MYSQL_SVC="mysql"
        APACHE_PKG="apache2";             APACHE_SVC="apache2"
        ;;
    dnf|yum)
        MYSQL_PKG="mariadb-server";       MYSQL_CLI="mysql"; MYSQL_SVC="mariadb"
        APACHE_PKG="httpd";               APACHE_SVC="httpd"
        ;;
    pacman)
        MYSQL_PKG="mariadb";              MYSQL_CLI="mysql"; MYSQL_SVC="mariadb"
        APACHE_PKG="apache";              APACHE_SVC="httpd"
        ;;
    zypper)
        MYSQL_PKG="mariadb";              MYSQL_CLI="mysql"; MYSQL_SVC="mariadb"
        APACHE_PKG="apache2";             APACHE_SVC="apache2"
        ;;
esac

# MySQL/MariaDB
if ! command -v mysql &>/dev/null; then
    nota "Instalando $MYSQL_PKG..."
    pkg_update
    pkg_install "$MYSQL_PKG"
    # Inicializar MariaDB en Arch (requiere paso extra)
    if [[ "$PKG" == "pacman" ]]; then
        mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql &>>"$LOG_FILE" || true
    fi
    systemctl enable "$MYSQL_SVC" 2>/dev/null || true
    ok "$MYSQL_PKG instalado"
else
    ok "MySQL/MariaDB ya instalado"
fi

# Apache
APACHE_CMD=""
command -v apache2 &>/dev/null && APACHE_CMD="apache2"
command -v httpd   &>/dev/null && APACHE_CMD="httpd"

if [[ -z "$APACHE_CMD" ]]; then
    nota "Instalando $APACHE_PKG..."
    pkg_install "$APACHE_PKG"
    systemctl enable "$APACHE_SVC" 2>/dev/null || true
    ok "$APACHE_PKG instalado"
else
    ok "Apache ya instalado"
fi

# ════════════════════════════════════════════════════════════════════════════════
# PASO 4 — Conflictos de puerto
# ════════════════════════════════════════════════════════════════════════════════
step 5 'Puertos'

CONFLICTS=()
for entry in "3000:Frontend Next.js" "4000:Backend Node" "8000:API Python"; do
    PORT="${entry%%:*}"; NAME="${entry##*:}"
    if ss -tlnp 2>/dev/null | grep -qE ":${PORT}[[:space:]]"; then
        PNAME=$(ss -tlnp 2>/dev/null | grep -E ":${PORT}[[:space:]]" | grep -oP 'users:\(\("[^"]+' | head -1 | cut -d'"' -f2 || echo "desconocido")
        CONFLICTS+=("  Puerto $PORT ($NAME): usado por '${PNAME}'")
        log "WARN" "Puerto $PORT ocupado por ${PNAME}"
    fi
done

if [[ ${#CONFLICTS[@]} -gt 0 ]]; then
    printf '\n'
    alrt "Conflictos de puerto detectados:"
    printf '%s\n' "${CONFLICTS[@]}"
    printf '\n'
    printf '  >> Continuar de todas formas? [S/N] (N): '
    read -r RESP
    [[ "${RESP^^}" != "S" ]] && fail "Abortado: cierra los procesos que ocupan los puertos." 6
    alrt "Continuando con puertos potencialmente en conflicto."
else
    ok "Puertos 3000, 4000, 8000 libres"
fi

# ════════════════════════════════════════════════════════════════════════════════
# PASO 5 — Arrancar servicios
# ════════════════════════════════════════════════════════════════════════════════
step 6 'MySQL y Apache'

# MySQL
if ! systemctl is-active --quiet "$MYSQL_SVC" 2>/dev/null; then
    nota "Arrancando $MYSQL_SVC..."
    systemctl start "$MYSQL_SVC" 2>&1 | tee -a "$LOG_FILE"
    sleep 4
fi

# Verificar conectividad MySQL — primero sin contraseña, luego pedir si falla
MYSQL_PASS=""
MYSQL_ARGS=(-u root)
MYSQL_OK=false

for i in {1..6}; do
    mysql "${MYSQL_ARGS[@]}" -e "SELECT 1;" &>/dev/null 2>&1 && { MYSQL_OK=true; break; }
    sleep 3
done

if ! $MYSQL_OK; then
    printf '\n  >> MySQL requiere contraseña. Introduce la contraseña de root de MySQL: '
    read -rs MYSQL_PASS
    printf '\n'
    MYSQL_ARGS=(-u root -p"${MYSQL_PASS}")
    for i in {1..3}; do
        mysql "${MYSQL_ARGS[@]}" -e "SELECT 1;" &>/dev/null 2>&1 && { MYSQL_OK=true; break; }
        sleep 2
    done
fi

$MYSQL_OK || fail "MySQL no responde. Verifica el servicio con: sudo systemctl status $MYSQL_SVC" 7
ok "MySQL en ejecución"

# ── Configurar acceso TCP a MySQL para contenedores Docker ────────────────────
# Por defecto en Ubuntu, root solo acepta conexiones por socket Unix, pero los
# contenedores se conectan por TCP a host.docker.internal:3306 (IP del bridge).
# Sin esto, los servicios Docker reciben "Access denied" o "Host not allowed".
nota "Configurando MySQL para aceptar conexiones desde los contenedores..."

# 1) Crear usuario root@'%' sin contraseña con permisos totales
mysql "${MYSQL_ARGS[@]}" >> "$LOG_FILE" 2>&1 <<EOF
CREATE USER IF NOT EXISTS 'root'@'%' IDENTIFIED BY '';
GRANT ALL PRIVILEGES ON *.* TO 'root'@'%' WITH GRANT OPTION;
FLUSH PRIVILEGES;
EOF

# 2) Localizar el archivo de configuración de MySQL/MariaDB
MYSQL_CNF=""
for candidate in \
    /etc/mysql/mysql.conf.d/mysqld.cnf \
    /etc/mysql/mariadb.conf.d/50-server.cnf \
    /etc/my.cnf.d/server.cnf \
    /etc/my.cnf; do
    [[ -f "$candidate" ]] && { MYSQL_CNF="$candidate"; break; }
done

# 3) Configurar bind-address = 0.0.0.0 para que escuche en todas las interfaces
if [[ -n "$MYSQL_CNF" ]]; then
    if grep -qE "^[[:space:]]*#?[[:space:]]*bind-address" "$MYSQL_CNF"; then
        sed -i 's|^[[:space:]]*#\?[[:space:]]*bind-address.*|bind-address = 0.0.0.0|' "$MYSQL_CNF"
    else
        sed -i '/^\[mysqld\]/a bind-address = 0.0.0.0' "$MYSQL_CNF"
    fi
    systemctl restart "$MYSQL_SVC" 2>&1 | tee -a "$LOG_FILE"
    sleep 4
    # Esperar a que MySQL vuelva a responder tras el restart
    for i in {1..6}; do
        mysql "${MYSQL_ARGS[@]}" -e "SELECT 1;" &>/dev/null && break
        sleep 2
    done
    ok "MySQL configurado para acceso TCP ($MYSQL_CNF)"
else
    alrt "No se encontró el archivo de configuración de MySQL; los contenedores pueden fallar al conectar."
fi

# Apache
if ! systemctl is-active --quiet "$APACHE_SVC" 2>/dev/null; then
    nota "Arrancando $APACHE_SVC..."
    systemctl start "$APACHE_SVC" 2>&1 | tee -a "$LOG_FILE"
    sleep 2
fi
systemctl is-active --quiet "$APACHE_SVC" 2>/dev/null \
    && ok "Apache en ejecución" \
    || alrt "Apache no arrancó (phpMyAdmin no estará disponible, pero la app puede funcionar)."

# ════════════════════════════════════════════════════════════════════════════════
# PASO 6 — Base de datos
# ════════════════════════════════════════════════════════════════════════════════
step 7 'Base de datos'

nota "Importando esquema SQL..."
if mysql "${MYSQL_ARGS[@]}" < "$RAIZ/sql.sql" 2>>"$LOG_FILE"; then
    ok "Base de datos importada"
else
    fail "Error al importar la base de datos. Revisa el log para ver el error exacto." 8
fi

# ════════════════════════════════════════════════════════════════════════════════
# PASO 7 — Docker Compose + Frontend
# ════════════════════════════════════════════════════════════════════════════════
step 8 'Contenedores Docker'

nota "Ejecutando docker compose up -d..."
nota "(La primera vez puede tardar varios minutos mientras se construyen las imágenes)"

cd "$RAIZ"
docker compose up -d --build 2>&1 | tee -a "$LOG_FILE" | while IFS= read -r line; do
    [[ -n "$line" ]] && printf '       %s\n' "$line"
done
COMPOSE_OK=${PIPESTATUS[0]}

if [[ $COMPOSE_OK -ne 0 ]]; then
    ERR=$(grep -i 'error\|failed' "$LOG_FILE" | tail -5 | sed 's/^/  /')
    fail "docker compose up falló.\n${ERR}\n\n  Ejecuta manualmente para ver el error completo:\n    cd \"$RAIZ\"\n    docker compose up --build" 9
fi
ok "Contenedores levantados"

# Esperar al frontend (max 3 min: 12s + 20 × 8s)
nota "Esperando al frontend (máximo 3 minutos)..."
sleep 12
FRONTEND_UP=false
for i in {1..20}; do
    curl -s --max-time 4 http://localhost:3000 -o /dev/null 2>/dev/null && { FRONTEND_UP=true; break; }
    [[ $i -eq 5 || $i -eq 10 ]] && nota "Esperando al frontend... ($((i*8+12))s / 172s)"
    sleep 8
done
$FRONTEND_UP || fail "El frontend no responde tras 3 minutos.\n  Revisa los logs: docker compose logs frontend-next\n  Log completo: $LOG_FILE" 9

# ── Fin ────────────────────────────────────────────────────────────────────────
log "INFO" "=== DESPLIEGUE COMPLETADO ==="

printf '\n  %b================================================%b\n' "$GREEN" "$RESET"
printf '     %b¡Listo!%b\n' "$GREEN" "$RESET"
printf '     %bAbre en tu navegador:%b http://localhost:3000\n' "$WHITE" "$RESET"
printf '  %b================================================%b\n\n' "$GREEN" "$RESET"

exit 0
