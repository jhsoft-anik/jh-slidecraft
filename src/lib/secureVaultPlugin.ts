import { registerPlugin } from '@capacitor/core';

export interface SecureVaultPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  encrypt(options: { value: string }): Promise<{ value: string }>;
  decrypt(options: { value: string }): Promise<{ value: string }>;
}

export const SecureVault = registerPlugin<SecureVaultPlugin>('SecureVault');
