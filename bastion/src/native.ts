// Le pont avec l'appli Android (android/.../BastionPlugin.java) : bouton Retour, arriere-plan, fermeture.
// Dans un navigateur (ou un vieil APK sans le pont), tout ceci ne fait rien.
import { Capacitor, registerPlugin } from '@capacitor/core';

interface BastionNative {
  quit(): Promise<void>;
  addListener(event: 'back' | 'pause' | 'resume', fn: () => void): Promise<unknown>;
}

const native = Capacitor.getPlatform() === 'android' ? registerPlugin<BastionNative>('Bastion') : null;

/** Ecoute un evenement de l'appli : 'back' (bouton Retour), 'pause' et 'resume' (premier plan). */
export function onNative(event: 'back' | 'pause' | 'resume', fn: () => void): void {
  try {
    native?.addListener(event, fn).catch(() => undefined);
  } catch { /* pas de pont : rien */ }
}

/** Ferme l'appli (la partie doit etre sauvegardee avant). */
export function quitApp(): void {
  try {
    native?.quit().catch(() => undefined);
  } catch { /* pas de pont : rien */ }
}
