from cairosvg import svg2png
from pathlib import Path
art=Path('icons')
art.mkdir(exist_ok=True)
sky='''<defs>
<linearGradient id="sky" x2="0" y2="100%"><stop stop-color="#062535"/><stop offset=".54" stop-color="#09657a"/><stop offset=".72" stop-color="#f5803f"/><stop offset="1" stop-color="#082332"/></linearGradient>
<linearGradient id="flag" x2="0" y2="100%"><stop stop-color="#ffef87"/><stop offset="1" stop-color="#ff922d"/></linearGradient>
</defs><rect width="108" height="108" fill="url(#sky)"/>
<circle cx="54" cy="54" r="25" fill="url(#flag)"/>
<path d="M0 72L34 50 51 60 74 47 108 69V108H0" fill="#116775"/>
<path d="M0 73L25 63 48 69 84 54 108 62V108H0" fill="#143849"/>
<path d="M0 81L39 66 64 66 108 76V108H0" fill="#071d2b"/>'''
fg='''<g fill="#071d2b" stroke="#071d2b" stroke-width="2.5" stroke-linejoin="round">
<path d="M55 32l25 40H28z"/>
<path d="M55 21v19M23 70l8-12-5 1 7-11-3 1 6-12 6 13-4-1 6 11-4 0 7 11zm63 0-8-12 5 1-7-11 3 1-6-12-6 13 4-1-6 11 4 0-7 11z"/>
<path d="M56 21l17 5-17 5z" fill="#fc5033"/>
<path d="M54 33L76 70H32z" fill="#f29027"/><path d="M54 33L48 70H32z" fill="#ffda59"/>
<path d="M54 47L64 70H48z"/>
</g><path fill="#fff0ad" d="M52 68l3-10 3 10zM33 25l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM79 28l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>'''
def draw(name,pixels,content):
 svg='<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 108 108">'+content+'</svg>'
 svg2png(bytestring=svg.encode(),write_to=str(art/(name+'.png')),output_width=pixels,output_height=pixels)
for i,s in enumerate([1,1.5,2,3,4]):
 draw(['3z','I2','6h','cV','Gx'][i],int(s*108),sky)
 draw(['QZ','zr','Em','Lf','as'][i],int(s*108),fg)
 for rnd,names in [(False,['9w','yn','FS','RJ','o-']),(True,['zR','8c','wb','fO','Gc'])]:
  draw(names[i],int(s*48),'<clipPath id="cut"><rect width="108" height="108" rx="'+('54' if rnd else '22')+'"/></clipPath><g clip-path="url(#cut)"><g transform="translate(-19 -15) scale(1.35)">'+sky+fg+'</g></g>')
