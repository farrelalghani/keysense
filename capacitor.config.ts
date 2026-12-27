import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.keysense.app',
  appName: 'KeySense',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    // Native microphone permissions are configured in:
    // Android: android/app/src/main/AndroidManifest.xml -> android.permission.RECORD_AUDIO
    // iOS: ios/App/App/Info.plist -> NSMicrophoneUsageDescription
  },
};

export default config;
