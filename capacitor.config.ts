import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.skillsync.os",
  appName: "SkillSync",
  webDir: "dist/client",
  server: {
    androidScheme: "https",
    // Shown instead of a broken app when the phone's WebView is too old.
    errorPath: "webview-help.html",
  },
  android: {
    backgroundColor: "#3346ff",
    // Tailwind 4 needs cascade layers, @property and color-mix().
    minWebViewVersion: 111,
  },
  plugins: {
    // White bar icons over the cobalt start; the app takes over from there.
    SystemBars: { style: "DARK" },
  },
};

export default config;
