import { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.gameboxd.app",
  appName: "Gameboxd",
  webDir: "www",
  server: {
    // 10.0.2.2 = localhost del PC visto desde el emulador Android
    url: "http://10.0.2.2:3000",
    cleartext: true,
    // Permite CORS desde cualquier origen
    allowNavigation: ["*"],
  },
  android: {
    allowMixedContent: true,
    // Permitir todas las solicitudes de red
    webContentsDebuggingEnabled: true,
  },
};

export default config;
