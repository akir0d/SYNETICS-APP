// Les allers-retours en pick-up entre la vallee et la ville : l'etat partage du voyage (sa propre
// cle, hors du profil que writeSave reecrit avec une liste de champs fixe), les chapitres termines,
// et la lecture seule de la sauvegarde de l'autre carte (son pick-up est-il repare ?).
// Toute erreur de stockage : on reste sur place, rien n'est perdu.

import { LEVEL, travelTo, type Level } from './level';
import { SAVE_KEYS } from './progress';

export const TRIP_KEY = 'dernier-bastion.voyage';
/** Les chapitres termines : leur propre cle (le profil est reecrit a chaque sauvegarde). */
export const CHAPTERS_KEY = 'dernier-bastion.chapitres';

/** `arrive` : la carte ou l'on vient d'arriver en pick-up (a consommer au demarrage). */
export interface TripState { v: 1; arrive: Level | null; trips: number; last: number }

const fresh = (): TripState => ({ v: 1, arrive: null, trips: 0, last: 0 });

export function readTrip(): TripState {
  try {
    const raw = localStorage.getItem(TRIP_KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as Partial<TripState> | null;
    if (!d || typeof d !== 'object') return fresh();
    return {
      v: 1,
      arrive: d.arrive === 'vallee' || d.arrive === 'ville' ? d.arrive : null,
      trips: typeof d.trips === 'number' && Number.isFinite(d.trips) ? Math.max(0, Math.floor(d.trips)) : 0,
      last: typeof d.last === 'number' && Number.isFinite(d.last) ? d.last : 0,
    };
  } catch {
    return fresh();
  }
}

function writeTrip(t: TripState): boolean {
  try {
    localStorage.setItem(TRIP_KEY, JSON.stringify(t));
    return true;
  } catch {
    return false;
  }
}

/** Retient un chapitre termine (une fois). */
export function markChapter(id: string): void {
  try {
    const raw = localStorage.getItem(CHAPTERS_KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    if (!list.includes(id)) list.push(id);
    localStorage.setItem(CHAPTERS_KEY, JSON.stringify(list));
  } catch { /* stockage indisponible : la partie, elle, garde save.won */ }
}

/**
 * Le pick-up de cette carte est-il repare, d'apres sa sauvegarde brute ? Lecture seule, jamais
 * d'ecriture. Vallee : `truck4` construit. Ville : `pickup3` construit et fin du chapitre 2 vue.
 */
export function pickupReady(level: Level): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEYS[level]);
    if (!raw) return false;
    const d = JSON.parse(raw) as { built?: unknown; seen?: unknown } | null;
    if (!d || typeof d !== 'object') return false;
    const built = Array.isArray(d.built) ? d.built : [];
    const seen = Array.isArray(d.seen) ? d.seen : [];
    return level === 'vallee' ? built.includes('truck4') : built.includes('pickup3') && seen.includes('ch2-fin');
  } catch {
    return false;
  }
}

/** Part en pick-up pour `dest` (la sauvegarde de la carte quittee doit etre ecrite avant). */
export function departTo(dest: Level): void {
  const t = readTrip();
  t.arrive = dest;
  t.trips++;
  t.last = Date.now();
  writeTrip(t);
  travelTo(dest);
}

/** Au demarrage : vient-on d'arriver ici en pick-up ? (le drapeau est consomme). */
export function takeArrival(): boolean {
  const t = readTrip();
  if (t.arrive !== LEVEL) return false;
  t.arrive = null;
  writeTrip(t);
  return true;
}

/** La ville a-t-elle deja vu la Chute du Refuge (sinon, le Refuge appelle encore a l'aide) ? */
export function refugeFallen(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEYS.ville);
    const d = raw ? (JSON.parse(raw) as { city?: { intro?: unknown } } | null) : null;
    return d?.city?.intro === 'done';
  } catch {
    return false;
  }
}
