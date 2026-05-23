# Gameboxd Mobile (Android)

Wrapper Android de la app web usando Capacitor 6. Es un extra del TFG — la aplicación principal corre en el navegador.

## Requisitos previos

- [Node.js](https://nodejs.org) 18+
- [Android Studio](https://developer.android.com/studio) con Android SDK API 34
- El frontend corriendo en `http://localhost:3000` (via Docker o `npm run dev`)

---

## Windows

```powershell
# 1. Instalar dependencias de Capacitor
cd movil
npm install

# 2. Generar archivos del proyecto Android (necesario tras cada npm install)
npx cap sync android

# 3. Abrir en Android Studio
npx cap open android
```

---

## Linux

```bash
# 1. Instalar dependencias de Capacitor
cd movil
npm install

# 2. Generar archivos del proyecto Android (necesario tras cada npm install)
npx cap sync android

# 3. Abrir en Android Studio
npx cap open android
```

> En Linux asegúrate de que Android Studio está en el PATH. Si lo instalaste con el instalador oficial, añade esto a tu `~/.bashrc` o `~/.zshrc`:
> ```bash
> export PATH="$PATH:$HOME/android-studio/bin"
> ```

---

## Importante

Los pasos 1 y 2 son obligatorios antes de abrir el proyecto en Android Studio.
Sin ellos Gradle fallará con errores de directorios inexistentes.

## Funcionamiento

La app carga `http://10.0.2.2:3000` desde el emulador, que apunta al `localhost:3000` del PC.
El frontend de Gameboxd debe estar corriendo para que la app muestre contenido.
