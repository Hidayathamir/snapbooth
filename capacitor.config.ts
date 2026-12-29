import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.snapbooth.app',
  appName: 'Snapbooth',
  webDir: 'dist',
  // Light icons on the dark booth.
  plugins: { SystemBars: { style: 'DARK' } }
};

export default config;
