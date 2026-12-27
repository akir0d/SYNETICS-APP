"""Reconstruction à partir du conteneur Capacitor original, avec Python 3.10+."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import base64, json, struct, re, sys, hashlib
root=Path(__file__).resolve().parent
src=root/'assets/public'
clean='--sans-tests' in sys.argv[1:]
args=[arg for arg in sys.argv[1:] if arg!='--sans-tests']
out=Path(args[0]) if args else root/('dist-public' if clean else 'dist')
if clean:
    import tempfile,shutil
    temp=tempfile.TemporaryDirectory()
    target=Path(temp.name)/'assets'/'public'
    shutil.copytree(src,target)
    shutil.copyfile(root/'normal/edition.css',target/'edition.css')
    script=next((target/'assets').glob('index*.js'))
    clean_js=(root/'normal'/script.name).read_text().replace('1.2.0<br>La progression','2.9.0<br>La progression')
    assert 'labSession' not in clean_js and 'window.inspectPlay' not in clean_js
    script.write_text(clean_js)
    src=target
out.mkdir(parents=True,exist_ok=True)
original=root/'base.apk'
edition='com.dernierbastion.jeu.monde'
version='2.9.0'
code=290
def replace_utf16(data,old,new):
    a=old.encode('utf-16le')
    b=new.encode('utf-16le')
    assert len(a)==len(b) and a in data
    return data.replace(a,b)
def manifest(data):
    data=replace_utf16(data,'com.dernierbastion.jeu.debug',edition)
    old=struct.pack('<H',6)+'0.27.1'.encode('utf-16le')
    new=struct.pack('<H',len(version))+version.encode('utf-16le')
    assert len(new)<=len(old) and data.count(old)==1
    data=data.replace(old,new.ljust(len(old),b'\0'))
    assert struct.unpack_from('<I',data,3584)[0]==55
    return data[:3584]+struct.pack('<I',code)+data[3588:]
def apk():
    assert hashlib.sha256(original.read_bytes()).hexdigest()=='b1c02a381e42ea52889b0f3e04ef3994e48ddcc51b80e817565776acb8cab9d1', 'APK de base inattendu'
    with ZipFile(original) as base, ZipFile(out/'non-signe.apk','w',compression=ZIP_DEFLATED,compresslevel=8) as apk:
        for entry in base.infolist():
            name=entry.filename
            if name.startswith('assets/public/') or name in ('META-INF/CERT.RSA','META-INF/CERT.SF','META-INF/MANIFEST.MF'):continue
            data=base.read(name)
            if name=='AndroidManifest.xml':data=manifest(data)
            if name=='resources.arsc':data=replace_utf16(data,'com.dernierbastion.jeu.debug',edition)
            if name=='assets/capacitor.config.json':
                config=json.loads(data)
                config.update(appId=edition,backgroundColor='#072532')
                data=json.dumps(config).encode()
            if name.startswith('res/') and (root/'icons'/Path(name).name).is_file():
                data=(root/'icons'/Path(name).name).read_bytes()
            info=ZipInfo(name)
            info.compress_type=entry.compress_type
            if info.compress_type==ZIP_STORED:
                offset=apk.fp.tell()+30+len(name.encode())
                if offset%4: info.extra=struct.pack('<HH',0xd935,-offset%4)+bytes(-offset%4)
            apk.writestr(info,data)
        for p in sorted(src.rglob('*')):
            if p.is_file():apk.write(p,'assets/public/'+p.relative_to(src).as_posix())
def standalone():
    def uri(p,mime):
        return "data:"+mime+";base64,"+base64.b64encode(p.read_bytes()).decode()
    html=(src/'index.html').read_text()
    html=re.sub('<link rel="preload"[^>]+>','',html)
    js=next((src/'assets').glob('index*.js')).read_text()
    for audio in (src/'audio').glob('*.ogg'):
        assert js.count('audio/'+audio.name)==1
        js=js.replace('audio/'+audio.name,uri(audio,'audio/ogg'))
    assert 'window.testGame' not in js and 'window.inspectPlay' not in js and 'window.stage=' not in js
    html=re.sub('<script type="module"[^>]+></script>','',html)
    html=html.replace('</body>','<script type="module">'+js.replace('</script','<\\/script')+'</script></body>')
    def sheet(m):
        p=src/m[1]
        def url(m):
            asset=p.parent/m[1]
            return 'url('+uri(asset,'font/'+asset.suffix[1:])+')'
        css=re.sub(r'url\(([^)]+\.woff2?)\)',url,p.read_text()).replace('url(vallee.png)','var(--art)')
        return '<style>'+css+'</style>'
    html=re.sub(r'<link rel="stylesheet" (?:crossorigin )?href="([^"]+)">',sheet,html)
    html=html.replace('src="vallee.png"','src="'+uri(src/'vallee.png','image/png')+'"')
    (out/'Dernier-Bastion.html').write_text(html)
if __name__=='__main__':
    standalone()
    apk()
