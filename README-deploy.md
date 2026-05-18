# Gameboxd — Despliegue Local (Windows)

## Requisitos mínimos

| Requisito | Detalle |
|-----------|---------|
| Sistema operativo | Windows 10 build 1809 (octubre 2018) o superior, Windows 11 cualquier versión |
| Arquitectura | 64 bits |
| Virtualización | Intel VT-x o AMD-V habilitada en la BIOS |
| Espacio libre | 10 GB mínimo en la unidad del proyecto |
| Internet | Necesario la primera vez para descargar dependencias |
| Cuenta | Con permisos de administrador local |

El script instala automáticamente lo que falte: Node.js, XAMPP, Docker Desktop, WSL2.

---

## Qué hace el script paso a paso

`Ejecutable/iniciar_gameboxd.bat` se eleva a administrador y delega el trabajo a `Ejecutable/helpers.ps1`:

| Paso | Acción |
|------|--------|
| 0 — Preflight | Comprueba versión de Windows, arquitectura 64-bit, virtualización en BIOS, espacio en disco, conectividad y que todos los archivos del proyecto estén presentes |
| 1 — WSL2 | Verifica que WSL2 esté instalado; si no, lo instala (`wsl --install`) y reinicia el equipo automáticamente |
| 2 — Node.js | Instala Node.js LTS si no está presente: intenta primero `winget`, luego Chocolatey, y por último descarga el MSI directamente de nodejs.org |
| 3 — Docker Desktop | Descarga e instala Docker Desktop si no está; arranca el daemon si está parado; configura un mirror de Docker Hub para evitar bloqueos CDN |
| 4 — XAMPP | Localiza XAMPP en el registro de Windows y en todas las unidades; si no lo encuentra, lo descarga e instala |
| 5 — Puertos | Comprueba con `Get-NetTCPConnection` si los puertos 80, 3000, 3306, 4000 y 8000 están libres; informa del proceso que los ocupa |
| 6 — MySQL y Apache | Arranca MySQL y Apache (vía servicio Windows si está registrado, o directamente con `mysqld --standalone` / `httpd.exe`); gestiona la contraseña de root si está configurada |
| 7 — Base de datos | Importa `sql.sql` en MySQL usando redirección de stdin nativa (sin shell intermedio) |
| 8 — Docker Compose | Ejecuta `docker compose up -d --build`; espera hasta 3 minutos a que el frontend responda en `http://localhost:3000` y abre el navegador |

Todo lo que ocurre se registra en **`deploy.log`** en la raíz del proyecto.

---

## Modo silencioso (--auto)

```
iniciar_gameboxd.bat --auto
```

Sin preguntas interactivas: asume respuestas conservadoras (no instala si no sabe, aborta con código de error en lugar de pedir input).
Útil para CI o despliegue desatendido.

---

## Cómo leer `deploy.log`

El archivo se encuentra en la carpeta raíz del proyecto (`deploy.log`).
Cada línea tiene el formato:

```
HH:mm:ss [NIVEL] Mensaje
```

Niveles: `INFO` (normal), `WARN` (aviso no fatal), `ERROR` (fallo que aborta).

Para ver solo los errores:
```powershell
Select-String -Path deploy.log -Pattern '\[ERROR\]|\[WARN\]'
```

Para seguir el log en tiempo real durante el despliegue:
```powershell
Get-Content deploy.log -Wait -Tail 20
```

---

## Troubleshooting — errores más comunes

### 1. «La ventana se cierra sola antes de mostrar nada»
El script no obtuvo privilegios de administrador. Asegúrate de hacer clic en **«Sí»** cuando Windows pida confirmación de UAC. Si el diálogo no aparece, haz clic derecho en el `.bat` → *Ejecutar como administrador*.

### 2. «Docker no arranca en 5 minutos»
Causas más frecuentes:
- **Virtualización deshabilitada en BIOS**: entra en la BIOS (normalmente F2/Del al arrancar) y activa *Intel Virtualization Technology (VT-x)* o *AMD-V*.
- **WSL2 no actualizado**: abre una terminal de admin y ejecuta `wsl --update`.
- **Windows 10 Home sin WSL2**: ejecuta `wsl --install` en una terminal de admin y reinicia.
- **Hyper-V en conflicto con otro software de virtualización** (VMware, VirtualBox): puede requerir configuración adicional.

### 3. «MySQL no responde»
- Abre el **Panel de control de XAMPP** (`C:\xampp\xampp-control.exe`) y pulsa *Start* en MySQL.
- Si dice «Port 3306 in use», otro proceso (normalmente MySQL Server instalado por separado) ya ocupa ese puerto. Ciérralo o cambia el puerto en `my.ini`.
- Si root tiene contraseña y no la conoces, puedes resetearla siguiendo la [documentación de XAMPP](https://www.apachefriends.org/faq_windows.html).

### 4. «Error al importar la base de datos»
- Comprueba que `sql.sql` existe en la raíz del proyecto.
- Revisa `deploy.log` para ver el mensaje de error exacto de MySQL.
- Si el error es de permisos, asegúrate de que el usuario `root` de MySQL tiene todos los privilegios: `GRANT ALL ON *.* TO 'root'@'localhost';`

### 5. «El frontend no responde tras 3 minutos»
- Ejecuta `docker compose logs frontend-next` para ver qué está fallando dentro del contenedor.
- Comprueba que `credenciales.env` existe y tiene todas las variables necesarias.
- Ejecuta `docker compose ps` para ver el estado de los contenedores.
- Si el contenedor está en `Exit`, prueba `docker compose up --build` manualmente para ver el error completo.

### 6. «Puertos ocupados»
El script muestra el PID y el proceso que ocupa cada puerto. Para liberar un puerto:
```powershell
# Ver qué proceso usa el puerto (ej: 3000)
Get-NetTCPConnection -LocalPort 3000 -State Listen | Select-Object OwningProcess
# Terminarlo (sustituye <PID> por el número)
Stop-Process -Id <PID> -Force
```

---

## Archivos generados / modificados por el script

| Archivo | Descripción |
|---------|-------------|
| `deploy.log` | Log completo de cada ejecución (se añade al final, no se sobreescribe) |
| `%APPDATA%\Docker\settings.json` | Se añade el mirror `mirror.gcr.io` si no estaba configurado |
| `HKCU:\...\RunOnce\GameboxdSetup` | Clave temporal para reanudar tras reinicio; se elimina automáticamente al ejecutarse |

---

## Detener la aplicación

Los contenedores Docker siguen corriendo en segundo plano tras cerrar la ventana del script.
Para detenerlos:
```
docker compose down
```
Ejecutar desde la carpeta raíz del proyecto o desde Docker Desktop → *Containers*.
