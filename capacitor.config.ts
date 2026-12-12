import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.futbolmenajeri2026.app',
  appName: 'Futbol Menajeri 2026',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#080d1a',
  },
};

export default config;
