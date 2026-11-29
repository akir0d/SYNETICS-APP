// Blocs de navigation de la ville (layout.ts CITY_BLOCKS, version 0.23 : sans l'angle d'immeuble du depot).
export const BLOCKS = [
  { x0: -60, x1: -24, z0: -60, z1: -12 }, // l'hopital et, au nord, hors limites
  { x0: -19, x1: -4, z0: -30, z1: -20 }, // ilot nord-ouest (pharmacie, laverie)
  { x0: 4, x1: 19, z0: -30, z1: -20 }, // ilot nord-est (quincaillerie, bureaux)
  { x0: 4, x1: 19, z0: -60, z1: -36 }, // l'immeuble de l'avenue
  { x0: 23, x1: 29, z0: -21, z1: -11.5 }, // la travee effondree (la rampe)
  { x0: -60, x1: -4, z0: 20.8, z1: 26.5 }, // le bouchon, voies sud (ouest de la trouee)
  { x0: 8, x1: 23.5, z0: 20.8, z1: 26.5 }, // le bouchon, voies sud (est de la trouee)
  { x0: -7.15, x1: -4.45, z0: -40.4, z1: -36.85 }, // la bouche de metro
];
