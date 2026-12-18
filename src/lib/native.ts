import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export async function initNativeChrome(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    document.documentElement.dataset.platform = 'web';
    return;
  }

  document.documentElement.dataset.platform = Capacitor.getPlatform();

  await Promise.allSettled([
    StatusBar.setStyle({ style: Style.Light }),
    StatusBar.setBackgroundColor({ color: '#FFFFFF' }),
    SplashScreen.hide(),
  ]);
}
