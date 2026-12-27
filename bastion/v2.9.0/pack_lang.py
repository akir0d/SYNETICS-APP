"""Met à jour les traductions dans les deux éditions avant de lancer build.py."""
from pathlib import Path
import json
root = Path(__file__).resolve().parent
catalog = json.loads((root/'en26.json').read_text(encoding='utf-8'))
for key,value in catalog.items():
    if not isinstance(value,str) or key.count('§') != value.count('§'):
        raise ValueError(f'Vérifier la traduction de {key!r}')
data = json.dumps(catalog,ensure_ascii=True,separators=(',',':'))
template = (root/'lang26.js').read_text(encoding='utf-8')
assert template.count('CATALOG26')==1
script = template.replace('CATALOG26',data).strip()
for folder in [root/'normal',root/'assets/public/assets']:
    path = next(folder.glob('index*.js'))
    text = path.read_text(encoding='utf-8')
    start = text.index('// The simulation and persisted data keep')
    end = text.index('class ZP {',start)
    path.write_text(text[:start]+script+'\n\n'+text[end:],encoding='utf-8')
    print(path.name, len(catalog))
