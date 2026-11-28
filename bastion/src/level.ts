// Deux cartes : la vallee (chapitre 1) et la ville (chapitre 2). La carte est choisie au
// lancement ; changer de carte recharge le jeu (chaque carte a sa sauvegarde, le profil
// — gemmes, tenues, armes — est partage).

export type Level = 'vallee' | 'ville';

const KEY = 'dernier-bastion.niveau';

export const LEVEL: Level = (() => {
  try {
    return localStorage.getItem(KEY) === 'ville' ? 'ville' : 'vallee';
  } catch {
    return 'vallee';
  }
})();

/** Part pour l'autre carte (la sauvegarde en cours doit etre ecrite avant). */
export function travelTo(level: Level): void {
  try { localStorage.setItem(KEY, level); } catch { /* stockage indisponible : on reste */ }
  location.reload();
}
