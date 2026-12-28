#!/usr/bin/env python3
"""Correctif 2.16.1 : « Gérer les matériaux » ouvrait la pause au lieu de la page de vente.

La page des matériaux réservés teste tous les produits du jeu ; en ville, ceux de la vallée (bois,
blé, pain, poisson) n'ont pas de bac à l'étal et le test plantait, laissant la page précédente à
l'écran. On teste d'abord le sac, et un produit sans bac n'est jamais vendable.
La puce de la caravane remonte quand le bouton de chantier ou de stock est affiché.
Marqueur /*p2161*/. Doit passer après patch216.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p2161*/'

PATCHES = [
    (" const canTrade=k=>tu(k)>0&&!eu(k)&&Y.stack.has(k);",
     " const canTrade=k=>{" + MARK + "try{return Y.stack.has(k)&&tu(k)>0&&!eu(k)}catch(e){return false}};"),
]

CSS_ADD = '\n' + MARK + '\nbody.at-work #car29{bottom:calc(var(--safe-bottom,0px) + 168px)}\n'


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p216*/' not in s:
            sys.exit(f'{path}: patch216 absent')
        for old, new in PATCHES:
            n = s.count(old)
            if n != 1:
                sys.exit(f'{path.name} ({path.parent.name}): ancre trouvée {n} fois : {old[:70]!r}')
            s = s.replace(old, new, 1)
        path.write_text(s, encoding='utf-8')
        print('patché', path)
    for path in CSS:
        c = path.read_text(encoding='utf-8')
        if MARK not in c:
            path.write_text(c.rstrip('\n') + CSS_ADD, encoding='utf-8')
            print('css', path)


if __name__ == '__main__':
    main()
