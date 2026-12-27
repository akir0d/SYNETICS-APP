// The simulation and persisted data keep their original identifiers and text.
// The display layer only writes plain text nodes and accessibility attributes.
const language26=(()=>{
 const key='db.language26';
 let language='fr';
 try{if(window.localStorage[key]==='en')language='en'}catch{}
 const originals=new WeakMap(),attrs=new WeakMap(),memo=new Map(),paint=[];
 const entries=CATALOG26;
 const clean=s=>s.replace(/[\u00a0\s]+/g,' ').replace(/'/g,'’').trim();
 const lower=s=>s.toLocaleLowerCase('fr');
 const exact=new Map(),fixed=new Map(),dynamic=[];
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 for(const [a,b] of Object.entries(entries)){
    const k=clean(a);
    if(k.includes('§')){
      const parts=k.split(/§+/);
      if(!/[a-zÀ-ž]{2}/i.test(k))continue;
      dynamic.push([new RegExp('^'+parts.map(escape).join('(.{1,100}?)')+'$','iu'),b.replace(/§+/g,'§'),k.length]);continue
    }
    exact.set(k,b);
    if(!fixed.has(lower(k)))fixed.set(lower(k),b)
 }
 dynamic.sort((a,b)=>b[2]-a[2]);
 const fragments=Array.from(fixed.keys()).filter(s=>s.length>=2&&s.length<150).sort((a,b)=>b.length-a.length);
 const finder=new RegExp('(^|[^a-zà-öø-ÿœ])('+fragments.map(escape).join('|')+')(?=$|[^a-zà-öø-ÿœ])','giu');
 const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
 function part(raw){
    const value=exact.get(raw)??fixed.get(lower(raw));
    if(!value)return raw;
    if(raw===raw.toUpperCase()&&raw!==lower(raw))return value.toUpperCase();
    if(exact.has(raw))return value;
    if(raw===lower(raw))return value.charAt(0).toLowerCase()+value.slice(1);
    return title(value)
 }
 function convert(raw,depth=0){
    const src=clean(raw);
    if(!src||!/[a-zÀ-ž]/i.test(src))return raw;
    if(exact.has(src))return exact.get(src);
    if(fixed.has(lower(src)))return part(src);
    if(depth<3&&src.length<300){
      const suffix=src.match(/^(.+?)(\s*\([^()]*\d+\s*\/\s*\d+\)|\s+\d+\s*\/\s*\d+)$/);
      if(suffix)return convert(suffix[1],depth+1)+suffix[2];
      for(const [pattern,out] of dynamic){
        const m=pattern.exec(src);if(!m)continue;
        let i=1;
        return out.replace(/§/g,()=>convert(m[i++],depth+1))
      }
    }
    return src.replace(finder,(_,prefix,hit)=>prefix+part(hit))
 }
 function translate(raw){
    if(language==='fr'||typeof raw!=='string'||!/[A-Za-zÀ-ž]|\d,\d|\d %/.test(raw))return raw;
    if(memo.has(raw))return memo.get(raw);
    const value=raw.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,a,t,b)=>a+convert(t)+b)
      .replace(/(\d),(\d)(?!\d\d)/g,'$1.$2').replace(/(\d) j\b/gi,'$1 d').replace(/(\d) %/g,'$1%');
    if(memo.size>=1200)memo.clear();memo.set(raw,value);return value
 }
 function localText(node){
   if(!node.parentElement||node.parentElement.matches('script,style,noscript,svg,[data-native26]'))return;
   const now=node.data,last=originals.get(node);
   const from=last&&last.out===now?last.from:now;
   const out=language==="en"&&from==="Portée"&&node.parentElement.matches("button.btn")?"Equipped":translate(from);
   if(out!==now)node.data=out;
   if(out!==from)originals.set(node,{from,out});else if(last)originals.delete(node)
 }
 function localAttrs(el){
   for(const name of ['aria-label','title','placeholder']){
     const now=el.getAttribute(name);if(!now)continue;
     const last=attrs.get(el)?.[name];
     const from=last&&last.out===now?last.from:now;
     const out=translate(from);
     if(now!==out)el.setAttribute(name,out);
     if(from!==out){if(!attrs.has(el))attrs.set(el,{});attrs.get(el)[name]={from,out}}
     else if(last)delete attrs.get(el)[name]
   }
 }
 function scan(node){
   if(node.nodeType===3){localText(node);return}
   if(node.nodeType!==1||node.matches('script,style,svg,noscript'))return;
   localAttrs(node);
   const it=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
   while(it.nextNode())localText(it.currentNode);
   for(const el of node.querySelectorAll('[aria-label],[title],[placeholder]'))localAttrs(el)
 }
 const watcher=new MutationObserver(changes=>{
    for(const c of changes){
      if(!c.target.isConnected)continue;
      if(c.type==='attributes')localAttrs(c.target);
      else if(c.type==='characterData')localText(c.target);
      else for(const n of c.addedNodes)if(n.isConnected)scan(n)
    }
 });
 function set(code,save=true){
    language=code==='en'?'en':'fr';
    if(save)try{window.localStorage[key]=language}catch{}
    document.documentElement.lang=language;
    watcher.disconnect();scan(document.body);
    for(const fn of paint)fn();
    for(const b of document.querySelectorAll('[data-locale26]'))b.setAttribute('aria-pressed',String(b.dataset.locale26===language));
    if(language==="en")watcher.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder']})
 }
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
 function picker(home){
   return '<div class="langs26 '+(home?'start26':'pref26')+'" role="group" aria-label="Langue">'+icon+(home?'':'<span>Langue</span>')+
      ['fr','en'].map(code=>'<button type="button" aria-pressed="'+(code===language)+'" data-native26 lang="'+code+'" data-locale26="'+code+'" aria-label="'+(code==='fr'?'Français':'English')+'">'+(home?code.toUpperCase():code==='fr'?'Français':'English')+'</button>').join('')+'</div>'
 }
 document.getElementById('cover').insertAdjacentHTML('beforeend',picker(true));
 document.addEventListener('click',event=>{
    const b=event.target.closest('[data-locale26]');if(!b)return;
    event.preventDefault();event.stopPropagation();set(b.dataset.locale26)
 },true);
 set(language,false);
 return {translate,picker,paint,get code(){return language},source(el){
    const node=el?.firstChild;if(!node)return el?.textContent;
    const prev=originals.get(node);return prev&&prev.out===node.data?prev.from:el.textContent
 }}
})();
