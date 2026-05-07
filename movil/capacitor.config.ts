import { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.gameboxd.app",
  appName: "Gameboxd",
  webDir: "www",
  server: {
    // 10.0.2.2 = localhost del PC visto desde el emulador Android
    url: "http://10.0.2.2:3000",
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
