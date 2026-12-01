
const LOGO="/assets/logo.jpg";
const $=s=>document.querySelector(s),esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=n=>(+n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let seller=null,uid='local',store=null,tab='resumo',cat='',step=2,paid=null,cart=[],panelDataCache=null,adminDataCache=null,announcementState=[];
try{cart=JSON.parse(sessionStorage.getItem('sc')||'[]')}catch(e){}
const saveCart=()=>{try{sessionStorage.setItem('sc',JSON.stringify(cart))}catch(e){}};
// ---- camada de dados: TUDO vive no servidor (preços, taxas, bloqueio, sessão). O navegador só exibe.
const API=async(m,u,b)=>{if(m!=='GET'){panelDataCache=null;adminDataCache=null}const r=await fetch('/api'+u,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json','X-Requested-With':'saturn',...(viewAs&&!u.startsWith('/admin')?{'X-View-As':viewAs}:{})},body:b===undefined?undefined:JSON.stringify(b)});let j=null;try{j=await r.json()}catch(e){}if(!r.ok){const e=new Error((j&&j.error)||'Erro de rede. Tente novamente.');e.status=r.status;e.data=j;throw e}return j};
const UI_THEME_KEY='saturn-ui-theme';let uiTheme='dark';try{uiTheme=localStorage.getItem(UI_THEME_KEY)==='light'?'light':'dark'}catch(e){}document.documentElement.dataset.uiTheme=uiTheme;const themeMeta=document.querySelector('meta[name="theme-color"]');if(themeMeta)themeMeta.setAttribute('content',uiTheme==='light'?'#f5f2f9':'#07030f');
let viewAs=sessionStorage.getItem('va')||null;
function vaBanner(){let e=document.getElementById('vab');if(!viewAs||typeof seller==='undefined'||!seller){if(e)e.remove();return}if(!e){e=document.createElement('div');e.id='vab';e.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99;background:#1a0b38;border:1px solid #b45cff;border-radius:99px;padding:8px 10px 8px 18px;color:#fff;font:600 13px Inter,sans-serif;display:flex;gap:12px;align-items:center;box-shadow:0 8px 30px #000a';document.body.appendChild(e)}e.innerHTML='Visualizando <b>'+esc(seller.name)+'</b> · somente leitura <button class="btn s" onclick="exitView()">Voltar ao admin</button>'}
function viewSeller(id){viewAs=id;sessionStorage.setItem('va',id);pg='inicio';cur=null;if(location.hash==='#painel')panel();else location.hash='painel'}
function exitView(){viewAs=null;sessionStorage.removeItem('va');vaBanner();if(location.hash==='#admin')admin();else location.hash='admin'}
const CFG=()=>window.__CFG||{};
function pixelScript(src,key){let s=document.querySelector(`script[data-saturn-pixel="${key}"]`);if(s)return s;s=document.createElement('script');s.async=true;s.src=src;s.dataset.saturnPixel=key;s.dataset.saturnState='loading';s.addEventListener('load',()=>s.dataset.saturnState='loaded',{once:true});s.addEventListener('error',()=>s.dataset.saturnState='blocked',{once:true});document.head.appendChild(s);return s}
function setupStorePixels(s){const p=s&&s.pixels||{};window._saturnPixels=p;window._saturnPixelStoreId=s&&s.id||'';
 if(/^\d{5,32}$/.test(p.meta||'')){const ids=window._saturnMetaIds||(window._saturnMetaIds=new Set());if(!window.fbq){const f=function(){f.callMethod?f.callMethod.apply(f,arguments):f.queue.push(arguments)};f.queue=[];f.loaded=true;f.version='2.0';window.fbq=f}if(!ids.has(p.meta)){window.fbq('init',p.meta);ids.add(p.meta)}pixelScript('https://connect.facebook.net/en_US/fbevents.js','meta')}
 if(/^[A-Za-z0-9_-]{5,64}$/.test(p.tiktok||'')){if(!window.ttq){const t=window.ttq=[];t.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie'];t.setAndDefer=(obj,name)=>{obj[name]=function(){obj.push([name].concat(Array.from(arguments)))}};for(const name of t.methods)t.setAndDefer(t,name);t.instance=id=>{const instance=t._i[id]||[];for(const name of t.methods)t.setAndDefer(instance,name);return instance};t.load=id=>{if(t._i&&t._i[id])return;t._i=t._i||{};t._i[id]=[];t._i[id]._u='https://analytics.tiktok.com/i18n/pixel/events.js';t._t=t._t||{};t._t[id]=Date.now();t._o=t._o||{};t._o[id]={};pixelScript(t._i[id]._u+'?sdkid='+encodeURIComponent(id)+'&lib=ttq','tiktok')}}if(!window.ttq._i||!window.ttq._i[p.tiktok])window.ttq.load(p.tiktok)}
 if(/^AW-\d{5,20}$/.test(p.googleAds||'')){const ids=window._saturnGoogleIds||(window._saturnGoogleIds=new Set());if(!window.gtag){window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};window.gtag('js',new Date())}if(!ids.has(p.googleAds)){window.gtag('config',p.googleAds,{send_page_view:false});ids.add(p.googleAds)}pixelScript('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(p.googleAds),'google-ads')}
}
function trackStoreEvent(name,data={}){const p=window._saturnPixels||{},eventData={...data,currency:data.currency||'BRL'},sent={meta:false,tiktok:false,googleAds:false};if(/^\d{5,32}$/.test(p.meta||'')&&window.fbq){window.fbq('trackSingle',p.meta,name,eventData);sent.meta=true}if(/^[A-Za-z0-9_-]{5,64}$/.test(p.tiktok||'')&&window.ttq){name==='PageView'?window.ttq.instance(p.tiktok).page():window.ttq.instance(p.tiktok).track(name,eventData);sent.tiktok=true}if(/^AW-\d{5,20}$/.test(p.googleAds||'')&&p.googleAdsLabel&&name==='Purchase'&&window.gtag){window.gtag('event','conversion',{send_to:p.googleAds+'/'+p.googleAdsLabel,value:Number(data.value)||0,currency:'BRL',transaction_id:String(data.transaction_id||'')});sent.googleAds=true}if(Array.isArray(window._saturnPixelTestLog))window._saturnPixelTestLog.push({name,sent});return sent}
function trackStorePage(key){if(window._saturnPageKey===key)return;window._saturnPageKey=key;trackStoreEvent('PageView')}
function pixelItemsPayload(items,value){const rows=(items||[]).map(x=>({id:String(x.id||''),name:String(x.name||x.content_name||''),qty:Math.max(1,Number(x.qty||x.quantity)||1),price:Number(x.price??x.item_price)||0})).filter(x=>x.id);const sum=rows.reduce((n,x)=>n+x.price*x.qty,0);return{content_ids:rows.map(x=>x.id),contents:rows.map(x=>({id:x.id,content_id:x.id,content_name:x.name,quantity:x.qty,item_price:x.price,price:x.price})),content_type:'product',content_name:rows.map(x=>x.name).filter(Boolean).join(', '),num_items:rows.reduce((n,x)=>n+x.qty,0),value:Number.isFinite(Number(value))?Number(value):sum,currency:'BRL'}}
function trackStoreCheckout(id){const key=id+':'+cart.filter(x=>x.store===id).map(x=>x.id+'x'+x.qty).sort().join('|');if(window._saturnCheckoutKey===key)return;window._saturnCheckoutKey=key;const items=cart.filter(x=>x.store===id);trackStoreEvent('InitiateCheckout',pixelItemsPayload(items,items.reduce((n,x)=>n+x.price*x.qty,0)))}
function trackProductView(id){const p=(window._pr||[]).find(x=>x.id===id);if(!p)return false;const key=(window._saturnPixelStoreId||'')+':'+id,seen=window._saturnViewedProducts||(window._saturnViewedProducts=new Set());if(seen.has(key))return false;seen.add(key);trackStoreEvent('ViewContent',pixelItemsPayload([{...p,qty:1}]));return true}
function observePixelProducts(){if(!('IntersectionObserver'in window))return;window._saturnProductObserver?.disconnect();window._saturnProductObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){trackProductView(entry.target.dataset.pixelProduct);window._saturnProductObserver.unobserve(entry.target)}}},{threshold:.35});document.querySelectorAll('[data-pixel-product]').forEach(e=>window._saturnProductObserver.observe(e))}
function pixelScriptState(key){const s=document.querySelector(`script[data-saturn-pixel="${key}"]`);return s&&s.dataset.saturnState||'missing'}
function runStorePixelTest(s,products){const token=new URLSearchParams(location.search).get('saturnPixelTest');if(!token||!window.opener||window._saturnPixelTestRun===token)return;window._saturnPixelTestRun=token;const p=(products||[])[0];if(p){trackProductView(p.id);const item=pixelItemsPayload([{...p,qty:1}]);trackStoreEvent('AddToCart',item);trackStoreEvent('InitiateCheckout',item)}setTimeout(()=>{try{window.opener.postMessage({type:'saturn-pixel-test-result',token,storeId:s.id,configured:s.pixels||{},events:window._saturnPixelTestLog||[],productTest:!!p,scripts:{meta:pixelScriptState('meta'),tiktok:pixelScriptState('tiktok'),googleAds:pixelScriptState('google-ads')}},location.origin)}catch(e){}},1600)}
const pixelTestTokenFromUrl=new URLSearchParams(location.search).get('saturnPixelTest');if(pixelTestTokenFromUrl)window._saturnPixelTestLog=[];
const D={
 async get(c,id){try{
  if(c==='sellers')return await API('GET','/me');
  if(c==='stores')return await API('GET','/public/stores/'+encodeURIComponent(id));
 }catch(e){if(e.status===403&&e.data&&e.data.code==='store_unavailable')return{id,unavailable:true};if(e.status===401||e.status===404)return null;throw e}return null},
 async list(c,f){
  if(c==='stores'&&f&&f[0]==='owner')return API('GET','/seller/stores');
  if(c==='products'&&f&&f[0]==='store')return API('GET','/public/stores/'+encodeURIComponent(f[1])+'/products');
  if(c==='orders'&&f&&f[0]==='store')return API('GET','/seller/stores/'+encodeURIComponent(f[1])+'/orders');
  if(!f&&['sellers','stores','orders','domains'].includes(c))return API('GET','/admin/'+c);
  return[]},
 async set(c,id,d){
  if(c==='stores')return API('PUT','/seller/stores/'+encodeURIComponent(id),d);
  if(c==='products')return API('PUT','/seller/products/'+encodeURIComponent(id),d);
  throw new Error('Operação não suportada')},
 async del(c,id){if(c==='products')return API('DELETE','/seller/products/'+encodeURIComponent(id));throw new Error('Operação não suportada')}
};
const slugify=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'loja';
const uidn=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function showErr(m){const A=document.getElementById('app');if(!A||(!A.querySelector('.screen-loading')&&!A.classList.contains('panel-refreshing')&&A.children.length))return;A.classList.remove('panel-refreshing');A.removeAttribute('aria-busy');A.className='gx gd';A.innerHTML='<div style="max-width:520px;margin:12vh auto;padding:24px;color:inherit;font:16px Inter,system-ui,sans-serif;text-align:center"><h2>Algo deu errado ao carregar</h2><p style="opacity:.8">'+String(m||'Erro desconhecido').replace(/[<>&]/g,'')+'</p><p><a href="/" style="color:#9d55cb">Recarregar</a> &nbsp;·&nbsp; <a href="#painel" style="color:#9d55cb">Entrar</a></p></div>'}
window.addEventListener('error',e=>setTimeout(()=>showErr(e.message),50));window.addEventListener('unhandledrejection',e=>setTimeout(()=>showErr(e.reason&&e.reason.message),50));
async function init(){
 screenLoading($('#app'),'Iniciando a Saturn Store');
 try{window.__CFG=await API('GET','/public/config')}catch(e){window.__CFG={}}
 window.addEventListener('hashchange',route);route();
}
const hdr=(extra='')=>`<div class="top"><a href="#home" style="display:flex;gap:10px;align-items:center"><img src="${LOGO}" alt=""><b>Saturn Store</b></a><span class="sp"></span>${extra}<a class="btn" href="#painel">Painel do seller</a></div>`;
async function route(){
 const h=location.hash.slice(1)||'home',i=h.indexOf('-'),k=i<0?h:h.slice(0,i),arg=i<0?'':h.slice(i+1);
 const A=$('#app'),request=++routeRequest;panelRequest++;adminRequest++;document.body.style.overflow='';clearInterval(window._pf);clearInterval(window._lvI);cancelAnimationFrame(window._lvR);if(window._lvES){window._lvES.close();window._lvES=null}if(window._lvDestroy){window._lvDestroy();window._lvDestroy=null}window.scrollTo(0,0);
  const keepPanelShell=k==='painel'&&A.querySelector('.sh-seller'),keepAdminShell=k==='admin'&&A.querySelector('.sh-admin');
  if(!keepPanelShell&&!keepAdminShell)screenLoading(A,k==='faturamento'?'Conectando ao faturamento ao vivo':'Preparando a próxima tela');
 const CS=(document.querySelector('meta[name=saturn-store]')||{}).content;if(CS)return k==='checkout'?checkout(CS,request):shop(CS,request);if(k==='loja')return shop(arg,request);if(k==='checkout')return checkout(arg,request);if(k==='admin')return admin();if(k==='gerente')return manager();if(k==='faturamento')return liveRev(arg,request);panel()}
// ---- CADASTRO + PAINEL
let pg='inicio',cur=null,newS=false,out=false,salesFilter='all',dashboardPeriod='30d',dashboardChartRequest=0,panelRequest=0,adminRequest=0,routeRequest=0;
const IC={user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3.5 7 8.500 6 8.500-6"/>',phone:'<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>',bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',rocket:'<path d="M5 15c-1.500 1-2 4-2 6 2 0 5-.5 6-2M12 15l-3-3a22 22 0 0 1 2.500-4.500A12 12 0 0 1 21 3c0 4-1.500 8.500-5.500 11.500A22 22 0 0 1 12 15zM9 12H5l2-3h4M12 15v4l3-2v-3"/><circle cx="15.500" cy="8.500" r="1.500"/>',shield:'<path d="M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>',bars:'<path d="M5 20v-5M10 20V9M15 20v-7M20 20V4" stroke-width="3"/>',home:'<path d="M3 11 12 3l9 8M5 9.500V21h14V9.500"/><path d="M10 21v-6h4v6"/>',store:'<path d="M4 9l1-5h14l1 5M4 9a3 3 0 0 0 5.300 2 3 3 0 0 0 5.400 0A3 3 0 0 0 20 9M5.500 12v8h13v-8"/>',chart:'<path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 5-7"/>',swap:'<path d="M4 8h16l-4-4M20 16H4l4 4"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>',head:'<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="6" rx="1.500"/><rect x="17" y="13" width="4" height="6" rx="1.500"/>',users:'<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6"/><path d="M16 4.500a3.500 3.500 0 0 1 0 7M18 14.500c2.200.7 3.500 2.500 3.500 5.500"/>',bag:'<path d="M5 8h14l1 13H4z"/><path d="M9 8V6.500a3 3 0 0 1 6 0V8"/><circle cx="12" cy="14" r="1.500"/>',dollar:'<circle cx="12" cy="12" r="9"/><path d="M12 6v12M15.200 9.200c-.6-1.200-2-1.700-3.200-1.700-1.800 0-3 .9-3 2.200 0 3 6.200 1.600 6.200 4.400 0 1.300-1.400 2.200-3.200 2.200-1.400 0-2.700-.6-3.300-1.800"/>',cart:'<circle cx="9" cy="20" r="1.500"/><circle cx="18" cy="20" r="1.500"/><path d="M2 3h3l3 12h11l2-8H6.500"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.200"/><path d="M12 12 20 4"/>',check:'<path d="m5 12.500 4.500 4.500L19 7.500"/>',lk:'<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8.500a3 3 0 0 1 6 0V11"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',arr:'<path d="M5 12h14M13 6l6 6-6 6"/>',up:'<path d="M12 19V5M5 12l7-7 7 7"/>',dn:'<path d="M12 5v14M5 12l7 7 7-7"/>',chev:'<path d="m6 9 6 6 6-6"/>',planet:'<circle cx="12" cy="12" r="5.500" fill="currentColor"/><ellipse cx="12" cy="12" rx="10" ry="3.200" transform="rotate(-20 12 12)"/>',truck:'<path d="M2 6h12v10H2zM14 9h4l4 4v3h-8"/><circle cx="6" cy="18" r="1.800"/><circle cx="17" cy="18" r="1.800"/>',card:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.500" cy="8.500" r="1.200"/>'};
const ic=(n,s=20)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[n]||''}</svg>`;
const THEME_SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
const THEME_MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.4 15.1A8.5 8.5 0 0 1 8.9 3.6 8.5 8.5 0 1 0 20.4 15.1Z"/><path d="m16.5 4 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z"/></svg>';
const themeToggleMarkup=()=>`<button type="button" class="theme-toggle" data-theme-toggle onclick="toggleUiTheme()" aria-label="Ativar tema ${uiTheme==='dark'?'claro':'escuro'}" title="Ativar tema ${uiTheme==='dark'?'claro':'escuro'}"><span class="theme-toggle-icon">${uiTheme==='dark'?THEME_SUN:THEME_MOON}</span><span>${uiTheme==='dark'?'Tema claro':'Tema escuro'}</span></button>`;
function toggleUiTheme(){uiTheme=uiTheme==='dark'?'light':'dark';document.documentElement.dataset.uiTheme=uiTheme;if(themeMeta)themeMeta.setAttribute('content',uiTheme==='light'?'#f5f2f9':'#07030f');try{localStorage.setItem(UI_THEME_KEY,uiTheme)}catch(e){}document.querySelectorAll('[data-theme-toggle]').forEach(b=>{b.setAttribute('aria-label',`Ativar tema ${uiTheme==='dark'?'claro':'escuro'}`);b.title=`Ativar tema ${uiTheme==='dark'?'claro':'escuro'}`;b.innerHTML=`<span class="theme-toggle-icon">${uiTheme==='dark'?THEME_SUN:THEME_MOON}</span><span>${uiTheme==='dark'?'Tema claro':'Tema escuro'}</span>`})}
const PLN=(w)=>`<svg viewBox="0 0 120 80" width="${w}"><defs><linearGradient id="lgp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0a6ff"/><stop offset="1" stop-color="#6a1fe0"/></linearGradient></defs><path d="M8 42A52 13 0 0 1 112 42" transform="rotate(-18 60 42)" fill="none" stroke="url(#lgp)" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="40" r="23" fill="url(#lgp)"/><path d="M8 42A52 13 0 0 0 112 42" transform="rotate(-18 60 42)" fill="none" stroke="#f1d4ff" stroke-width="4.500" stroke-linecap="round"/></svg>`;
const SOC=[`<svg width="24" height="24" viewBox="0 0 24 24"><path fill="#4285f4" d="M22 12.200c0-.7-.1-1.400-.2-2H12v3.900h5.600a4.800 4.800 0 0 1-2.100 3.100v2.600H19c2-1.800 3-4.600 3-7.600z"/><path fill="#34a853" d="M12 22.500c2.800 0 5.200-.9 6.900-2.500l-3.400-2.600c-.9.600-2.100 1-3.500 1-2.700 0-5-1.800-5.800-4.300H2.700v2.700A10.500 10.500 0 0 0 12 22.500z"/><path fill="#fbbc05" d="M6.200 14.100a6.300 6.300 0 0 1 0-4.200V7.200H2.700a10.500 10.500 0 0 0 0 9.600z"/><path fill="#ea4335" d="M12 5.600c1.500 0 2.900.5 4 1.600l3-3A10.500 10.500 0 0 0 2.700 7.200l3.500 2.700C7 7.400 9.300 5.600 12 5.600z"/></svg>`,`<svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path d="M16.400 12.600c0-2.300 1.900-3.400 2-3.500-1.100-1.600-2.800-1.800-3.400-1.800-1.400-.1-2.800.8-3.500.8s-1.800-.8-3-.8c-1.500 0-3 .9-3.800 2.300-1.600 2.800-.4 7 1.200 9.300.8 1.100 1.700 2.400 2.900 2.300 1.200 0 1.600-.7 3-.7s1.800.7 3 .7c1.300 0 2.100-1.100 2.800-2.200.9-1.300 1.300-2.500 1.300-2.600 0 0-2.500-1-2.500-3.800zM14.100 5.700c.6-.8 1.100-1.800.9-2.900-.9 0-2 .6-2.700 1.400-.6.700-1.100 1.800-1 2.800 1 .1 2-.5 2.800-1.300z"/></svg>`,`<svg width="26" height="26" viewBox="0 0 24 24" fill="#b79cff"><path d="M19.300 5.400A16.500 16.500 0 0 0 15.200 4l-.5 1a15 15 0 0 0-4.400 0l-.5-1a16.500 16.500 0 0 0-4.100 1.400C3.100 9.300 2.400 13.100 2.700 16.800a16.600 16.600 0 0 0 5 2.500l1.100-1.700a10.700 10.700 0 0 1-1.700-.8l.4-.3a11.800 11.800 0 0 0 10.100 0l.4.3c-.5.3-1.100.6-1.700.8l1.100 1.700a16.600 16.600 0 0 0 5-2.500c.4-4.300-.7-8-2.900-11.400zM9.500 14.600c-1 0-1.700-.9-1.700-2s.8-2 1.700-2 1.800.9 1.700 2c0 1.100-.7 2-1.700 2zm5 0c-1 0-1.700-.9-1.700-2s.8-2 1.700-2 1.800.9 1.700 2c0 1.100-.7 2-1.700 2z"/></svg>`];
const BG=`<div class="bgl"><i class="st"></i><i class="gal"></i><i class="pl a"></i><i class="pl b"></i></div>`;
const NAV=[['inicio','Dashboard','home'],['lojas','Minhas Lojas','store'],['pixels','Pixels e eventos','target'],['fat','Faturamento','chart'],['live','Faturamento ao vivo','chart'],['vendas','Vendas','cart'],['trans','Transações','swap'],['plan','Planos','card'],['conf','Configurações','gear'],['sup','Suporte','head'],['afi','Afiliados','users']];
const SOON={afi:'Afiliados'};
const go=p=>{if(p==='live'){location.hash='faturamento';return}pg=p;cur=null;newS=false;document.querySelectorAll('.sh-seller .sb nav a').forEach((a,i)=>a.classList.toggle('on',!!NAV[i]&&NAV[i][0]===p));document.querySelector('.sh-seller')?.classList.remove('nav-open');document.body.classList.remove('nav-locked');panel()};
const pc=(t,b,x='')=>`<div class="pc ${x}"><h3>${t}</h3>${b}</div>`;
let pixelStoreId=null,pixelTestToken=null,pixelTestPopup=null,pixelTestResult=null;
function pixelTestResultMarkup(result){if(!result)return'<div class="pixel-test-placeholder">O teste abre a vitrine em outra aba e dispara PageView, ViewContent, AddToCart e InitiateCheckout sem criar pedido ou enviar uma compra falsa.</div>';if(result.state==='running')return'<div class="pixel-test-progress"><span class="pixel-test-spinner"></span><span>Abrindo a loja e executando o teste no navegador…</span></div>';if(result.state==='blocked')return`<div class="pixel-test-error">${esc(result.message||'Não foi possível abrir a aba de teste. Permita pop-ups para este painel e tente novamente.')}</div>`;const labels={PageView:'Visualização da loja',ViewContent:'Visualização de produto',AddToCart:'Adicionar ao carrinho',InitiateCheckout:'Iniciar checkout'};const scriptLabel=s=>s==='loaded'?'script carregado':s==='blocked'?'bloqueado pelo navegador':s==='loading'?'carregando':'não iniciado';const providers=[['Meta',result.scripts?.meta,!!result.configured?.meta],['TikTok',result.scripts?.tiktok,!!result.configured?.tiktok],['Google Ads',result.scripts?.googleAds,!!result.configured?.googleAds]];return`<div class="pixel-test-summary"><b>Teste disparado na vitrine</b><small>${result.productTest?'4 eventos de teste, sem pedido ou compra.':'PageView disparado. Cadastre um produto para testar o restante do funil.'}</small></div><div class="pixel-test-events">${(result.events||[]).map(e=>{const destinations=['meta','tiktok'].filter(k=>e.sent&&e.sent[k]).map(k=>k==='meta'?'Meta':'TikTok');if(!destinations.length&&result.configured?.googleAds)destinations.push('Google Ads: Purchase só após pagamento');return`<div><span>${esc(labels[e.name]||e.name)}</span><small>${destinations.join(' · ')||'nenhum pixel configurado para este evento'}</small></div>`}).join('')||'<div>Nenhum evento registrado pelo navegador.</div>'}</div><div class="pixel-test-providers">${providers.map(([name,state,configured])=>`<div><b>${name}</b><span class="${!configured?'pixel-not-configured':state==='blocked'?'pixel-test-blocked':'pixel-test-ok'}">${!configured?'Não configurado':scriptLabel(state)}</span>${name==='Google Ads'&&configured?'<small>Compra só é enviada após pagamento aprovado; o teste não cria conversão falsa.</small>':''}</div>`).join('')}</div><p class="pixel-test-disclaimer">O painel confirma que o navegador chamou os pixels e se as tags carregaram. Confirme o recebimento na área de testes da própria plataforma; bloqueadores, consentimento e domínio podem impedir a entrega.</p>`}
function pixelSettingsPage(stores,s){if(!stores.length)return`<section class="pixel-page"><header class="pixel-page-heading"><span class="pixel-page-icon">${ic('target',26)}</span><div><span class="dash-section-kicker">ATRIBUIÇÃO DE VENDAS</span><h1>Pixels e eventos</h1><p>Conecte as contas de anúncio do seller às lojas.</p></div></header>${pc('Crie uma loja primeiro','<p class="sub">Depois, configure aqui os pixels de cada loja individualmente.</p><button class="btn" onclick="go(\'lojas\')">Ir para Minhas Lojas</button>')}</section>`;const p=s?.pixels||{};return`<section class="pixel-page"><header class="pixel-page-heading"><span class="pixel-page-icon">${ic('target',26)}</span><div><span class="dash-section-kicker">ATRIBUIÇÃO DE VENDAS</span><h1>Pixels e eventos</h1><p>Conecte a conta de anúncios do seller à loja e teste o funil.</p></div></header><section class="pc pixel-store-picker"><label for="pixelStoreSelect">Loja</label><select class="in" id="pixelStoreSelect" onchange="pixelStoreId=this.value;pixelTestResult=null;panel()">${stores.map(x=>`<option value="${esc(x.id)}" ${x.id===s.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select><a class="lk" href="#loja-${encodeURIComponent(s.id)}" target="_blank" rel="noopener">Abrir vitrine ${ic('arr',14)}</a></section><div class="pixel-provider-grid"><article class="pc pixel-provider-card"><div class="pixel-provider-head"><span class="pixel-provider-mark meta">M</span><div><b>Meta Ads</b><small>Facebook e Instagram</small></div><span class="pixel-config-badge ${p.meta?'connected':''}">${p.meta?'ID salvo':'Não configurado'}</span></div><label for="pixelMetaId">Meta Pixel ID</label><input class="in" id="pixelMetaId" inputmode="numeric" maxlength="32" value="${esc(p.meta||'')}" placeholder="Ex.: 123456789012345"><small>Copie o ID do Pixel no Gerenciador de Eventos da sua conta Meta.</small></article><article class="pc pixel-provider-card"><div class="pixel-provider-head"><span class="pixel-provider-mark tiktok">T</span><div><b>TikTok Ads</b><small>Eventos da web</small></div><span class="pixel-config-badge ${p.tiktok?'connected':''}">${p.tiktok?'ID salvo':'Não configurado'}</span></div><label for="pixelTikTokId">TikTok Pixel ID</label><input class="in" id="pixelTikTokId" maxlength="64" value="${esc(p.tiktok||'')}" placeholder="ID do Events Manager"><small>Copie o Pixel ID na área de Eventos da sua conta TikTok Ads.</small></article><article class="pc pixel-provider-card"><div class="pixel-provider-head"><span class="pixel-provider-mark google">G</span><div><b>Google Ads</b><small>Conversões do site</small></div><span class="pixel-config-badge ${p.googleAds&&p.googleAdsLabel?'connected':''}">${p.googleAds&&p.googleAdsLabel?'IDs salvos':'Configuração incompleta'}</span></div><label for="pixelGoogleAdsId">ID de conversão</label><input class="in" id="pixelGoogleAdsId" maxlength="24" value="${esc(p.googleAds||'')}" placeholder="AW-123456789"><label for="pixelGoogleAdsLabel">Etiqueta da conversão de compra</label><input class="in" id="pixelGoogleAdsLabel" maxlength="100" value="${esc(p.googleAdsLabel||'')}" placeholder="Ex.: AbC-D_efG-h12_34"><small>O Google Ads registra Purchase somente quando o pagamento é confirmado.</small></article></div><div class="pixel-save-row"><small>Os IDs ficam salvos somente nesta loja.</small><button class="btn" onclick="saveSellerPixels('${esc(s.id)}')">Salvar pixels ${ic('arr',16)}</button></div><section class="pc pixel-test-card"><div class="pixel-test-heading"><span class="dash-section-kicker">DIAGNÓSTICO</span><h2>Testar eventos da loja</h2><p>Abra primeiro o Events Manager ou Tag Assistant; depois execute o teste aqui. Ele não altera o carrinho nem cria pedido.</p></div><div class="pixel-funnel">${[['PageView','Visita'],['ViewContent','Produto'],['AddToCart','Carrinho'],['InitiateCheckout','Checkout'],['Purchase','Compra aprovada']].map((x,i)=>`<div class="pixel-funnel-step"><i>${i+1}</i><span><b>${x[0]}</b><small>${x[1]}</small></span></div>`).join('')}</div><button class="btn pixel-test-button" onclick="runSellerPixelTest('${esc(s.id)}')">${ic('bolt',17)} Executar teste sem compra</button><div id="pixelTestResult">${pixelTestResultMarkup(pixelTestResult)}</div><div class="pixel-tools"><a href="https://business.facebook.com/events_manager2/list/pixel" target="_blank" rel="noopener">Meta Events Manager ${ic('arr',14)}</a><a href="https://ads.tiktok.com/i18n/events_manager/" target="_blank" rel="noopener">TikTok Events Manager ${ic('arr',14)}</a><a href="https://tagassistant.google.com/" target="_blank" rel="noopener">Google Tag Assistant ${ic('arr',14)}</a></div></section></section>`}
function renderPixelTestResult(){const el=$('#pixelTestResult');if(el)el.innerHTML=pixelTestResultMarkup(pixelTestResult)}
async function saveSellerPixels(id){const base=await D.get('stores',id);if(!base)return alert('Não foi possível carregar esta loja.');const pixels={meta:($('#pixelMetaId')||{}).value?.trim()||'',tiktok:($('#pixelTikTokId')||{}).value?.trim()||'',googleAds:($('#pixelGoogleAdsId')||{}).value?.trim()||'',googleAdsLabel:($('#pixelGoogleAdsLabel')||{}).value?.trim()||''};try{await D.set('stores',id,{...base,pixels});pixelTestResult=null;alert('Pixels salvos nesta loja.');panel()}catch(e){alert(e.message)}}
function runSellerPixelTest(id){const s=(panelDataCache?.sts||[]).find(x=>x.id===id);if(!s)return alert('Atualize a lista de lojas e tente de novo.');const p=s.pixels||{};if(!p.meta&&!p.tiktok&&!p.googleAds)return alert('Salve ao menos um pixel antes de executar o teste.');pixelTestToken=(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));pixelTestResult={state:'running'};renderPixelTestResult();const url=`${location.origin}${location.pathname}?saturnPixelTest=${encodeURIComponent(pixelTestToken)}#loja-${encodeURIComponent(id)}`;pixelTestPopup=window.open(url,'_blank');if(!pixelTestPopup){pixelTestResult={state:'blocked',message:'O navegador bloqueou a nova aba. Permita pop-ups para este painel e execute novamente.'};renderPixelTestResult();return}setTimeout(()=>{if(pixelTestToken&&pixelTestResult?.state==='running'){pixelTestResult={state:'blocked',message:'A aba da loja não retornou o resultado. Confira se ela carregou e se os scripts de anúncios não foram bloqueados.'};renderPixelTestResult()}},10000)}
window.addEventListener('message',e=>{const d=e.data;if(e.origin!==location.origin||e.source!==pixelTestPopup||!d||d.type!=='saturn-pixel-test-result'||!pixelTestToken||d.token!==pixelTestToken)return;pixelTestResult={...d,state:'done',configured:d.configured||{}};renderPixelTestResult()});
const sform=s=>{const premiumLocked=!seller.plan?.premiumTheme,marketUnlocked=!!seller.secretThemes?.market,locked=t=>t==='premium'&&premiumLocked,themes=['dark','light','premium',...(marketUnlocked?['market']:[])],px=s?.pixels||{};return`<div class="pc"><h3>${s?'Dados da loja':'Nova loja'}</h3><label>Nome da loja</label><input class="in" id="ln" value="${esc(s?s.name:'')}"><label>Descrição (aparece no banner)</label><input class="in" id="ld" value="${esc(s?s.desc||'':'')}" placeholder="Sua loja online com a melhor experiência"><label>Tema da loja</label><div class="tms">${themes.map(t=>`<label class="tmc ${locked(t)?'locked':''}"><input type="radio" name="lt" value="${t}" ${(s&&s.theme||'dark')===t?'checked':''} ${locked(t)?'disabled':''}><div class="tmp ${t}"><i></i><i></i><i></i></div><span>${t==='dark'?'Escuro':t==='light'?'Claro':t==='premium'?'Premium':'Marketplace · Pix'}</span></label>`).join('')}</div>${premiumLocked?'<small class="plan-lock-hint">O tema Premium é exclusivo dos planos Orbit e Galaxy. <a class="lk" onclick="go(\'plan\')">Ver planos</a></small>':''}<section class=\"pc pixel-settings\"><h3>Pixels de anúncios</h3><p class=\"sub\">Conecte os pixels da sua loja para acompanhar visitas, produtos, carrinho e compras confirmadas.</p><div class=\"g2\"><div><label>Meta Pixel ID</label><input class=\"in\" id=\"metaPixel\" inputmode=\"numeric\" maxlength=\"32\" value=\"${esc(px.meta||'')}\" placeholder=\"Ex.: 123456789012345\"></div><div><label>TikTok Pixel ID</label><input class=\"in\" id=\"tiktokPixel\" maxlength=\"64\" value=\"${esc(px.tiktok||'')}\" placeholder=\"ID do Events Manager\"></div><div><label>Google Ads · ID de conversão</label><input class=\"in\" id=\"googleAdsId\" maxlength=\"24\" value=\"${esc(px.googleAds||'')}\" placeholder=\"AW-123456789\"></div><div><label>Google Ads · etiqueta da conversão</label><input class=\"in\" id=\"googleAdsLabel\" maxlength=\"100\" value=\"${esc(px.googleAdsLabel||'')}\" placeholder=\"Obrigatória para registrar compra\"></div></div><small class=\"pixel-settings-note\">Meta e TikTok recebem eventos de visita, produto, carrinho e compra confirmada. Google Ads exige ID e etiqueta de conversão.</small></section><label>Logo da loja</label><input class="in" id="lg" type="file" accept="image/png,image/jpeg,image/webp">${imh('logo')}<label>Banner (imagem principal)</label><input class="in" id="lbn" type="file" accept="image/png,image/jpeg,image/webp">${imh('bn')}<label>Mensagens de promoção (uma por linha, ficam alternando no topo da loja)</label><textarea class="in" id="lm" rows="4" placeholder="BLACK NOVEMBER&#10;CUPOM 15OFF&#10;Frete grátis acima de R$ 99">${esc(s?(s.msgs||[s.banner||'']).join('\n'):'')}</textarea><div class="g2"><div><label>Cupom (opcional)</label><input class="in" id="lp" value="${esc(s?s.cupom||'':'')}" placeholder="SATURN15"></div><div><label>Desconto do cupom (%)</label><input class="in" id="lpc" type="number" min="1" max="90" value="${s?s.cpct||10:15}"></div></div><button class="btn" onclick="${s?'saveStore()':'mkStore()'}">${s?'Salvar':'Criar loja'}</button></div>`};
const pform=()=>`<div class="g2"><div><label>Nome do produto</label><input class="in" id="pn"></div><div><label>Valor (R$)</label><input class="in" id="pp" type="number" step="0.01"></div></div><label>Foto do produto</label><input class="in" id="pf" type="file" accept="image/png,image/jpeg,image/webp">${imh('prod')}<div class="g2"><div><label>Categoria (opcional)</label><input class="in" id="pk" placeholder="Camisetas"></div><div><label>Preço antigo (opcional)</label><input class="in" id="po" type="number" step="0.01"></div></div><button class="btn" onclick="addProd()">Adicionar produto</button>`;

// ---- FORMATO DAS IMAGENS (o servidor guarda tudo comprimido; aqui validamos antes de enviar)
const IMG={
 logo:{nome:'Logo',fmt:'PNG com fundo transparente (ideal), JPG ou WEBP',ideal:'512 × 512 px (quadrado) — logos horizontais até 4:1 também funcionam',min:[200,80],ratio:null},
 bn:{nome:'Banner',fmt:'JPG ou WEBP (foto) · PNG se tiver texto',ideal:'1600 × 600 px (horizontal, proporção 8:3) — deixe o assunto principal no centro',min:[1000,375],ratio:8/3},
 prod:{nome:'Foto do produto',fmt:'JPG, PNG ou WEBP · fundo liso (claro ou transparente)',ideal:'1200 × 1600 px (vertical, proporção 3:4)',min:[600,800],ratio:3/4}
};
const imh=k=>`<small class="imh"><b>Formato:</b> ${IMG[k].fmt}<br><b>Tamanho ideal:</b> ${IMG[k].ideal}<br><b>Mínimo:</b> ${IMG[k].min[0]} × ${IMG[k].min[1]} px · <b>Peso máx.:</b> 5 MB (a Saturn comprime sozinha)</small>`;
async function imgCheck(f,k){
 const S=IMG[k];
 if(!['image/png','image/jpeg','image/webp'].includes(f.type))throw new Error(`${S.nome}: formato não aceito. Use PNG, JPG ou WEBP.`);
 if(f.size>5*1024*1024)throw new Error(`${S.nome}: arquivo com mais de 5 MB. Reduza e tente de novo.`);
 const d=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok([i.width,i.height]);i.onerror=()=>no(new Error(`${S.nome}: não foi possível ler a imagem.`));i.src=URL.createObjectURL(f)});
 if(d[0]<S.min[0]||d[1]<S.min[1])throw new Error(`${S.nome}: imagem pequena demais (${d[0]} × ${d[1]} px). O mínimo é ${S.min[0]} × ${S.min[1]} px; o ideal é ${S.ideal.split(' — ')[0]}.`);
 if(S.ratio){const r=d[0]/d[1];if(Math.abs(r-S.ratio)/S.ratio>.3&&!confirm(`${S.nome}: a proporção da imagem (${d[0]} × ${d[1]}) é diferente da ideal (${S.ideal.split(' — ')[0]}). Ela pode ficar cortada na loja. Continuar mesmo assim?`))throw new Error('Envio cancelado. Escolha outra imagem.')}
}
const logo=()=>`<div class="logo">${PLN(150)}<div class="bt">SATURN</div><div class="stt">STORE</div></div>`;
const fi=(i,id,ph,t='text',x='')=>`<div class="fi">${ic(i,22)}<input id="${id}" type="${t}" placeholder="${ph}" aria-label="${esc(ph)}" autocomplete="${id==='se'?'email':(id==='sw'||id==='swr')?(AM==='register'?'new-password':'current-password'):id==='sn'?'name':'tel'}" ${x}>${t==='password'?`<button class="fi-eye" type="button" aria-label="Mostrar senha" onclick="const i=this.previousElementSibling;i.type=i.type==='password'?'text':'password';this.setAttribute('aria-label',i.type==='password'?'Mostrar senha':'Ocultar senha')">${ic('eye',22)}</button>`:''}</div>`;
let AM='login';
function authFormCard(){
 const reg=AM==='register';
 const fields=reg?`${fi('user','sn','Nome completo','text','required')}${fi('mail','se','Seu e-mail','email','required')}${fi('phone','sp','Celular com DDD','tel','required inputmode="numeric"')}${fi('lock','sw','Crie uma senha (mín. 8 caracteres)','password','required minlength="8"')}${fi('lock','swr','Confirme sua senha','password','required minlength="8"')}`:`${fi('mail','se','Seu e-mail','email','required')}${fi('lock','sw','Sua senha','password','required')}`;
 return`<div class="auth-form-card" id="authFormCard"><div class="auth-card-brand">${PLN(48)}<span><b>SATURN</b><small>STORE</small></span></div><div class="auth-tabs" role="tablist" aria-label="Acessar conta"><button type="button" role="tab" aria-selected="${!reg}" class="${reg?'':'on'}" onclick="switchAuth('login')">${ic('lk',17)} Entrar</button><button type="button" role="tab" aria-selected="${reg}" class="${reg?'on':''}" onclick="switchAuth('register')">${ic('user',17)} Criar conta</button></div><div class="auth-card-heading"><span class="auth-form-kicker">${reg?'COMECE SUA JORNADA':'ÁREA DO SELLER'}</span><h1>${reg?'Crie sua conta!':'Bem-vindo de volta!'}</h1><p>${reg?'Comece sua jornada no universo das vendas.':'Faça login na sua conta para continuar.'}</p></div><div class="auth-error" id="authError" role="alert" aria-live="polite"></div><form class="auth-form" onsubmit="event.preventDefault();${reg?'regSeller()':'doLogin()'}"><div class="auth-fields">${fields}</div>${reg?'<label class="auth-terms"><input type="checkbox" id="authTerms" required><span>Li e aceito os Termos de Uso e a Política de Privacidade.</span></label>':''}<button class="btn w auth-submit" id="authSubmit" type="submit">${reg?'Criar minha conta':'Entrar'} ${ic('arr',19)}</button></form><p class="auth-switch">${reg?'Já possui uma conta?':'Ainda não tem uma conta?'} <button type="button" onclick="switchAuth('${reg?'login':'register'}')">${reg?'Entrar':'Criar conta'} ${ic('arr',14)}</button></p><div class="auth-secure">${ic('shield',17)} <span>Conexão protegida e criptografada</span></div></div>`;
}
function authView(A){
  A.className='gx gd';
 A.innerHTML=BG+`<div class="auth-page"><div class="auth-topbar"><span class="auth-status"><i></i> Saturn Store Online</span></div><main class="auth-layout"><section class="auth-brand"><div class="auth-brand-head"><div class="auth-brand-logo">${logo()}</div><span class="auth-brand-tag">SUA PLATAFORMA DE VENDAS</span></div><div class="auth-copy"><span class="auth-copy-kicker"><i></i> SEU PRÓXIMO PASSO COMEÇA AQUI</span><h1>Sua loja virtual<br><span>começa aqui.</span></h1><p>Crie sua loja, venda mais e leve seu negócio para o próximo nível com a Saturn Store.</p></div><div class="auth-globe-shell"><div class="auth-globe-halo"></div><div class="auth-globe-orbit auth-globe-orbit-a"></div><div class="auth-globe-orbit auth-globe-orbit-b"></div><div id="auth-globe" class="auth-globe" aria-label="Globo terrestre 3D interativo"></div><span class="auth-globe-caption">SATURN NETWORK · EARTH 01</span></div><div class="auth-benefits">${[['store','Criação rápida de lojas'],['shield','Pagamentos seguros'],['head','Suporte especializado'],['bolt','Tecnologia de ponta']].map(([i,t])=>`<div><span>${ic(i,17)}</span><b>${t}</b></div>`).join('')}</div></section><section class="auth-form-area">${authFormCard()}</section></main><footer class="auth-footer"><span>${ic('bolt',16)} Tecnologia. Segurança. Performance.</span><small>© 2026 Saturn Store. Todos os direitos reservados.</small></footer></div>`;
 const globe=$('#auth-globe');if(globe)salesGlobe(globe,{auth:true,cities:[{city:'São Paulo',country:'Brasil',lat:-23.55,lng:-46.63,sales:0},{city:'Nova York',country:'Estados Unidos',lat:40.71,lng:-74,sales:0},{city:'Londres',country:'Reino Unido',lat:51.51,lng:-.13,sales:0},{city:'Lisboa',country:'Portugal',lat:38.72,lng:-9.14,sales:0},{city:'Tóquio',country:'Japão',lat:35.68,lng:139.69,sales:0},{city:'Johannesburgo',country:'África do Sul',lat:-26.2,lng:28.04,sales:0},{city:'Sydney',country:'Austrália',lat:-33.87,lng:151.21,sales:0}]});
}
function switchAuth(mode){if(!['login','register'].includes(mode)||mode===AM)return;AM=mode;const page=$('.auth-page'),card=$('#authFormCard');if(page)page.classList.toggle('is-register',mode==='register');if(card)card.outerHTML=authFormCard();}function authMessage(message){const e=$('#authError');if(!e){if(message)alert(message);return}e.textContent=message||'';e.classList.toggle('on',!!message)}
function dashChartSvg(data){
 const source=Array.isArray(data.series)?data.series:[],values=source.map(p=>Number(p.v)||0),max=Math.max(1,...values),w=640,h=232,left=12,right=628,top=16,bottom=190;
 const points=values.map((v,i)=>`${(left+(source.length<2?0:i/(source.length-1))*(right-left)).toFixed(1)},${(bottom-(v/max)*(bottom-top)).toFixed(1)}`);
 const line=points.length?`M ${points.join(' L ')}`:`M ${left},${bottom} L ${right},${bottom}`,area=`${line} L ${right},${bottom} L ${left},${bottom} Z`;
 const ticks=[0,.33,.66,1].map(f=>{const y=bottom-(bottom-top)*f;return`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}"/><text x="${left}" y="${y-5}">${esc(R(max*f))}</text>`}).join('');
 const labels=[0,Math.floor((source.length-1)/2),source.length-1].filter((v,i,a)=>v>=0&&a.indexOf(v)===i).map(i=>{const p=source[i],x=left+(source.length<2?0:i/(source.length-1))*(right-left),label=new Date(p.t).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'});return`<text class="dash-chart-date" x="${x}" y="220" text-anchor="${i===0?'start':i===source.length-1?'end':'middle'}">${esc(label)}</text>`}).join('');
 const dots=source.map((p,i)=>{const x=left+(source.length<2?0:i/(source.length-1))*(right-left),y=bottom-((Number(p.v)||0)/max)*(bottom-top);return`<circle class="dash-chart-point" cx="${x}" cy="${y}" r="${i===source.length-1?'4':'2.4'}"><title>${esc(new Date(p.t).toLocaleString('pt-BR'))} · ${esc(R(p.v))}${p.n?` · ${p.n} vendas`:''}</title></circle>`}).join('');
 const noSales=!(data.sales>0);
 return`<div class="dash-chart-wrap"><svg class="dash-chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Faturamento aprovado por período"><defs><linearGradient id="dashChartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a35bff" stop-opacity=".34"/><stop offset="100%" stop-color="#6f24d8" stop-opacity="0"/></linearGradient><linearGradient id="dashChartLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#8c43f2"/><stop offset="100%" stop-color="#dcadff"/></linearGradient></defs><g class="dash-chart-grid">${ticks}</g><path class="dash-chart-area" d="${area}"/><path class="dash-chart-line" d="${line}"/>${dots}<g class="dash-chart-labels">${labels}</g></svg>${noSales?'<div class="dash-chart-empty">Nenhuma venda aprovada neste período</div>':''}</div><div class="dash-chart-foot"><span>${Number(data.sales||0).toLocaleString('pt-BR')} vendas no período</span><span>${data.deltaPct==null?'Sem comparação anterior':`${data.deltaPct>=0?'+':''}${Number(data.deltaPct).toLocaleString('pt-BR')}% vs. período anterior`}</span></div>`;
}
async function loadDashChart(period=dashboardPeriod){
 dashboardPeriod=period;const id=++dashboardChartRequest,box=$('#dashChartContent');if(!box)return;
 document.querySelectorAll('[data-dash-period]').forEach(b=>{b.classList.toggle('on',b.dataset.dashPeriod===period);b.setAttribute('aria-pressed',String(b.dataset.dashPeriod===period))});
 box.innerHTML='<div class="dash-chart-loading"><i></i><span>Atualizando o gráfico…</span></div>';
 try{const data=await API('GET','/seller/revenue?period='+encodeURIComponent(period)+'&store=all');if(id!==dashboardChartRequest||!$('#dashChartContent'))return;box.innerHTML=dashChartSvg(data)}
 catch(e){if(id!==dashboardChartRequest||!$('#dashChartContent'))return;box.innerHTML=`<div class="dash-chart-error">Não foi possível carregar os dados agora.<br><small>${esc(e.message)}</small></div>`}
}
function screenLoading(A,label='Preparando seu painel'){
 A.className='gx gd';
 A.innerHTML=BG+`<div class="screen-loading" role="status" aria-live="polite"><div class="screen-loading-mark">${PLN(54)}</div><span class="screen-loading-spinner"></span><b>${esc(label)}</b><small>Carregando seus dados com segurança</small></div>`;
}
function panelBusyEnd(A){A.classList.remove('panel-refreshing');A.removeAttribute('aria-busy');A.querySelector('.sh-seller .tb')?.classList.remove('is-loading')}
async function viewOrderReceipt(id){try{const r=await API('GET','/seller/orders/'+encodeURIComponent(id)+'/receipt'),m=document.createElement('div');m.className='receipt-modal-backdrop';m.id='receiptModal';m.innerHTML=`<section class="receipt-modal" role="dialog" aria-modal="true"><header><div><small>COMPROVANTE ENVIADO</small><b>${esc(r.name||'Comprovante')}</b></div><button type="button" aria-label="Fechar" onclick="document.getElementById('receiptModal')?.remove()">×</button></header><img src="${r.data}" alt="${esc(r.name||'Comprovante Pix')}"><p>Envio em ${new Date(r.uploadedAt).toLocaleString('pt-BR')} · confira a transação no gateway antes de liberar o pedido.</p></section>`;m.addEventListener('click',e=>{if(e.target===m)m.remove()});document.body.appendChild(m)}catch(e){alert(e.message)}}
const planDate=t=>t?new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'}):'';
function planMarkup(state,error=''){
 if(!state)return`<section class="plan-page"><h1>Planos Saturn</h1><p class="sub">Não foi possível carregar os planos. ${esc(error||'Tente novamente.')}</p><button class="btn" onclick="panel()">Tentar novamente</button></section>`;
 const cur=state.current,active=state.entitlements&&state.entitlements.active, pending=state.pending;
 const cards=state.plans.map(p=>{const selected=cur&&cur.id===p.id;return`<article class="plan-card ${p.id==='orbit'?'featured':''} ${selected?'current':''}">${p.id==='orbit'?'<span class="plan-ribbon">MAIS ESCOLHIDO</span>':''}<span class="plan-eyebrow">${p.id==='start'?'PARA COMEÇAR':p.id==='orbit'?'PARA CRESCER':'PARA ESCALAR'}</span><h2>${esc(p.name)}</h2><div class="plan-price"><b>${R(p.priceCents/100)}</b><span>/ mês</span></div><p class="plan-description">Plano mensal com acesso liberado após confirmação do pagamento Pix.</p><ul>${p.highlights.map(x=>`<li>${ic('check',17)} ${esc(x)}</li>`).join('')}</ul><button class="btn ${p.id==='orbit'?'w':''}" onclick="createPlanPayment('${esc(p.id)}')" ${!state.paymentAvailable?'disabled title="Gateway de pagamento ainda não configurado"':''}>${selected?'Renovar este plano':state.paymentAvailable?'Escolher plano':'Pagamento indisponível'} ${ic('arr',16)}</button>${selected?'<small class="plan-current-label">Plano atual</small>':''}</article>`}).join('');
 return`<section class="plan-page"><div class="plan-heading"><div><span class="dash-eyebrow"><i></i> CRESÇA NO SEU RITMO</span><h1>Planos Saturn<span>.</span></h1><p>Mais lojas, temas exclusivos e recursos para cada etapa do seu negócio.</p></div>${cur?`<div class="plan-current"><small>SEU PLANO ATUAL</small><b>${esc(cur.name)}</b><span>${cur.legacy?'Acesso anterior preservado':cur.expiresAt?'Ativo até '+planDate(cur.expiresAt):'Ativo'}</span></div>`:'<div class="plan-current plan-unselected"><small>COMECE HOJE</small><b>Escolha seu plano</b><span>O acesso abre após o Pix ser confirmado.</span></div>'}</div>${cur&&cur.legacy?'<div class="plan-legacy-note">Seu acesso atual foi preservado. Você pode continuar usando suas lojas e escolher um plano quando quiser.</div>':''}${pending?`<article class="plan-pix-card"><div><span class="plan-pix-kicker">PAGAMENTO PIX PENDENTE</span><h2>${esc((state.plans.find(x=>x.id===pending.planId)||{}).name||'Seu plano')}</h2><p>Assim que o gateway confirmar, o plano será ativado automaticamente por 30 dias.</p></div><div class="plan-pix-copy"><code id="planPixCode">${esc(pending.pixCode||'')}</code><button class="btn" onclick="copyPlanPix()">Copiar código Pix</button><small id="planPaymentStatus">Aguardando confirmação segura do gateway</small></div></article>`:''}${!state.paymentAvailable?'<div class="plan-gateway-note"><b>Pagamento real ainda não está conectado.</b><span>O projeto está com o adaptador de gateway vazio. Configure o provedor Pix e suas credenciais para receber pagamentos de planos em produção.</span></div>':''}<div class="plan-grid">${cards}</div><p class="plan-footnote">Cobrança mensal via Pix. A ativação acontece apenas após confirmação do gateway. Enviar comprovante não ativa um plano.</p></section>`;
}
async function createPlanPayment(planId){try{await API('POST','/seller/plan/payment',{planId});panelDataCache=null;panel()}catch(e){alert(e.message)}}
async function copyPlanPix(){const c=$('#planPixCode');if(!c)return;try{await navigator.clipboard.writeText(c.textContent);const s=$('#planPaymentStatus');if(s)s.textContent='Código Pix copiado. Aguardando confirmação.'}catch(e){alert('Não foi possível copiar o código Pix. Selecione e copie o texto.')}}
function runPlanPolling(state){clearInterval(window._planI);if(!state||!state.pending)return;const id=state.pending.id;window._planI=setInterval(async()=>{if(!$('#planPixCode')){clearInterval(window._planI);return}try{const p=await API('GET','/seller/plan/payments/'+encodeURIComponent(id));if(p.status==='paid'){clearInterval(window._planI);panelDataCache=null;panel()}}catch(e){}},5000)}
function updateNoticeBadge(){const b=$('#sellerNoticeBell');if(!b)return;const n=announcementState.filter(x=>!x.read).length;b.setAttribute('aria-label',n?`Notificações, ${n} não lida(s)`:'Notificações');const dot=b.querySelector('i');if(dot)dot.classList.toggle('on',n>0);const count=b.querySelector('.notice-count');if(count){count.textContent=n>9?'9+':n||'';count.classList.toggle('on',n>0)}}
function renderNoticeMenu(){const m=$('#sellerNoticeMenu');if(!m||!m.classList.contains('on'))return;m.innerHTML=announcementState.length?`<div class="notice-menu-head"><b>Comunicados</b><small>${announcementState.filter(x=>!x.read).length} não lidos</small></div>${announcementState.map(n=>`<button class="notice-menu-item ${n.read?'':'unread'}" onclick="openAnnouncement('${esc(n.id)}')"><span><b>${esc(n.title)}</b><small>${new Date(n.createdAt).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</small><span>${esc(n.body).replace(/\n/g,' ')}</span></span>${n.read?'':'<i></i>'}</button>`).join('')}`:'<div class="notice-empty">Nenhum comunicado por enquanto.</div>'}
function toggleNoticeMenu(){const m=$('#sellerNoticeMenu');if(!m)return;m.classList.toggle('on');renderNoticeMenu()}
function openAnnouncement(id){const n=announcementState.find(x=>x.id===id);if(!n)return;$('#sellerNoticeMenu')?.classList.remove('on');showAnnouncement(n)}
function showAnnouncement(n){if($('#announcementModal'))return;const wrap=document.createElement('div');wrap.id='announcementModal';wrap.className='notice-modal-backdrop';wrap.innerHTML=`<section class="notice-modal" role="dialog" aria-modal="true" aria-labelledby="noticeTitle"><span class="notice-modal-icon">${ic('bell',22)}</span><span class="notice-modal-kicker">COMUNICADO SATURN</span><h2 id="noticeTitle">${esc(n.title)}</h2><p>${esc(n.body).replace(/\n/g,'<br>')}</p><small>${new Date(n.createdAt).toLocaleString('pt-BR',{dateStyle:'long',timeStyle:'short'})}</small><button class="btn w" onclick="closeAnnouncement('${esc(n.id)}')">Entendi ${ic('arr',16)}</button></section>`;document.body.appendChild(wrap);wrap.addEventListener('click',e=>{if(e.target===wrap)closeAnnouncement(n.id)});wrap.querySelector('button')?.focus()}
async function closeAnnouncement(id){$('#announcementModal')?.remove();const n=announcementState.find(x=>x.id===id);if(n)n.read=true;updateNoticeBadge();renderNoticeMenu();try{await API('POST','/seller/announcements/'+encodeURIComponent(id)+'/read',{})}catch(e){}const next=announcementState.find(x=>x.popup&&!x.read);if(next)setTimeout(()=>showAnnouncement(next),160)}
async function refreshAnnouncements(showPopup=true){if(viewAs)return;try{announcementState=await API('GET','/seller/announcements');updateNoticeBadge();renderNoticeMenu();if(showPopup){const next=announcementState.find(x=>x.popup&&!x.read);if(next)showAnnouncement(next)}}catch(e){}}
function startAnnouncementPolling(){clearInterval(window._noticeI);refreshAnnouncements(true);window._noticeI=setInterval(()=>{if(!$('#sellerNoticeBell')){clearInterval(window._noticeI);return}if(!document.hidden)refreshAnnouncements(true)},12000)}
if(!window.__noticeClickBound){document.addEventListener('click',e=>{if(!e.target.closest('.notice-wrap'))$('#sellerNoticeMenu')?.classList.remove('on')});window.__noticeClickBound=true}
async function panel(){
 const request=++panelRequest,A=$('#app'),cacheKey=String(viewAs||uid),cached=panelDataCache&&panelDataCache.key===cacheKey&&Date.now()-panelDataCache.at<12000?panelDataCache:null;
 if(A.querySelector('.sh-seller')){A.classList.add('panel-refreshing');A.setAttribute('aria-busy','true');A.querySelector('.sh-seller .tb')?.classList.add('is-loading')}else screenLoading(A,'Preparando seu painel');
 let sts=[],pr=[],od=[],totalStats=null,pendingData=null,hasSummary=false;
 if(cached){seller=cached.seller;sts=cached.sts;pr=cached.pr;od=cached.od;totalStats=cached.totalStats;pendingData=cached.pendingData;hasSummary=cached.hasSummary}
 else {seller=await D.get('sellers',uid);if(request!==panelRequest)return}
 if(seller)vaBanner();
 if(!seller||out){panelDataCache=null;panelBusyEnd(A);return authView(A)}
 if(seller.role==='admin'){panelBusyEnd(A);if(location.hash!=='#admin')location.hash='admin';else admin();return}
 if(seller.role==='manager'){panelBusyEnd(A);if(location.hash!=='#gerente')location.hash='gerente';else manager();return}
 uid=seller.id;if(seller.approval&&seller.approval!=='approved'){panelBusyEnd(A);return approvalView(A)}if(seller.status==='blocked'||window._bill){panelBusyEnd(A);return billingView(A)}
 const needSalesSummary=pg==='inicio'||pg==='vendas';
 if(!cached){
  sts=await D.list('stores',['owner',uid]);if(request!==panelRequest)return;
  const [productRows,orderRows,statsData,pendingSummary]=await Promise.all([
   Promise.all(sts.map(s=>D.list('products',['store',s.id]))).then(a=>a.flat()),
   API('GET','/seller/orders').catch(()=>[]),
   needSalesSummary?API('GET','/seller/stats?period=all&store=all').catch(()=>null):null,
   needSalesSummary?API('GET','/seller/pending-orders').catch(()=>null):null,
  ]);
  if(request!==panelRequest)return;pr=productRows;od=orderRows.sort((a,b)=>b.ts-a.ts);totalStats=statsData;pendingData=pendingSummary;hasSummary=needSalesSummary;
  panelDataCache={key:String(viewAs||uid),at:Date.now(),seller,sts,pr,od,totalStats,pendingData,hasSummary};
 }else if(needSalesSummary&&!hasSummary){
  const [statsData,pendingSummary]=await Promise.all([API('GET','/seller/stats?period=all&store=all').catch(()=>null),API('GET','/seller/pending-orders').catch(()=>null)]);
  if(request!==panelRequest)return;totalStats=statsData;pendingData=pendingSummary;hasSummary=true;panelDataCache={...cached,totalStats,pendingData,hasSummary,at:Date.now()};
 }
 const po=od.filter(o=>o.status==='pago');
 const rev=totalStats?Number(totalStats.revenue)||0:po.reduce((a,o)=>a+o.total,0),approvedCount=totalStats?Number(totalStats.sales)||0:po.length;
 const pendingOrders=od.filter(o=>o.status==='pendente'||o.status==='pending'),proofPendingCount=pendingOrders.filter(o=>o.hasReceipt).length,pendingCount=pendingData?Number(pendingData.count)||0:null,pendingTotal=pendingData?Number(pendingData.total)||0:null;
 const cli=new Set(po.map(o=>o.email)).size;
 const sn=id=>(sts.find(s=>s.id===id)||{}).name||'';const own=seller.role==='admin';
 const now=Date.now(),d30=30*864e5,w=(l,a,b)=>l.filter(o=>o.ts>now-b&&o.ts<=now-a),c30=w(po,0,d30),p30=w(po,d30,2*d30),uq=l=>new Set(l.map(o=>o.email)).size;
 const dl=(c,p)=>{if(!p)return c?`<span class="up">${ic('up',13)} novo</span>`:'<span class="mu">sem dados</span>';const x=(c-p)/p*100;return`<span class="${x>=0?'up':'dn'}">${ic(x>=0?'up':'dn',13)} ${x>=0?'+':''}${x.toFixed(1).replace('.',',')}%</span>`};
 const DK=[...Array(7)].map((_,j)=>{const d=new Date();d.setDate(d.getDate()-6+j);return d.toDateString()}),by=f=>DK.map(k=>f(po.filter(o=>new Date(o.ts).toDateString()===k)));
 const spk=a=>{const mx=Math.max(1,...a),pts=a.map((v,i)=>`${i*20},${34-v/mx*26}`),id='sp'+Math.random().toString(36).slice(2,6);return`<svg class="spk" viewBox="0 0 120 40"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a855f7" stop-opacity=".45"/><stop offset="1" stop-color="#a855f7" stop-opacity="0"/></linearGradient></defs><polygon points="0,40 ${pts.join(' ')} 120,40" fill="url(#${id})"/><polyline points="${pts.join(' ')}" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`};
 const stc=(i,l,v,d,s)=>`<div class="pc stc"><div class="ib">${ic(i,28)}</div><div class="si"><small>${l}</small><b>${v}</b>${d}</div>${s}</div>`;
 const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'agora':m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:new Date(t).toLocaleDateString('pt-BR')};
 const tx=l=>l.map(o=>`<div class="tx"><div class="ib s">${ic('cart',22)}</div><div style="flex:1"><b>Venda realizada</b><br><small>Loja: ${esc(sn(o.store))}</small></div><div style="text-align:right"><b>${R(o.total)}</b><br><small>${ago(o.ts)}</small></div><i class="dt"></i></div>`).join('')||'<div class="empty">Sem vendas ainda</div>';
 const cards=sts.map(s=>{const p=pr.find(x=>x.store===s.id);return`<div class="sc" onclick="cur='${esc(s.id)}';pg='lojas';panel()">${/^data:image\//.test(s.bn||'')?`<img src="${esc(s.bn)}" alt="">`:p?`<img src="${esc(p.img)}" alt="">`:`<div class="ph">${PLN(70)}</div>`}<div class="sr"><div><b>${esc(s.name)}</b><br><small class="ok">● Online</small></div><span class="rb">${ic('arr',18)}</span></div></div>`}).join('')||'<div class="empty">Você ainda não criou nenhuma loja.</div>';
 const fn=esc(seller.name.split(' ')[0]),canCreateStore=!!(seller.plan&&seller.plan.active&&sts.length<Number(seller.plan.stores||0));let b='';const DOMBOX=(pg==='lojas'&&cur)?await domBox(cur):'';if(request!==panelRequest)return;let planScreenState=null,planScreenError='';if(pg==='plan'){try{planScreenState=await API('GET','/seller/plan')}catch(e){planScreenError=e.message}if(request!==panelRequest)return}const bil=seller.billing||{};const BANNER=bil.due>0?`<div class="pc" style="border-color:#ff5a7a"><h3>Taxa Saturn pendente: ${R(bil.due)}</h3><small>Pague até ${new Date(bil.graceEndsAt).toLocaleString('pt-BR')} para evitar o bloqueio da conta.</small><br><button class="btn s" style="margin-top:10px" onclick="window._bill=true;panel()">Pagar agora</button></div>`:'';
 const G=pg==='inicio'?geoData(po):null;if(pg==='inicio'){
  const M=[1e4,5e4,1e5,25e4,5e5,1e6,2e6,5e6,1e7],goal=M.find(m=>m>rev)||2e7,pct=Math.min(100,rev/goal*100),recentStores=sts.filter(s=>Number(s.at)>now-d30).length;
  const stat=(icon,label,value,detail,kind='')=>`<div class="dash-stat ${kind}"><span class="dash-stat-icon">${ic(icon,22)}</span><div class="dash-stat-copy"><small>${label}</small><strong>${value}</strong><span>${detail}</span></div></div>`;
  const regions=G.cities.filter(c=>c.sales>0).length,originPrimary=regions?'Brasil':'Sem dados';
   const recent=od.slice(0,5);
    const activity=recent.map(o=>{const pending=o.status==='pendente'||o.status==='pending',diverted=pending&&o.hasReceipt,items=(o.items||[]).slice(0,2).map(i=>`${esc(i.name)} ×${Number(i.qty)||1}`).join(', ')||'Produtos não informados';return`<div class="dash-activity-row"><span class="dash-activity-icon ${pending?'pending':''}">${ic(diverted?'bell':pending?'card':'check',18)}</span><span class="dash-activity-copy"><b>${diverted?'Comprovante recebido · revisar':pending?'Pagamento aguardando':'Venda aprovada'} · ${esc(o.name||'Cliente')}</b><small>${items} · ${esc(o.storeName||sn(o.store)||'Sua loja')} · ${new Date(o.ts).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</small></span><span class="dash-activity-value"><b>${R(o.total)}</b><small class="${diverted?'dash-status-diverted':pending?'dash-status-pending':'dash-status-paid'}">${diverted?'Possível desvio':pending?'Pendente':'Concluída'}</small></span></div>`}).join('')||'<div class="dash-empty"><span>'+ic('cart',22)+'</span><b>Suas primeiras vendas aparecem aqui</b><small>Assim que um pedido for criado, você verá a atividade nesta área.</small></div>';
  b=`<section class="dash-welcome"><div class="dash-welcome-copy"><span class="dash-eyebrow"><i></i> PAINEL DA SUA LOJA</span><h1>Olá, ${fn}<span>.</span></h1><p>Veja o que está acontecendo com suas vendas hoje.</p></div><div class="dash-welcome-meta"><span class="dash-live"><i></i> Dados atualizados agora</span><span>${new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</span></div></section>
  <section class="dashboard-stats" aria-label="Resumo da loja">${stat('store','Lojas conectadas',sts.length,recentStores?`${recentStores} criada${recentStores===1?'':'s'} nos últimos 30 dias`:'Sua operação em um só lugar')}${stat('dollar','Faturamento aprovado',R(rev),'Total recebido nas suas lojas')}${stat('cart','Vendas concluídas',approvedCount.toLocaleString('pt-BR'),'Pedidos com pagamento confirmado')}
  <button type="button" class="dash-stat dash-stat-button dash-stat-pending" onclick="salesFilter='pending';go('vendas')"><span class="dash-stat-icon">${ic('card',22)}</span><span class="dash-stat-copy"><small>Aguardando pagamento</small><strong>${pendingCount===null?'—':pendingCount.toLocaleString('pt-BR')}</strong><span>${pendingTotal===null?'Não foi possível carregar':`${R(pendingTotal)} em pedidos`} <i>Ver vendas ${ic('arr',13)}</i></span></span></button></section>
  <section class="dashboard-primary-grid">
   <article class="pc dash-panel dash-growth"><div class="dash-panel-head"><div><span class="dash-section-kicker">DESEMPENHO</span><h2>${ic('chart',20)} Evolução das vendas</h2><p>Faturamento aprovado por período</p></div><div class="dash-periods" role="group" aria-label="Período do gráfico">${[['7d','7D'],['30d','30D'],['90d','90D'],['year','Ano']].map(([k,l])=>`<button type="button" data-dash-period="${k}" class="${dashboardPeriod===k?'on':''}" aria-pressed="${dashboardPeriod===k}" onclick="loadDashChart('${k}')">${l}</button>`).join('')}</div></div><div id="dashChartContent" class="dash-chart-content"><div class="dash-chart-loading"><i></i><span>Carregando faturamento…</span></div></div></article>
   <article class="pc dash-panel dash-origin"><div class="dash-panel-head"><div><span class="dash-section-kicker">VISÃO GLOBAL</span><h2>${ic('planet',21)} Origem dos pagamentos</h2><p>Regiões identificadas pelo CEP do pedido</p></div><span class="dash-origin-live"><i></i> Dados da loja</span></div><div class="gl-stage"><div class="gl-aura" aria-hidden="true"></div><div class="gl-orbit gl-orbit-one" aria-hidden="true"></div><div class="gl-orbit gl-orbit-two" aria-hidden="true"></div><div id="gl" class="gl" aria-label="Globo interativo com origem das vendas"></div><span class="gl-stage-caption">TERRA · REDE SATURN</span></div><div class="dash-origin-summary"><div class="gl-kpi"><small>País dos pedidos</small><b>${originPrimary}</b></div><div class="gl-kpi"><small>Regiões ativas</small><b>${regions.toLocaleString('pt-BR')}</b></div></div><div class="ol">${G.ol||'<div class="gl-no-data">As regiões aparecerão aqui quando houver pedidos com CEP.</div>'}</div><small class="hint">Arraste o globo para girar · use o scroll para aproximar</small></article>
  </section>
  <section class="pc dash-goal"><div class="dash-goal-icon">${ic('target',23)}</div><div class="dash-goal-copy"><span class="dash-section-kicker">PRÓXIMO MARCO</span><h2>Sua jornada de crescimento</h2><p>Faltam <b>${R(Math.max(0,goal-rev))}</b> para alcançar sua próxima meta.</p></div><div class="dash-goal-progress"><div class="dash-goal-amount"><strong>${R(rev)}</strong><span>de ${R(goal)}</span><b>${pct.toFixed(0)}%</b></div><div class="dash-goal-track" role="progressbar" aria-label="Progresso até a próxima meta" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div><div class="dash-goal-badge">${ic('planet',25)}<span>Próxima meta<b>${goal>=1e6?`R$ ${(goal/1e6).toLocaleString('pt-BR')} mi`:`R$ ${(goal/1000).toLocaleString('pt-BR')} mil`}</b></span></div></section>
  <section class="dashboard-bottom-grid"><article class="pc dash-panel dash-activity"><div class="dash-panel-head"><div><span class="dash-section-kicker">ACOMPANHAMENTO</span><h2>${ic('bolt',20)} Atividade recente</h2></div><button class="dash-text-link" onclick="go('vendas')">Ver vendas ${ic('arr',14)}</button></div><div class="dash-activity-list">${activity}</div></article><article class="pc dash-panel dash-stores"><div class="dash-panel-head"><div><span class="dash-section-kicker">SEU NEGÓCIO</span><h2>${ic('store',20)} Suas lojas</h2></div><button class="dash-text-link" onclick="go('lojas')">Gerenciar ${ic('arr',14)}</button></div><div class="sg">${cards}</div></article></section>`;
 }
 if(pg==='vendas'){
   const allSales=od,shown=salesFilter==='pending'?allSales.filter(o=>o.status==='pendente'||o.status==='pending'):allSales;
  const pendingWarning=pendingCount===null?'<div class="dash-sales-warning">Não foi possível carregar os pagamentos pendentes agora. Tente novamente em instantes.</div>':'';
   const rows=shown.map(o=>{const pending=o.status==='pendente'||o.status==='pending',diverted=pending&&o.hasReceipt,items=(o.items||[]).map(i=>`${esc(i.name)} <small>× ${Number(i.qty)||1} · ${R((Number(i.price)||0)*(Number(i.qty)||1))}</small>`).join('<br>')||'—',status=diverted?`<span class="dash-order-status diverted" title="Comprovante enviado, mas o gateway ainda não confirmou. Valide no painel do provedor."><i></i>Possível desvio</span><small class="order-proof-note">Comprovante recebido · confirme no gateway</small>`:pending?'<span class="dash-order-status pending"><i></i>Aguardando pagamento</span>':o.status==='pago'?'<span class="dash-order-status paid"><i></i>Pagamento aprovado</span>':`<span class="dash-order-status cancelled"><i></i>${esc(o.status)}</span>`,proof=o.hasReceipt?`<button class="order-proof-button" onclick="viewOrderReceipt('${esc(o.id)}')">${ic('eye',15)} Ver comprovante</button>`:'<span class="order-no-proof">—</span>';return`<tr><td><span class="dash-sale-date">${new Date(o.ts).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'})}</span><small>${new Date(o.ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small></td><td><b>${esc(o.storeName||sn(o.store)||'Sua loja')}</b></td><td class="order-items-cell">${items}</td><td class="order-customer-cell"><b>${esc(o.name||'Cliente')}</b><small>${esc(o.email||'')}</small></td><td class="order-address-cell">${esc(o.addr||'Endereço não informado')}<small>CEP ${esc(o.cep||'—')}</small></td><td><b>${R(o.total)}</b></td><td>${status}${proof}</td></tr>`}).join('')||`<tr><td colspan="7"><div class="dash-empty"><span>${ic(salesFilter==='pending'?'check':'cart',22)}</span><b>${salesFilter==='pending'?'Nenhum pagamento pendente':'Nenhuma venda para exibir'}</b><small>${salesFilter==='pending'?'Novos pedidos aguardando confirmação aparecerão aqui.':'As vendas aprovadas e pendentes serão exibidas nesta lista.'}</small></div></td></tr>`;
  b=`<section class="dash-welcome"><div class="dash-welcome-copy"><span class="dash-eyebrow"><i></i> PEDIDOS DA SUA LOJA</span><h1>Vendas<span>.</span></h1><p>Acompanhe pedidos aprovados e pagamentos aguardando confirmação.</p></div><button class="btn g dash-back" onclick="go('inicio')">${ic('arr',16)} Voltar ao dashboard</button></section><div class="dash-sales-summary"><div><small>Vendas concluídas</small><b>${approvedCount.toLocaleString('pt-BR')}</b></div><div><small>Aguardando pagamento</small><b>${pendingCount===null?'—':pendingCount.toLocaleString('pt-BR')}</b></div><div><small>Valor pendente</small><b>${pendingTotal===null?'—':R(pendingTotal)}</b></div></div>${pendingWarning}<div class="dash-sales-filters" role="tablist" aria-label="Filtrar vendas"><button type="button" class="${salesFilter==='all'?'on':''}" aria-selected="${salesFilter==='all'}" onclick="salesFilter='all';panel()">Todas as vendas <span>${allSales.length.toLocaleString('pt-BR')}</span></button><button type="button" class="${salesFilter==='pending'?'on':''}" aria-selected="${salesFilter==='pending'}" onclick="salesFilter='pending';panel()">Aguardando pagamento <span>${pendingCount===null?'—':pendingCount.toLocaleString('pt-BR')}</span></button></div><article class="pc dash-panel dash-sales-table"><div class="dash-table-heading"><div><h2>${salesFilter==='pending'?'Pagamentos pendentes':'Pedidos recentes'}</h2><p>${salesFilter==='pending'?'Pedidos que ainda aguardam confirmação do pagamento.':'Histórico de pedidos recebidos pelas suas lojas.'}</p></div>${salesFilter==='pending'&&pendingCount>1000?`<span>Exibindo os 1.000 mais recentes</span>`:''}</div><div class="scroll"><table><thead><tr><th>Data do pedido</th><th>Loja</th><th>Itens</th><th>Valor</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></article>`;
 } if(pg==='lojas'){const s=cur&&sts.find(x=>x.id===cur);
  if(newS)b=`<button class="btn g s" onclick="newS=false;panel()">Voltar</button>`+sform(null);
  else if(s)b=`<button class="btn g s" onclick="cur=null;panel()">Voltar</button><h1>${esc(s.name)}</h1><p class="sub">Link da loja: <a class="pu" href="#loja-${esc(s.id)}">${esc(location.href.split('#')[0])}#loja-${esc(s.id)}</a></p>`+sform(s)+pc('Domínio próprio',DOMBOX)+pc('Novo produto',pform())+`<div class="sg" style="margin-top:16px">${pr.filter(p=>p.store===s.id).map(p=>`<div class="pc"><img src="${esc(p.img)}" class="pi" alt=""><b>${esc(p.name)}</b><br>${R(p.price)} <small>${esc(p.cat)}</small><br><button class="btn g s" onclick="delProd('${esc(p.id)}')">Excluir</button></div>`).join('')}</div>`;
  else b=`<h1>Minhas Lojas</h1><button class="btn" onclick="newS=true;panel()">Nova loja</button><div class="sg" style="margin-top:16px">${cards}</div>`}
  if(pg==='fat'){b=`<div class="rv-pagehead"><div class="rv-page-title"><span class="rv-page-icon">${ic('chart',26)}</span><div><h1>Faturamento</h1><p class="sub">Acompanhe o desempenho da sua loja em tempo real.</p></div></div><div class="rv-period"><button id="rvPeriodButton" class="rv-period-button" type="button" aria-haspopup="true" aria-expanded="false" onclick="const m=document.getElementById('rvPeriodMenu'),o=!m.classList.contains('on');m.classList.toggle('on',o);this.setAttribute('aria-expanded',o)"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg><span id="rvPeriodLabel">${RVL[rvP]}</span>${ic('chev',18)}</button><div class="rv-period-menu" id="rvPeriodMenu">${Object.keys(RVL).map(k=>`<button class="${k===rvP?'on':''}" type="button" onclick="loadRev('${k}')">${RVL[k]}</button>`).join('')}</div></div></div><div id="rv"><p class="sub">Carregando…</p></div>`;setTimeout(()=>loadRev(),30)}
 if(pg==='trans')b=`<h1>Transações</h1>`+pc('Todas as vendas',`<div class="scroll"><table><tr><th>Data</th><th>Loja</th><th>Cliente</th><th>CEP</th><th>Total</th><th>Taxa ${fpt()}%</th><th>Líquido</th><th>Status</th></tr>${od.map(o=>`<tr><td>${new Date(o.ts).toLocaleString('pt-BR')}</td><td>${esc(sn(o.store))}</td><td>${esc(o.email)}</td><td>${esc(o.cep)}</td><td>${R(o.total)}</td><td>${R(o.total*fee())}</td><td>${R(o.total*(1-fee()))}</td><td class="ok">${esc(o.status)}</td></tr>`).join('')||'<tr><td colspan=8 class="empty">Sem transações</td></tr>'}</table></div>`);
 if(pg==='plan')b=planMarkup(planScreenState,planScreenError);
 if(pg==='conf')b=`<h1>Configurações</h1><div class="pc" style="max-width:460px"><label>Nome</label><input class="in" id="sn" value="${esc(seller.name)}"><label>E-mail</label><input class="in" id="se" value="${esc(seller.email)}"><label>Celular</label><input class="in" id="sp" value="${esc(seller.phone||'')}"><button class="btn" onclick="saveSeller()">Salvar</button></div>`+pcPush();
  if(pg==='pixels'){const ps=sts.find(x=>x.id===pixelStoreId)||sts[0]||null;pixelStoreId=ps&&ps.id||null;b=pixelSettingsPage(sts,ps)}
  if(pg==='sup'){b='<h1>Suporte</h1><div id="sp"></div>';supT=null;setTimeout(supSeller,30)}
  if(SOON[pg])b=`<h1>${SOON[pg]}</h1>`+pc('Em breve','<p class="sub">Esta área ainda está em construção.</p>');
   panelBusyEnd(A);A.className='gx gd';
   const existingShell=$('.sh-seller'),existingMain=existingShell?.querySelector('.mn');
   if(existingShell&&existingMain){
    existingMain.className=`mn ${pg==='fat'?'mn-billing':''}`;
    existingMain.querySelectorAll(':scope > :not(.tb)').forEach(el=>el.remove());
    existingMain.insertAdjacentHTML('beforeend',BANNER+b);
    existingShell.querySelectorAll('.sb nav > a').forEach((a,i)=>a.classList.toggle('on',!!NAV[i]&&NAV[i][0]===pg));
   }else A.innerHTML=BG+`<div class="sh sh-seller"><button type="button" class="nav-scrim" aria-label="Fechar menu" onclick="this.closest('.sh-seller').classList.remove('nav-open');document.body.classList.remove('nav-locked');document.querySelector('.seller-menu-toggle')?.setAttribute('aria-label','Abrir menu')"></button><aside class="sb"><div class="sl">${PLN(86)}<div class="bt s">SATURN</div><div class="stt s">STORE</div></div><nav>${NAV.map(n=>`<a class="${pg===n[0]?'on':''}" onclick="go('${n[0]}')">${ic(n[2],22)} ${n[1]}</a>`).join('')}${own?`<a onclick="location.hash='admin'">${ic('shield',22)} Admin</a>`:''}</nav><div class="promo">${ic('rocket',34)}<b>Cresça ainda mais<br>com a Saturn Store!</b><button class="btn s" onclick="go('plan')">Ver planos ${ic('arr',14)}</button></div><div class="us"><span class="av">${esc(seller.name[0].toUpperCase())}</span><div><b>${esc(seller.name)}</b><br><small>vendedor(a)</small></div>${ic('chev',18)}</div></aside><main class="mn ${pg==='fat'?'mn-billing':''}"><div class="tb"><button type="button" class="seller-menu-toggle" aria-label="Abrir menu" onclick="const s=this.closest('.sh-seller');s.classList.toggle('nav-open');document.body.classList.toggle('nav-locked',s.classList.contains('nav-open'));this.setAttribute('aria-label',s.classList.contains('nav-open')?'Fechar menu':'Abrir menu')">${ic('bars',20)}</button>${themeToggleMarkup()}<div class="se">${ic('search',20)}<input placeholder="Buscar por lojas, transações ou recursos..." onkeydown="if(event.key==='Enter')go('trans')"></div><span class="bell">${ic('bell',24)}<i></i></span><button class="btn" onclick="logout()">Sair da conta ${ic('arr',16)}</button></div>${BANNER}${b}</main></div>`;
  const bell=$('.sh-seller .tb .bell');if(bell)bell.outerHTML=`<div class="notice-wrap"><button type="button" id="sellerNoticeBell" class="bell" aria-label="Notificações" onclick="event.stopPropagation();toggleNoticeMenu()">${ic('bell',23)}<i></i><span class="notice-count"></span></button><div id="sellerNoticeMenu" class="notice-menu"></div></div>`;
  if(pg==='vendas'){const h=$('.dash-sales-table thead tr');if(h)h.innerHTML='<th>Data</th><th>Loja</th><th>Produto</th><th>Cliente</th><th>Endereço</th><th>Valor</th><th>Status · comprovante</th>';if(proofPendingCount){const f=$('.dash-sales-filters');if(f){const n=document.createElement('div');n.className='dash-sales-warning diverted-warning';n.innerHTML=`<b>${proofPendingCount} pedido(s) pendentes com comprovante enviado.</b> Pode haver divergência ou atraso do gateway. Confirme o pagamento diretamente no provedor antes de enviar o produto.`;f.before(n)}}}
  if(pg==='trans'){const t=$('.sh-seller .mn .pc .scroll table');if(t)t.innerHTML=`<thead><tr><th>Data</th><th>Loja</th><th>Cliente</th><th>Produtos</th><th>Endereço</th><th>Valor</th><th>Status</th><th>Comprovante</th></tr></thead><tbody>${od.map(o=>`<tr><td>${new Date(o.ts).toLocaleString('pt-BR')}</td><td>${esc(o.storeName||sn(o.store))}</td><td><b>${esc(o.name||'Cliente')}</b><small>${esc(o.email||'')}</small></td><td>${(o.items||[]).map(i=>`${esc(i.name)} × ${Number(i.qty)||1}`).join('<br>')||'—'}</td><td>${esc(o.addr||'—')}<small>CEP ${esc(o.cep||'—')}</small></td><td><b>${R(o.total)}</b></td><td>${o.status==='pendente'&&o.hasReceipt?'<span class="dash-order-status diverted">Possível desvio</span>':esc(o.status)}</td><td>${o.hasReceipt?`<button class="order-proof-button" onclick="viewOrderReceipt('${esc(o.id)}')">${ic('eye',15)} Ver</button>`:'—'}</td></tr>`).join('')}</tbody>`}
  if(pg==='lojas'&&!cur&&!newS&&!canCreateStore){const c=$('.sh-seller .mn>h1 + button'),grid=$('.sh-seller .mn .sg');if(c){c.textContent=seller.plan&&seller.plan.active?'Conhecer planos':'Escolher um plano';c.onclick=()=>go('plan')}if(grid){const n=document.createElement('div');n.className='plan-limit-callout';n.innerHTML=seller.plan&&seller.plan.active?`Seu plano ${esc(seller.plan.name)} já chegou ao limite de ${Number(seller.plan.stores)||0} lojas.`:'Para criar sua primeira loja, escolha um plano Saturn.';grid.before(n)}}
  startAnnouncementPolling();if(pg==='plan')runPlanPolling(planScreenState);else clearInterval(window._planI);
  const gl=$('#gl');if(gl)salesGlobe(gl,G);if(pg==='inicio')loadDashChart(dashboardPeriod);
}

function approvalView(A){
 const rj=seller.approval==='rejected';A.className='gx gd';
 A.innerHTML=BG+`<div class="au">${logo()}<div class="glass"><span class="pill">${ic(rj?'lock':'shield',16)} ${rj?'Conta não aprovada':'Conta em análise'}</span><h2>${rj?'Cadastro recusado':'Aguardando aprovação'}</h2>`
 +(rj?`<p class="sub">A administração da Saturn Store não aprovou esta conta.${seller.approvalNote?`<br><b>Motivo:</b> ${esc(seller.approvalNote)}`:''}<br>Fale com o suporte para revisar.</p>`
  :`<p class="sub">Recebemos seu cadastro, <b>${esc(seller.name.split(' ')[0])}</b>! Assim que a Saturn Store aprovar sua conta, você poderá escolher um plano e começar a montar sua loja.</p><button class="btn w" onclick="panel()">Verificar novamente ${ic('arr',20)}</button>`)
 +`<p style="margin-top:16px"><a class="lk" onclick="logout()">Sair da conta</a></p></div></div>`}
// ---- FATURAMENTO AO VIVO (central de comando espacial 3D + HUD futurista + SSE em tempo real)
const LV_P=[['today','Hoje'],['yesterday','Ontem'],['7d','Últimos 7 dias'],['30d','Últimos 30 dias'],['month','Este mês'],['custom','Personalizado']];
const LV_L={today:'DO DIA',yesterday:'DE ONTEM','7d':'DOS ÚLTIMOS 7 DIAS','30d':'DOS ÚLTIMOS 30 DIAS',month:'DESTE MÊS',custom:'PERSONALIZADO',all:'TOTAL'};
const LV_CMP={today:'ontem',yesterday:'dia anterior','7d':'7 dias anteriores','30d':'30 dias anteriores',month:'mês anterior',custom:'período anterior',all:'período anterior'};
const LV_NF=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const LV_IF=new Intl.NumberFormat('pt-BR');
const lvN=n=>LV_NF.format(n);
const lvYmd=d=>new Date(d-3*3600e3).toISOString().slice(0,10);
function lvChartSvg(series){
 const pts=Array.isArray(series)&&series.length?series:[{v:0},{v:0}];
 const w=320,h=86,p=8,max=Math.max(1,...pts.map(x=>x.v||0));
 const xy=pts.map((pt,i)=>[p+(i/(Math.max(1,pts.length-1)))*(w-p*2),h-p-((pt.v||0)/max)*(h-p*2)]);
 const line=xy.map((c,i)=>(i?'L':'M')+c[0].toFixed(1)+','+c[1].toFixed(1)).join(' ');
 const area=line+` L${xy[xy.length-1][0].toFixed(1)},${h} L${xy[0][0].toFixed(1)},${h} Z`;
 const last=xy[xy.length-1];
 return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="lv-spark">
  <defs><linearGradient id="lvsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a855f7" stop-opacity=".55"/><stop offset="1" stop-color="#4c1d95" stop-opacity="0"/></linearGradient></defs>
  <path d="${area}" fill="url(#lvsg)"/><path d="${line}" fill="none" stroke="#d8b4fe" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4" fill="#fff" stroke="#a855f7" stroke-width="2.5"/></svg>`;
}
async function liveRev(arg,request=routeRequest){
 clearInterval(window._lvI);clearInterval(window._lvClk);cancelAnimationFrame(window._lvR);
 if(window._lvES){window._lvES.close();window._lvES=null}
 if(window._lvDestroy){window._lvDestroy();window._lvDestroy=null}
 const A=$('#app');let me=null;try{me=await D.get('sellers',uid)}catch(e){}
 if(request!==routeRequest)return;
 if(!me){location.hash='painel';return}
 const adm=me.role==='admin',demo=adm&&arg==='demo';
 if(!adm&&me.approval&&me.approval!=='approved'){location.hash='painel';return}
 let per='today',store='all',stores=[],cFrom=lvYmd(Date.now()-6*864e5),cTo=lvYmd(Date.now());
  if(!adm)try{stores=await D.list('stores',['owner',me.id])}catch(e){}
  if(request!==routeRequest)return;
 const L={rev:0,tRev:0,sales:0,tSales:0,tkt:0,tTkt:0,last:0,tLast:0,first:true};
 A.className='lvx';
 A.innerHTML=`<div class="lv lv-command" id="lv">
 <canvas id="lv-canvas" class="lv-canvas" aria-hidden="true"></canvas>
 <div class="lv-grid-lines" aria-hidden="true"></div>
 <header class="lv-top">
  <div class="lv-logo">${PLN(56)}<span><b>SATURN</b><small>STORE</small></span></div>
  <div class="lv-title-pill"><span class="lv-dot"></span><div><b>PAINEL DE FATURAMENTO</b><small>VISÃO GERAL EM TEMPO REAL</small></div></div>
  <div class="lv-ctl">
   ${stores.length>1?`<select class="lv-sel" id="lvst"><option value="all">Todas as lojas</option>${stores.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>`:''}
   <div class="lv-clock-pill"><i class="lv-on"></i><span>Online</span><b id="lvclk">--:--:--</b></div>
   <div class="lv-dd">
    <button id="lvdb" aria-haspopup="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg><span id="lvpl">Hoje</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></button>
    <ul id="lvul">${LV_P.map(p=>`<li data-p="${p[0]}" class="${p[0]==='today'?'on':''}">${p[1]}</li>`).join('')}</ul>
    <div class="lv-custom" id="lvcu">
     <div class="lv-cu-row"><label>De<input type="date" id="lvdf" value="${cFrom}"></label><label>Até<input type="date" id="lvdt" value="${cTo}"></label></div>
     <button class="lv-cu-btn" id="lvdapply">Aplicar período</button>
    </div>
   </div>
   <button class="lv-fs-btn" id="lvfs" title="Tela cheia">⛶</button>
  </div>
 </header>

 <main class="lv-stage">
  <section class="lv-col lv-col-l">
   <article class="lv-card lv-card-hero" id="lvfr">
    <div class="lv-card-in">
     <div class="lv-card-hd"><span class="lv-ico">${ic('chart',20)}</span><span>FATURAMENTO <em id="lvlb">DO DIA</em></span></div>
     <div class="lv-num"><span>R$</span><b id="lvn">0,00</b></div>
     <div class="lv-delta flat" id="lvd"><span class="lv-delta-ico">●</span><span>Sincronizando...</span></div>
    </div>
   </article>
   <article class="lv-card">
    <div class="lv-card-in">
     <div class="lv-card-hd"><span class="lv-ico">${ic('bolt',18)}</span><span>ÚLTIMA VENDA CONFIRMADA</span></div>
     <div class="lv-val-sm" id="lvlast">R$ 0,00</div>
     <div class="lv-meta" id="lvlastat">Aguardando movimentação</div>
    </div>
   </article>
  </section>

  <div class="lv-center-spacer" aria-hidden="true"></div>

  <section class="lv-col lv-col-r">
   <article class="lv-card">
    <div class="lv-card-in">
     <div class="lv-card-hd"><span class="lv-ico">${ic('cart',18)}</span><span>VENDAS REALIZADAS</span></div>
     <div class="lv-val" id="lvsales">0</div>
     <div class="lv-meta">Pagamentos confirmados</div>
    </div>
   </article>
   <article class="lv-card">
    <div class="lv-card-in">
     <div class="lv-card-hd"><span class="lv-ico">${ic('card',18)}</span><span>TICKET MÉDIO</span></div>
     <div class="lv-val" id="lvtkt">R$ 0,00</div>
     <div class="lv-meta">Valor médio por pedido</div>
    </div>
   </article>
   <article class="lv-card lv-card-chart">
    <div class="lv-card-in">
     <div class="lv-card-hd"><span class="lv-ico">${ic('bars',18)}</span><span>EVOLUÇÃO DO FATURAMENTO</span></div>
     <div class="lv-chart-box" id="lvchart">${lvChartSvg([])}</div>
    </div>
   </article>
  </section>
 </main>

 <div class="lv-toast" id="lvt"></div>
 <footer class="lv-bot">
  <div class="lv-bot-l"><a class="lv-back" onclick="location.hash=${adm?"'admin'":"'painel'"}">← Voltar</a><span class="lv-health"><i class="lv-on"></i> Sistema operando normalmente</span></div>
  <div class="lv-bot-c">${demo?'<span class="lv-chip">DEMONSTRAÇÃO · DADOS SIMULADOS</span>':'<b>SATURN STORE</b><small>CONECTANDO VOCÊ AO UNIVERSO DAS VENDAS</small>'}</div>
  <div class="lv-bot-r"><span>Grandes conquistas começam aqui.</span>${ic('rocket',16)}</div>
 </footer>
</div>`;

 const scene = window.SaturnLive ? window.SaturnLive.mount($('#lv-canvas')) : null;
 window._lvDestroy = () => { if (scene) scene.destroy(); clearInterval(window._lvClk); };

 const clk=$('#lvclk');
 const tickClk=()=>{if(clk)clk.textContent=new Date().toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour12:false})};
 tickClk();window._lvClk=setInterval(tickClk,1000);

 const num=$('#lvn'), elSales=$('#lvsales'), elTkt=$('#lvtkt'), elLast=$('#lvlast'), fr=$('#lvfr'), dl=$('#lvd');
 const drawAll=()=>{
  num.textContent=lvN(L.rev);
  elSales.textContent=LV_IF.format(Math.round(L.sales));
  elTkt.textContent='R$ '+lvN(L.tkt);
  elLast.textContent='R$ '+lvN(L.last);
 };
 const flash=()=>{
  fr.classList.remove('surge'); void fr.offsetWidth; fr.classList.add('surge');
  if(scene) scene.pulse();
 };
 const tween=(dur)=>{
  cancelAnimationFrame(window._lvR);
  const fRev=L.rev, fSales=L.sales, fTkt=L.tkt, fLast=L.last;
  const tRev=L.tRev, tSales=L.tSales, tTkt=L.tTkt, tLast=L.tLast;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||(fRev===tRev&&fSales===tSales&&fTkt===tTkt&&fLast===tLast)){
   L.rev=tRev;L.sales=tSales;L.tkt=tTkt;L.last=tLast;drawAll();return;
  }
  const t0=performance.now();
  num.parentElement.classList.add('grow');
  const step=n=>{
   const t=Math.min(1,(n-t0)/dur);
   const e=1-Math.pow(1-t,3); // easeOutCubic: suave, responsivo e sem arrasto no final
   L.rev=fRev+(tRev-fRev)*e;
   L.sales=fSales+(tSales-fSales)*e;
   L.tkt=fTkt+(tTkt-fTkt)*e;
   L.last=fLast+(tLast-fLast)*e;
   drawAll();
   if(t<1){window._lvR=requestAnimationFrame(step)}
   else{L.rev=tRev;L.sales=tSales;L.tkt=tTkt;L.last=tLast;drawAll();num.parentElement.classList.remove('grow')}
  };
  window._lvR=requestAnimationFrame(step);
 };
 const toast=d=>{const t=$('#lvt');if(!t)return;t.textContent='+ R$ '+lvN(d);t.classList.remove('on');void t.offsetWidth;t.classList.add('on')};
 const renderDelta=(pct,prev)=>{
  if(!dl)return;
  const ref=LV_CMP[per]||'período anterior';
  if(pct===null||pct===undefined){
   dl.className='lv-delta flat';
   dl.innerHTML=`<span class="lv-delta-ico">◆</span><span>${prev===0?'Sem base em '+ref:'Comparativo indisponível'}</span>`;
   return;
  }
  const up=pct>0, down=pct<0;
  dl.className='lv-delta '+(up?'up':down?'dn':'flat');
  const abs=Math.abs(pct).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
  dl.innerHTML=`<span class="lv-delta-ico">${up?'↑':down?'↓':'●'}</span><span>${up?'+':down?'-':''}${abs}% vs. ${ref}</span>`;
 };
 const load=async reset=>{
  try{
   let q='period='+per+'&store='+encodeURIComponent(store)+'&series=1';
   if(per==='custom') q+='&from='+encodeURIComponent(cFrom)+'&to='+encodeURIComponent(cTo);
   const r=await API('GET',adm?'/admin/stats?'+q+'&demo='+(demo?1:0):'/seller/stats?'+q);
   if(!$('#lvn'))return;
   $('#lvlb').textContent=per==='custom'?(cFrom.split('-').reverse().join('/')+' – '+cTo.split('-').reverse().join('/')):(LV_L[per]||'DO DIA');
   renderDelta(r.deltaPct, r.prevRevenue);
   $('#lvlastat').textContent=r.lastAt?('Confirmada às '+new Date(r.lastAt).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour12:false})):'Sem vendas no período';
   $('#lvchart').innerHTML=lvChartSvg(r.series);
   if(reset){L.rev=0;L.sales=0;L.tkt=0;L.last=0;drawAll()}
   const increased=!reset&&!L.first&&r.revenue>L.tRev;
   const delta=r.revenue-L.tRev;
   L.tRev=r.revenue;L.tSales=r.sales;L.tTkt=r.ticket;L.tLast=r.lastTotal||0;
   if(reset||L.first)tween(900);
   else{tween(650);if(increased){toast(delta);flash()}}
   L.first=false;
  }catch(e){if(e.status===401||e.status===403){clearInterval(window._lvI);clearInterval(window._lvClk);if(window._lvES){window._lvES.close();window._lvES=null}location.hash='painel'}}};

 $('#lvdb').onclick=e=>{e.stopPropagation();$('#lvcu').classList.remove('on');$('#lvul').classList.toggle('on')};
 document.addEventListener('click',e=>{
  const u=$('#lvul'),c=$('#lvcu');
  if(u&&!e.target.closest('.lv-dd'))u.classList.remove('on');
  if(c&&!e.target.closest('.lv-dd'))c.classList.remove('on');
 });
 $('#lvul').onclick=e=>{
  const p=e.target.dataset.p;if(!p)return;
  $('#lvul').querySelectorAll('li').forEach(li=>li.classList.toggle('on',li.dataset.p===p));
  $('#lvul').classList.remove('on');
  if(p==='custom'){$('#lvcu').classList.add('on');return}
  per=p;$('#lvpl').textContent=e.target.textContent;load(true);
 };
 $('#lvdapply').onclick=()=>{
  const f=$('#lvdf').value, t=$('#lvdt').value;
  if(!f||!t||f>t){alert('Selecione um intervalo de datas válido.');return}
  cFrom=f;cTo=t;per='custom';
  $('#lvpl').textContent=f.slice(5).split('-').reverse().join('/')+' – '+t.slice(5).split('-').reverse().join('/');
  $('#lvcu').classList.remove('on');
  load(true);
 };
 const sel=$('#lvst');if(sel)sel.onchange=()=>{store=sel.value;load(true)};
 $('#lvfs').onclick=()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()};

 await load(true);
 if(window.EventSource){
  const es=new EventSource('/api/'+(adm?'admin':'seller')+'/stats/stream');
  window._lvES=es;
  es.addEventListener('revenue',()=>{if($('#lvn'))load(false)});
 }
 window._lvI=setInterval(()=>{if(!$('#lvn')){clearInterval(window._lvI);return}load(false)},15000);
}
function authBusy(on){const b=$('#authSubmit');if(!b)return;b.disabled=on;b.dataset.html||=b.innerHTML;b.innerHTML=on?`<span class="auth-spinner" aria-hidden="true"></span> Aguarde...`:b.dataset.html}
async function regSeller(){const n=$('#sn').value.trim(),e=$('#se').value.trim(),p=$('#sp').value.replace(/\D/g,''),w=$('#sw').value,confirmPassword=$('#swr').value,terms=$('#authTerms')?.checked;if(!n||!/.+@.+\..+/.test(e)||p.length<10||w.length<8){authMessage('Preencha nome, e-mail válido, celular com DDD e senha de pelo menos 8 caracteres.');return}if(w!==confirmPassword){authMessage('As senhas não coincidem. Confira e tente novamente.');$('#swr').focus();return}if(!terms){authMessage('Aceite os Termos de Uso e a Política de Privacidade para continuar.');return}
 authMessage('');authBusy(true);try{await API('POST','/auth/register',{name:n,email:e,phone:p,password:w});panel()}catch(err){authMessage(err.message||'Não foi possível criar sua conta agora.');authBusy(false)}}
async function doLogin(){const e=$('#se').value.trim(),w=$('#sw').value;if(!e||!w){authMessage('Informe seu e-mail e sua senha para continuar.');return}authMessage('');authBusy(true);try{await API('POST','/auth/login',{email:e,password:w});panel()}catch(err){authMessage(err.message||'Não foi possível entrar agora.');authBusy(false)}}
async function saveSeller(){try{await API('PATCH','/me',{name:$('#sn').value.trim(),email:$('#se').value.trim(),phone:$('#sp').value.replace(/\D/g,'')});panel()}catch(err){alert(err.message)}}
async function logout(){try{await API('POST','/auth/logout',{})}catch(e){}seller=null;window._bill=false;AM='login';panel()}
async function readStore(base){const f=i=>$(i).files[0],o={...base,name:$('#ln').value.trim(),desc:$('#ld').value.trim(),theme:(document.querySelector('input[name=lt]:checked')||{}).value||'dark',pixels:{meta:$('#metaPixel')?.value.trim()||'',tiktok:$('#tiktokPixel')?.value.trim()||'',googleAds:$('#googleAdsId')?.value.trim()||'',googleAdsLabel:$('#googleAdsLabel')?.value.trim()||''},msgs:$('#lm').value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,8),cupom:$('#lp').value.trim().toUpperCase(),cpct:Math.min(90,Math.max(1,parseInt($('#lpc').value)||10))};
 if(f('#lg')){await imgCheck(f('#lg'),'logo');o.logo=await shrink(f('#lg'),260,'image/png')}if(f('#lbn')){await imgCheck(f('#lbn'),'bn');o.bn=await shrink(f('#lbn'),1200,'image/jpeg',.65)}delete o.banner;if(!o.msgs.length)o.msgs=['Bem-vindo à '+o.name];return o}
async function mkStore(){try{await mkStore0()}catch(e){alert(e.message)}}
async function mkStore0(){const n=$('#ln').value.trim();if(!n){alert('Informe o nome da loja.');return}let id=slugify(n);if(await D.get('stores',id))id+='-'+uidn().slice(-3);const o=await readStore({owner:uid,at:Date.now()});if(JSON.stringify(o).length>240000){alert('As imagens ficaram grandes demais. Use imagens menores.');return}await D.set('stores',id,o);cur=id;newS=false;panel()}
async function saveStore(){try{await saveStore0()}catch(e){alert(e.message)}}
async function saveStore0(){const s=await D.get('stores',cur),o=await readStore(s);if(JSON.stringify(o).length>240000){alert('As imagens ficaram grandes demais. Use imagens menores.');return}await D.set('stores',cur,o);panel()}
function shrink(f,m=520,t='image/jpeg',q=.72){return new Promise(r=>{const i=new Image();i.onload=()=>{const k=Math.min(1,m/i.width),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);r(c.toDataURL(t,q))};i.src=URL.createObjectURL(f)})}
async function addProd(){try{await addProd0()}catch(e){alert(e.message)}}
async function addProd0(){const n=$('#pn').value.trim(),p=parseFloat($('#pp').value),f=$('#pf').files[0];if(!n||!p||!f){alert('Preencha nome, preço e imagem.');return}await imgCheck(f,'prod');
 await D.set('products',uidn(),{store:cur,name:n,cat:$('#pk').value.trim(),price:p,old:parseFloat($('#po').value)||0,img:await shrink(f,720)});panel()}
async function delProd(id){if(confirm('Excluir produto?')){try{await D.del('products',id);panel()}catch(e){alert(e.message)}}}
// ---- GLOBO 3D DE VENDAS (canvas interativo com projeção esférica)
const CEPR={0:['Grande São Paulo',-23.55,-46.63],1:['Interior de São Paulo',-22.5,-48.5],2:['Rio de Janeiro e Espírito Santo',-20.4,-41.8],3:['Minas Gerais',-18.5,-44],4:['Bahia e Sergipe',-12.6,-39.2],5:['PE, AL, PB e RN',-8.8,-36],6:['CE, PI, MA e Norte',-4.5,-48],7:['Centro-Oeste',-15.5,-52],8:['Paraná e Santa Catarina',-25.3,-50],9:['Rio Grande do Sul',-30.2,-53]};
const li=(n,p,pct=0)=>`<div class="gl-row"><div class="gl-row-top"><span><i class="dot"></i>${esc(n)}</span><b>${esc(p)}</b></div><div class="gl-bar"><i style="width:${Math.min(100,Math.max(4,pct))}%"></i></div></div>`;
function geoData(po){
 const m={};po.forEach(o=>{const key=String(o.cep||'').replace(/\D/g,'')[0],c=CEPR[key];if(c)(m[c[0]]=m[c[0]]||{city:c[0],country:'Brasil',lat:c[1],lng:c[2],sales:0}).sales++});
 const list=Object.values(m).sort((a,b)=>b.sales-a.sales);
 const tot=po.length||1;
 const ol=list.slice(0,5).map(c=>{const pct=Math.round((c.sales/tot)*1000)/10;return li(c.city,pct.toFixed(1).replace('.',',')+'%',pct)}).join('');
 return{demo:false,cities:Object.values(m),ol,orders:po.length};
}
const LAND=[[[-168,66],[-162,70],[-141,70],[-125,70],[-95,72],[-82,68],[-62,60],[-56,52],[-66,45],[-70,42],[-76,35],[-81,31],[-80,25],[-83,29],[-90,30],[-97,26],[-97,21],[-90,21],[-87,21],[-88,16],[-83,15],[-83,9],[-80,8],[-85,10],[-92,14],[-105,20],[-110,24],[-112,29],[-117,32],[-121,35],[-124,40],[-124,48],[-130,55],[-140,60],[-152,59],[-165,55]],
[[-73,78],[-60,82],[-30,83],[-20,76],[-22,70],[-40,65],[-50,62],[-55,68],[-68,76]],
[[-77,8],[-72,12],[-62,10],[-52,5],[-50,0],[-40,-3],[-35,-6],[-39,-14],[-41,-22],[-48,-26],[-53,-34],[-58,-38],[-65,-41],[-66,-47],[-69,-52],[-72,-54],[-75,-48],[-73,-38],[-71,-30],[-70,-18],[-76,-14],[-81,-6],[-80,0],[-78,3]],
[[-9,37],[-9,43],[-2,44],[-4,48],[2,51],[8,54],[10,57],[5,60],[10,64],[18,70],[28,71],[40,67],[44,68],[60,69],[70,73],[80,73],[100,77],[112,74],[130,72],[150,71],[170,70],[180,68],[178,64],[165,60],[160,54],[156,51],[141,53],[140,48],[135,43],[129,41],[127,38],[126,34],[122,40],[121,32],[120,26],[110,21],[108,16],[109,11],[105,9],[100,13],[100,6],[103,1],[98,8],[98,16],[94,18],[91,23],[87,21],[80,15],[77,8],[73,17],[72,21],[67,25],[58,25],[57,27],[50,30],[48,29],[51,25],[56,24],[59,22],[55,17],[44,13],[43,16],[35,28],[34,31],[36,36],[30,36],[26,38],[26,41],[22,37],[19,41],[14,45],[12,44],[16,40],[16,38],[10,44],[3,43],[0,39],[-6,36]],
[[-17,21],[-13,28],[-6,36],[10,37],[11,33],[20,31],[32,31],[35,28],[43,12],[51,12],[48,5],[40,-3],[40,-15],[35,-24],[32,-29],[20,-35],[18,-32],[12,-18],[13,-9],[9,-1],[9,4],[-4,5],[-9,5],[-16,12],[-17,15]],
[[114,-22],[122,-18],[130,-12],[137,-12],[142,-11],[146,-19],[153,-26],[150,-37],[141,-38],[135,-34],[130,-32],[115,-34],[115,-26]],
[[-5,50],[1,51],[-2,56],[-5,58],[-6,55]],[[130,31],[135,34],[140,36],[142,40],[141,45],[138,38],[132,34]]].map(r=>({geometry:{type:'Polygon',coordinates:[[...r,r[0]]]}}));
async function salesGlobe(el,G){
 el.innerHTML='';
 const canvas=document.createElement('canvas');
 canvas.style.cssText='width:100%;height:100%;display:block;cursor:grab;touch-action:none';
 el.appendChild(canvas);
 const tip=document.createElement('div');
 tip.className='gl-tip';
 el.appendChild(tip);

 const ctx=canvas.getContext('2d');
 const C=G.cities,active=C.filter(c=>c.sales>0),hub=active.find(c=>c.city==='Grande São Paulo')||active[0]||null;
 const routes=hub?active.filter(c=>c!==hub).map((e,i)=>({a:hub,b:e,i})):[];

 let yaw=0.82, pitch=0.22, zoom=1, drag=false, lx=0, ly=0, mx=-999, my=-999, raf=0, dpr=1, W=0, H=0;const reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const resize=()=>{
  dpr=Math.min(window.devicePixelRatio||1,2);
  W=el.clientWidth||320; H=el.clientHeight||290;
  canvas.width=Math.max(1,Math.floor(W*dpr)); canvas.height=Math.max(1,Math.floor(H*dpr));
 };
 const ro=new ResizeObserver(resize); ro.observe(el); resize();

 canvas.addEventListener('pointerdown',e=>{drag=true;lx=e.clientX;ly=e.clientY;canvas.style.cursor='grabbing';canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{
  const r=canvas.getBoundingClientRect(); mx=e.clientX-r.left; my=e.clientY-r.top;
  if(!drag)return;
  yaw+=(e.clientX-lx)*0.008; pitch=Math.max(-1.1,Math.min(1.1,pitch+(e.clientY-ly)*0.008));
  lx=e.clientX; ly=e.clientY;
 });
 const endDrag=()=>{drag=false;canvas.style.cursor='grab'};
 canvas.addEventListener('pointerup',endDrag); canvas.addEventListener('pointercancel',endDrag);
 canvas.addEventListener('pointerleave',()=>{mx=-999;my=-999;endDrag()});
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.75,Math.min(1.65,zoom-e.deltaY*0.0008))},{passive:false});

 const toVec=(lat,lng)=>{
  const p=lat*Math.PI/180, l=lng*Math.PI/180;
  return[Math.cos(p)*Math.sin(l),Math.sin(p),Math.cos(p)*Math.cos(l)];
 };
 const proj=(v,R,cx,cy)=>{
  const cyw=Math.cos(yaw),syw=Math.sin(yaw),cph=Math.cos(pitch),sph=Math.sin(pitch);
  const x1=v[0]*cyw-v[2]*syw, z1=v[0]*syw+v[2]*cyw;
  const y2=v[1]*cph-z1*sph, z2=v[1]*sph+z1*cph;
  return{x:cx+x1*R,y:cy-y2*R,z:z2};
 };

 const rings=LAND.map(f=>f.geometry.coordinates[0].map(([lng,lat])=>toVec(lat,lng)));

 function tick(now){
  if(!el.isConnected){ro.disconnect();cancelAnimationFrame(raf);return}
  const t=now*0.001;
  if(!drag&&!reduceMotion) yaw+=0.0032;

  ctx.save();
  ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,W,H);

  const cx=W*0.5, cy=H*0.5, R=Math.min(W,H)*0.39*zoom;

  // Halo atmosférico externo
  const halo=ctx.createRadialGradient(cx,cy,R*0.75,cx,cy,R*1.32);
  halo.addColorStop(0,'rgba(168,85,247,0.34)');
  halo.addColorStop(0.55,'rgba(124,58,237,0.12)');
  halo.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=halo; ctx.beginPath(); ctx.arc(cx,cy,R*1.35,0,Math.PI*2); ctx.fill();

  // Esfera base com iluminação 3D
  const sph=ctx.createRadialGradient(cx-R*0.32,cy-R*0.32,R*0.08,cx+R*0.15,cy+R*0.2,R*1.08);
  sph.addColorStop(0,'#3b187a'); sph.addColorStop(0.45,'#19083b'); sph.addColorStop(1,'#070214');
  ctx.fillStyle=sph; ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.fill();

  // Grade holográfica (latitude/longitude)
  ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.clip();
  ctx.strokeStyle='rgba(168,85,247,0.16)'; ctx.lineWidth=0.8;
  for(let lat=-60;lat<=60;lat+=30){
   ctx.beginPath(); let on=false;
   for(let lng=-180;lng<=180;lng+=10){
    const p=proj(toVec(lat,lng),R,cx,cy);
    if(p.z>0){if(!on){ctx.moveTo(p.x,p.y);on=true}else ctx.lineTo(p.x,p.y)}else on=false;
   }
   ctx.stroke();
  }
  for(let lng=-180;lng<180;lng+=30){
   ctx.beginPath(); let on=false;
   for(let lat=-85;lat<=85;lat+=8){
    const p=proj(toVec(lat,lng),R,cx,cy);
    if(p.z>0){if(!on){ctx.moveTo(p.x,p.y);on=true}else ctx.lineTo(p.x,p.y)}else on=false;
   }
   ctx.stroke();
  }

  // Continentes luminosos
  for(const poly of rings){
   const pts=poly.map(v=>proj(v,R,cx,cy));
   if(!pts.some(p=>p.z>-0.1))continue;
   ctx.beginPath();
   pts.forEach((p,idx)=>{if(idx===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});
   ctx.closePath();
   ctx.fillStyle='rgba(139,92,246,0.34)'; ctx.fill();
   ctx.strokeStyle='rgba(216,180,254,0.82)'; ctx.lineWidth=1.1; ctx.stroke();
  }

  // Arcos de conexão e pulsos viajantes
  for(const rt of routes){
   const va=toVec(rt.a.lat,rt.a.lng), vb=toVec(rt.b.lat,rt.b.lng);
   const steps=22, arcPts=[];
   for(let s=0;s<=steps;s++){
    const k=s/steps;
    const vx=va[0]*(1-k)+vb[0]*k, vy=va[1]*(1-k)+vb[1]*k, vz=va[2]*(1-k)+vb[2]*k;
    const len=Math.hypot(vx,vy,vz)||1, lift=1+Math.sin(k*Math.PI)*0.22;
    arcPts.push(proj([vx/len*lift,vy/len*lift,vz/len*lift],R,cx,cy));
   }
   ctx.beginPath(); let on=false;
   for(const p of arcPts){if(p.z>-0.1){if(!on){ctx.moveTo(p.x,p.y);on=true}else ctx.lineTo(p.x,p.y)}else on=false}
   ctx.strokeStyle='rgba(216,180,254,0.55)'; ctx.lineWidth=1.4; ctx.stroke();

   const pk=(t*0.45+rt.i*0.23)%1;
   const idx=Math.min(steps,Math.floor(pk*steps)), pt=arcPts[idx];
   if(pt&&pt.z>0){
    ctx.fillStyle='#ffffff'; ctx.shadowColor='#d8b4fe'; ctx.shadowBlur=10;
    ctx.beginPath(); ctx.arc(pt.x,pt.y,2.6,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur=0;
   }
  }
  ctx.restore();

  // Borda Fresnel luminosa do globo
  const rim=ctx.createRadialGradient(cx,cy,R*0.8,cx,cy,R);
  rim.addColorStop(0,'rgba(0,0,0,0)'); rim.addColorStop(0.85,'rgba(168,85,247,0.2)'); rim.addColorStop(1,'rgba(233,213,255,0.75)');
  ctx.fillStyle=rim; ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.fill();

  // Pontos de venda e anéis pulsantes + tooltip no hover
  let hit=null;
  for(const c of C){
   const p=proj(toVec(c.lat,c.lng),R,cx,cy);
   if(p.z<=0.05)continue;
   if(c.sales>0||c===hub){
    const pr=((t*0.9+(c.lat*0.1))%1);
    ctx.strokeStyle=`rgba(216,180,254,${(1-pr)*0.8})`; ctx.lineWidth=1.3;
    ctx.beginPath(); ctx.arc(p.x,p.y,3+pr*12,0,Math.PI*2); ctx.stroke();
   }
   ctx.fillStyle=c===hub?'#ffffff':'#e9d5ff';
   ctx.shadowColor='#a855f7'; ctx.shadowBlur=10;
   ctx.beginPath(); ctx.arc(p.x,p.y,c===hub?4:3,0,Math.PI*2); ctx.fill();
   ctx.shadowBlur=0;
   if(Math.hypot(mx-p.x,my-p.y)<14) hit={c,p};
  }

  if(hit){
   tip.style.opacity='1';
   tip.style.left=hit.p.x+'px'; tip.style.top=(hit.p.y-12)+'px';
   tip.innerHTML=`<strong>${esc(hit.c.city)}, ${esc(hit.c.country)}</strong><span>${G.auth?'Marco geográfico':`${hit.c.sales.toLocaleString('pt-BR')} vendas`}</span>`;
  }else{tip.style.opacity='0'}

  ctx.restore();
  raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
}
// ---- ADMIN (exclusivo do dono; taxa de 3,5% por venda aprovada)
const FEE=.035;let ap='ov';
const AN=[['ov','Visão geral','home'],['apr','Aprovações','shield'],['sel','Sellers','users'],['lj','Lojas','store'],['dom','Domínios','bolt'],['sim','Simulação','chart'],['tx','Transações','swap'],['ann','Comunicados','bell'],['secret','Temas secretos','lk'],['appearance','Temas e Pixels','target'],['sup','Suporte','head'],['ger','Gerentes','users']];let adS=null,appearanceStoreId=null;
const apb=s=>s.approval==='pending'?'<span class="warn">Pendente</span>':s.approval==='rejected'?'<span class="dn">Recusada</span>':'<span class="up">Aprovada</span>';
const dst=d=>d.status==='verified'?'<span class="up">● Ativo</span>':'<span class="warn">● Pendente</span>';
async function admin(){
 const request=++adminRequest;if(viewAs){viewAs=null;sessionStorage.removeItem('va')}vaBanner();const A=$('#app'),existingAdmin=A.querySelector('.sh-admin');if(existingAdmin)existingAdmin.querySelector('.admin-main')?.setAttribute('aria-busy','true');else screenLoading(A,'Abrindo o Saturn Command');
 const me=await API('GET','/me').catch(()=>null);if(request!==adminRequest)return;if(!(me&&me.role==='admin')){A.innerHTML=BG+`<div class="au">${logo()}<div class="glass"><h2>Acesso restrito</h2><p class="sub">Esta área é exclusiva da administração da Saturn Store.</p><a class="btn w" href="#home">Voltar</a></div></div>`;return}
 let ss,st,od,dms;const cached=adminDataCache&&Date.now()-adminDataCache.at<12000?adminDataCache:null;if(cached){({ss,st,od,dms}=cached)}else{[ss,st,od,dms]=await Promise.all([D.list('sellers'),D.list('stores'),D.list('orders'),D.list('domains')]);if(request!==adminRequest)return;adminDataCache={at:Date.now(),ss,st,od,dms}}const pend=ss.filter(x=>x.approval==='pending');
 const po=od.filter(o=>o.status==='pago').sort((a,b)=>b.ts-a.ts),sum=l=>l.reduce((a,o)=>a+o.total,0),vol=sum(po),fee=po.reduce((a,o)=>a+(o.taxa||0),0);
 const stn=id=>(st.find(s=>s.id===id)||{}).name||id,own=id=>(st.find(s=>s.id===id)||{}).owner,sname=id=>(ss.find(s=>s.id===id)||{}).name||'—';
 const DK=[...Array(7)].map((_,j)=>{const d=new Date();d.setDate(d.getDate()-6+j);return d}),days=DK.map(d=>({l:d.getDate()+'/'+(d.getMonth()+1),v:po.filter(o=>new Date(o.ts).toDateString()===d.toDateString()).reduce((a,o)=>a+(o.taxa||0),0)})),mx=Math.max(.01,...days.map(d=>d.v));
 const card=(i,l,v)=>`<div class="pc stc"><div class="ib">${ic(i,28)}</div><div class="si"><small>${l}</small><b>${v}</b></div></div>`;
 const tb=(h,rows)=>`<div class="scroll"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.join('')||`<tr><td colspan="${h.length}" class="empty">Sem dados</td></tr>`}</table></div>`;
 let b='';let DM=null;if(ap==='sim'){try{DM=await API('GET','/admin/demo')}catch(e){DM={orders:0,total:0}}if(request!==adminRequest)return}let DT=null;if(adS){try{DT=await API('GET','/admin/sellers/'+encodeURIComponent(adS))}catch(e){adS=null}if(request!==adminRequest)return}let announcementRows=[];if(ap==='ann'&&!DT){try{announcementRows=await API('GET','/admin/announcements')}catch(e){}if(request!==adminRequest)return}let secretThemeRows=[];if((ap==='secret'||ap==='appearance')&&!DT){try{secretThemeRows=await API('GET','/admin/secret-themes')}catch(e){secretThemeRows=[]}if(request!==adminRequest)return}
 if(ap==='ov')b=`<h1>Visão geral</h1><p class="sub">A taxa padrão é 3,5% por venda aprovada e pode ser ajustada por seller (ficha do seller).</p><div class="g4">${card('dollar','Volume aprovado',R(vol))}${card('tag','Receita Saturn',R(fee))}${card('cart','Vendas aprovadas',po.length)}${card('users','Sellers',ss.length)}${card('store','Lojas',st.length)}</div>`+pc('Receita Saturn nos últimos 7 dias',`<div class="bars">${days.map(d=>`<div><i style="height:${d.v/mx*90}px"></i>${d.l}</div>`).join('')}</div>`)+pc('Últimas vendas aprovadas',tb(['Data','Loja','Total','Taxa Saturn'],po.slice(0,6).map(o=>`<tr><td>${ago0(o.ts)}</td><td>${esc(stn(o.store))}</td><td>${R(o.total)}</td><td class="ok">${R(o.total*fee())}</td></tr>`)));
 if(ap==='sel')b=`<h1>Sellers</h1>`+pc('Todos os sellers',tb(['Nome','Taxa %','E-mail','Celular','Lojas','Vendas','Volume','Taxa Saturn','Taxa em aberto','Aprovação','Status',''],ss.map(s=>{const ids=st.filter(x=>x.owner===s.id).map(x=>x.id),m=po.filter(o=>ids.includes(o.store));return`<tr><td><a class="lk" onclick="adS='${esc(s.id)}';admin()">${esc(s.name)}</a>${s.sim?' <span class="mu">divulgador</span>':''} <a class="lk" onclick="viewSeller('${esc(s.id)}')">· ver painel</a></td><td style="white-space:nowrap"><input class="in" id="fe-${esc(s.id)}" type="number" step="0.1" min="0" max="30" value="${s.feePct}" style="width:76px;display:inline-block"> <a class="lk" onclick="admFeeRow('${esc(s.id)}')">salvar</a></td><td>${esc(s.email)}</td><td>${esc(s.phone||'')}</td><td>${ids.length}</td><td>${m.length}</td><td>${R(sum(m))}</td><td class="ok">${R(m.reduce((a,o)=>a+(o.taxa||0),0))}</td><td>${R(s.due||0)}</td><td>${apb(s)}</td><td>${s.status==='blocked'?'<span class="dn">Bloqueado</span>':'<span class="up">Ativo</span>'}</td><td>${s.status==='blocked'?`<a class="lk" onclick="admUnblock(\'${esc(s.id)}\')">Dar novo prazo</a>`:`<a class="lk" onclick="admBlock(\'${esc(s.id)}\')">Bloquear</a>`}</td></tr>`})));
 if(ap==='lj')b=`<h1>Lojas</h1>`+pc('Todas as lojas',tb(['Loja','Seller','Vendas','Volume','Taxa Saturn',''],st.map(s=>{const m=po.filter(o=>o.store===s.id);return`<tr><td>${esc(s.name)}</td><td>${esc(sname(s.owner))}</td><td>${m.length}</td><td>${R(sum(m))}</td><td class="ok">${R(m.reduce((a,o)=>a+(o.taxa||0),0))}</td><td><a class="lk" href="#loja-${esc(s.id)}">Abrir</a></td></tr>`})));
 if(ap==='tx')b=`<h1>Transações</h1>`+pc('Vendas aprovadas',tb(['Data','Loja','Seller','Cliente','Total','Taxa Saturn','Líquido seller'],po.map(o=>`<tr><td>${new Date(o.ts).toLocaleString('pt-BR')}</td><td>${esc(stn(o.store))}</td><td>${esc(sname(own(o.store)))}</td><td>${esc(o.email)}</td><td>${R(o.total)}</td><td class="ok">${R(o.taxa)}</td><td>${R(o.total-o.taxa)}</td></tr>`)));
 if(ap==='apr'){const L=ss.filter(x=>x.approval!=='approved').sort((a,b)=>(a.approval==='pending'?0:1)-(b.approval==='pending'?0:1)||b.at-a.at);
  b=`<h1>Aprovações</h1><p class="sub">Contas novas só criam loja e conectam domínio depois de aprovadas.</p>`+pc(`Contas aguardando (${pend.length})`,tb(['Nome','E-mail','Celular','Cadastro','Situação','Ações'],L.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${esc(x.phone||'')}</td><td>${new Date(x.at).toLocaleString('pt-BR')}</td><td>${apb(x)}${x.approvalNote?`<br><small>${esc(x.approvalNote)}</small>`:''}</td><td><a class="lk" onclick="admApprove('${esc(x.id)}','seller')">Aprovar como seller</a> &nbsp; <a class="lk" onclick="admApprove('${esc(x.id)}','divulgador')">Aprovar como divulgador</a> &nbsp; ${x.approval==='rejected'?'':`<a class="lk" onclick="admReject('${esc(x.id)}')">Recusar</a> &nbsp; `}<a class="lk" onclick="adS='${esc(x.id)}';admin()">Ver ficha</a></td></tr>`)))}
 if(ap==='dom')b=`<h1>Domínios</h1><p class="sub">Domínios próprios conectados pelos sellers. O domínio só responde depois de verificado (TXT) ou liberado por você.</p>`+pc('Todos os domínios',tb(['Domínio','Loja','Seller','Status','Ações'],dms.map(d=>`<tr><td>${esc(d.hostname)}${d.status==='verified'?'':`<br><small>${esc(d.lastError||'Aguardando o seller criar o TXT/CNAME')}</small>`}</td><td>${esc(d.storeName)}</td><td>${esc(d.owner)}<br><small>${esc(d.ownerEmail)}</small></td><td>${dst(d)}</td><td>${d.status==='verified'?'':`<a class="lk" onclick="admDomVerify('${esc(d.id)}')">Verificar DNS</a> &nbsp; <a class="lk" onclick="admDomOk('${esc(d.id)}')">Liberar manualmente</a> &nbsp; `}<a class="lk" href="#loja-${esc(d.store)}" target="_blank">Ver loja</a> &nbsp; <a class="lk" onclick="admDomDel('${esc(d.id)}')">Remover</a></td></tr>`)))
  if(ap==='ann'&&!DT)b=`<section class="announce-admin"><div class="announce-admin-heading"><span class="adm-brand-icon">${ic('bell',23)}</span><div><h1>Comunicados</h1><p>Envie avisos para todos os sellers ou escolha uma conta. Pop-ups aparecem no painel e ficam guardados no sino.</p></div></div><div class="announce-admin-grid"><article class="pc announce-compose"><span class="dash-section-kicker">NOVA MENSAGEM</span><h2>Publicar aviso</h2><label for="announceTitle">Título</label><input class="in" id="announceTitle" maxlength="100" placeholder="Ex.: Manutenção programada"><label for="announceBody">Mensagem</label><textarea class="in" id="announceBody" maxlength="1600" rows="6" placeholder="Escreva o comunicado para os sellers..."></textarea><label for="announceAudience">Enviar para</label><select class="in" id="announceAudience" onchange="announceAudienceChanged()"><option value="all">Todos os sellers</option><option value="seller">Um seller específico</option></select><div id="announceTargetRow" hidden><label for="announceSeller">Seller</label><select class="in" id="announceSeller">${ss.map(x=>`<option value="${esc(x.id)}">${esc(x.name)} · ${esc(x.email)}</option>`).join('')}</select></div><label class="announce-popup-toggle"><input type="checkbox" id="announcePopup" checked><span>Exibir como pop-up central na próxima visita</span></label><button class="btn w" onclick="sendAnnouncement()">Publicar comunicado ${ic('arr',16)}</button></article><article class="pc announce-history"><div class="announce-history-head"><div><span class="dash-section-kicker">HISTÓRICO</span><h2>Últimos comunicados</h2></div><span class="pill2">${announcementRows.length}</span></div>${announcementRows.map(x=>`<div class="announce-history-item"><div class="announce-history-top"><b>${esc(x.title)}</b><button class="btn g s" onclick="deleteAnnouncement('${esc(x.id)}')">Excluir</button></div><p>${esc(x.body)}</p><small>${x.audience==='all'?'Todos os sellers':'Para '+esc(x.sellerName)} · ${new Date(x.createdAt).toLocaleString('pt-BR')} · ${x.popup?'Pop-up':'Caixa de entrada'}</small></div>`).join('')||'<div class="notice-empty">Ainda não há comunicados publicados.</div>'}</article></div></section>`;
 if(DT){const x=DT.seller;b=`<button class="btn g s" onclick="adS=null;admin()">Voltar</button><h1>${esc(x.name)}</h1><p class="sub">${esc(x.email)} · ${esc(x.phone||'sem celular')} · cadastro em ${new Date(x.at).toLocaleString('pt-BR')}</p><div class="g4">${card('shield','Aprovação',apb(x))}${card('lock','Status',x.status==='blocked'?'Bloqueado':'Ativo')}${card('dollar','Taxa em aberto',R(x.due||0))}${card('store','Lojas',DT.stores.length)}</div><div class="pc"><h3>Taxa e conta de demonstração</h3><label>Taxa Saturn deste seller (%) — padrão 3,5</label><div style="display:flex;gap:10px;flex-wrap:wrap"><input class="in" id="fx-p" type="number" step="0.1" min="0" max="30" value="${x.feePct}" style="max-width:140px"><button class="btn" onclick="admFee('${esc(x.id)}')">Salvar taxa</button><button class="btn g" onclick="admFee('${esc(x.id)}',true)">Voltar ao padrão</button></div><p class="sub"><small>Vale para as próximas vendas aprovadas. ${x.feeCustom?'Taxa personalizada.':'Usando a taxa padrão.'} Com 0% nenhuma cobrança é gerada.</small></p><label style="margin-top:14px">Tipo da conta: <b>${x.sim?'Divulgador':'Seller'}</b></label><p class="sub">Divulgador: conta de demonstração. As vendas simuladas entram no faturamento, nas transações e no ao vivo, sem taxa e sem saque, e o celular recebe “Venda aprovada” a cada webhook fake. O painel mostra o selo “Conta de divulgador”. Seller: conta normal, só vê vendas reais.</p><button class="btn ${x.sim?'g':''}" onclick="admSim('${esc(x.id)}',${!x.sim})">${x.sim?'Mudar para seller':'Mudar para divulgador'}</button></div><div class="pc"><h3>Ações</h3><button class="btn" onclick="viewSeller('${esc(x.id)}')">Ver painel do seller</button> ${x.approval==='approved'?'':`<button class="btn" onclick="admApprove('${esc(x.id)}')">Aprovar conta</button> `}${x.approval==='rejected'?'':`<button class="btn g" onclick="admReject('${esc(x.id)}')">${x.approval==='approved'?'Revogar aprovação':'Recusar'}</button>`}${x.approvalNote?`<p><small>Motivo: ${esc(x.approvalNote)}</small></p>`:''}</div>`
  +(DT.stores.map(st=>pc(`${esc(st.name)} <a class="btn s" href="#loja-${esc(st.id)}" target="_blank">Ver loja ${ic('arr',14)}</a>`,`<small>Tema: ${esc(st.theme)} · ${st.products} produto(s) · endereço: #loja-${esc(st.id)}</small>${st.domains.map(d=>`<div style="margin:10px 0"><b>${esc(d.hostname)}</b> ${dst(d)} ${d.status==='verified'?'':`<a class="lk" onclick="admDomVerify('${esc(d.id)}')">Verificar DNS</a> &nbsp; <a class="lk" onclick="admDomOk('${esc(d.id)}')">Liberar manualmente</a> &nbsp; `}<a class="lk" onclick="admDomDel('${esc(d.id)}')">Remover</a></div>`).join('')||'<p><small>Nenhum domínio próprio.</small></p>'}<input class="in" id="ad-${esc(st.id)}" placeholder="loja.dominio.com.br"><button class="btn s" onclick="admDomAdd('${esc(st.id)}')">Adicionar domínio a esta loja</button>`)).join('')||pc('Lojas','<div class="empty">Esse seller ainda não criou loja.</div>'))}

 if(ap==='secret'&&!DT)b=`<section class="secret-theme-admin"><div class="announce-admin-heading"><span class="adm-brand-icon">${ic('lk',23)}</span><div><h1>Temas secretos</h1><p>Libere o tema Marketplace para e-mails específicos. Só quem estiver nesta lista verá a opção nas configurações da loja.</p></div></div><div class="secret-theme-grid"><article class="pc secret-theme-compose"><span class="dash-section-kicker">ACESSO PRIVADO</span><h2>Liberar Marketplace</h2><p>Digite o e-mail da conta. Você pode liberar antes mesmo do seller criar o cadastro.</p><label for="secretThemeEmail">E-mail do seller</label><div class="secret-theme-entry"><input class="in" id="secretThemeEmail" type="email" maxlength="160" placeholder="seller@exemplo.com" onkeydown="if(event.key==='Enter')grantSecretTheme()"><button class="btn w" onclick="grantSecretTheme()">Liberar tema ${ic('arr',16)}</button></div><small class="secret-theme-note">A liberação fica vinculada ao e-mail e vale para todas as lojas dessa conta.</small></article><article class="pc secret-theme-list"><div class="secret-theme-list-head"><div><span class="dash-section-kicker">LISTA DE ACESSO</span><h2>E-mails liberados</h2></div><span class="pill2">${secretThemeRows.length}</span></div>${secretThemeRows.map(x=>`<div class="secret-theme-row"><div><b>${esc(x.email)}</b><small>${esc(x.sellerName||'Cadastro ainda não criado')} · liberado em ${new Date(x.grantedAt).toLocaleDateString('pt-BR')}</small></div><button class="btn g s" data-email="${esc(x.email)}" onclick="revokeSecretTheme(this.dataset.email)">Revogar</button></div>`).join('')||'<div class="notice-empty">Ainda não há e-mails liberados.</div>'}</article></div></section>`;
 if(ap==='appearance'&&!DT){const ast=st.find(x=>x.id===appearanceStoreId)||st[0];appearanceStoreId=ast&&ast.id||null;if(!ast)b=`<section class="appearance-admin"><div class="announce-admin-heading"><span class="adm-brand-icon">${ic('target',23)}</span><div><h1>Temas e Pixels</h1><p>Escolha uma loja para configurar o tema e os pixels de anúncios.</p></div></div><div class="pc">Nenhuma loja cadastrada ainda.</div></section>`;else{const owner=ss.find(x=>x.id===ast.owner)||{},pixels=ast.pixels||{},marketAllowed=secretThemeRows.some(x=>x.email===String(owner.email||'').toLowerCase());b=`<section class="appearance-admin"><div class="announce-admin-heading"><span class="adm-brand-icon">${ic('target',23)}</span><div><h1>Temas e Pixels</h1><p>Configure o visual e o rastreamento de anúncios para cada loja, sem entrar no painel do seller.</p></div></div><div class="pc appearance-store-picker"><label for="adminAppearanceStore">Loja</label><select class="in" id="adminAppearanceStore" onchange="adminAppearanceStoreChanged(this.value)">${st.map(x=>{const o=ss.find(y=>y.id===x.owner)||{};return`<option value="${esc(x.id)}" ${x.id===ast.id?'selected':''}>${esc(x.name)} · ${esc(o.email||'seller')}</option>`}).join('')}</select><small>Seller: ${esc(owner.name||'—')} · ${esc(owner.email||'')}</small></div><div class="appearance-admin-grid"><article class="pc"><span class="dash-section-kicker">IDENTIDADE DA LOJA</span><h2>Tema</h2><label for="adminAppearanceTheme">Tema ativo</label><select class="in" id="adminAppearanceTheme"><option value="dark" ${ast.theme==='dark'?'selected':''}>Saturn roxo</option><option value="light" ${ast.theme==='light'?'selected':''}>Claro</option><option value="premium" ${ast.theme==='premium'?'selected':''}>Premium</option>${marketAllowed||ast.theme==='market'?`<option value="market" ${ast.theme==='market'?'selected':''} ${marketAllowed?'':'disabled'}>Marketplace · secreto ${marketAllowed?'':'(e-mail ainda não liberado)'}</option>`:''}</select>${marketAllowed?'':`<p class="appearance-hint">Para habilitar Marketplace, libere <b>${esc(owner.email||'o e-mail do seller')}</b> em <a class="lk" onclick="ap='secret';adS=null;admin()">Temas secretos</a>.</p>`}<p class="appearance-hint">A mudança é salva diretamente na loja selecionada.</p></article><article class="pc"><span class="dash-section-kicker">RASTREAMENTO</span><h2>Pixels de anúncios</h2><p class="appearance-hint">Meta e TikTok recebem visitas, visualizações de produto, carrinho e compra confirmada. Google Ads precisa da etiqueta da conversão de compra.</p><label for="adminMetaPixel">Meta Pixel ID</label><input class="in" id="adminMetaPixel" inputmode="numeric" maxlength="32" value="${esc(pixels.meta||'')}" placeholder="Ex.: 123456789012345"><label for="adminTikTokPixel">TikTok Pixel ID</label><input class="in" id="adminTikTokPixel" maxlength="64" value="${esc(pixels.tiktok||'')}" placeholder="ID do Events Manager"><label for="adminGoogleAds">Google Ads · ID AW</label><input class="in" id="adminGoogleAds" maxlength="24" value="${esc(pixels.googleAds||'')}" placeholder="AW-123456789"><label for="adminGoogleAdsLabel">Etiqueta da conversão de compra</label><input class="in" id="adminGoogleAdsLabel" maxlength="100" value="${esc(pixels.googleAdsLabel||'')}" placeholder="Código da ação de conversão"><button class="btn w" onclick="saveAdminAppearance()">Salvar tema e pixels ${ic('arr',16)}</button></article></div></section>`}}
 if(ap==='sup'&&!DT){b='<h1>Suporte</h1><div id="sp"></div>';supT=null;setTimeout(supStaff,30)}
 if(ap==='ger'&&!DT){b='<h1>Gerentes</h1><p class="sub">Gerentes entram com e-mail e senha na tela de login e só enxergam o suporte.</p><div id="gm"></div>';setTimeout(gerLoad,30)}
 if(ap==='sim'&&!DT)b=`<h1>Simulação</h1><p class="sub">Vendas de demonstração para gravar vídeos e apresentar a plataforma. Ficam marcadas como simuladas: <b>não geram taxa</b>, só aparecem para sellers com a conta de demonstração ligada (ficha do seller) e não entram nos números reais.</p>
 <div class="pc"><h3>Gerar vendas simuladas</h3><label>Divulgador (conta de demonstração)</label><select class="in" id="sm-sl"><option value="all">Todos</option>${ss.filter(x=>x.sim).map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select><label>Loja</label><select class="in" id="sm-st"><option value="all">Todas as lojas</option>${st.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px"><div><label>Quantidade</label><input class="in" id="sm-n" type="number" min="1" max="500" value="30"></div><div><label>Valor mínimo (R$)</label><input class="in" id="sm-min" type="number" value="89.9"></div><div><label>Valor máximo (R$)</label><input class="in" id="sm-max" type="number" value="349.9"></div><div><label>Status dos pedidos</label><select class="in" id="sm-status"><option value="approved">Aprovadas / pagas</option><option value="pending">Pendentes</option><option value="mixed">Variadas (50% / 50%)</option></select></div></div>
  <button class="btn" onclick="simGen()">Gerar pedidos simulados ${ic('arr',16)}</button> <button class="btn g" onclick="simPending()">Criar 1 pedido pendente</button></div>
  <div class="pc"><h3>Webhook fake ao vivo</h3><p class="sub">A aprovação confirma o pedido pendente mais antigo do alvo. Se não houver nenhum, cria uma venda aprovada nova. Tudo continua marcado como demonstração.</p>
  <button class="btn" onclick="simHook()">Enviar aprovação simulada agora</button> &nbsp; <input class="in" id="sm-sec" type="number" min="1" value="4" style="width:90px;display:inline-block"> segundos <button class="btn g" id="sm-loop" onclick="simLoop()">Iniciar simulação contínua</button><pre id="sm-out" class="pre" style="margin-top:14px;white-space:pre-wrap;color:#cbb6ff;font-size:13px">(o evento enviado aparece aqui)</pre></div>
 <div class="pc"><h3>Telas de faturamento</h3><button class="btn" onclick="openLive('demo')">Abrir tela · demonstração</button> <button class="btn g" onclick="openLive('real')">Abrir tela · dados reais da plataforma</button>
  <p class="sub" style="margin-top:14px">${DM.orders} pedido(s) simulado(s) guardado(s) · ${DM.approved||0} aprovado(s) · ${DM.pending||0} pendente(s) · ${R(DM.total)} em pagamentos aprovados <a class="lk" onclick="simClear()">Apagar todas as simulações</a></p>
 <p class="sub"><small>A tela de demonstração exibe a marca "dados simulados". Divulgar valores simulados como resultado real de clientes é propaganda enganosa (CDC, art. 37).</small></p></div>`

  const currentAdmin=$('.sh-admin'),currentMain=currentAdmin?.querySelector('.admin-main');
  if(currentAdmin&&currentMain){currentMain.innerHTML=`<div class="adm-topbar"><div class="adm-brand"><span class="adm-brand-icon">${ic('planet',21)}</span><div><b>Saturn Command</b><small>Central de operações</small></div></div><div class="adm-actions">${themeToggleMarkup()}<span class="adm-status"><i></i> Sistema operacional</span><button class="btn g s" onclick="logout()">Sair da conta ${ic('arr',15)}</button></div></div>${b}`;currentMain.removeAttribute('aria-busy');currentAdmin.querySelectorAll('.sb nav > a').forEach((a,i)=>a.classList.toggle('on',!!AN[i]&&AN[i][0]===ap))}
  else A.innerHTML=BG+`<div class="sh sh-admin"><aside class="sb"><div class="sl">${PLN(86)}<div class="bt s">SATURN</div><div class="stt s">STORE</div><span class="pill" style="margin-top:12px">${ic('shield',14)} Admin</span></div><nav>${AN.map(n=>`<a class="${ap===n[0]?'on':''}" onclick="ap='${n[0]}';adS=null;admin()">${ic(n[2],22)} ${n[1]}${n[0]==='apr'&&pend.length?`<b class="bdg">${pend.length}</b>`:''}</a>`).join('')}</nav><a class="btn g admin-view-seller" onclick="ap='sel';adS=null;admin()">${ic('users',18)} Ver painel de um seller</a><div class="admin-identity"><span>${ic('shield',17)}</span><div><b>Saturn Admin</b><small>Controle da plataforma</small></div></div></aside><main class="mn admin-main"><div class="adm-topbar"><div class="adm-brand"><span class="adm-brand-icon">${ic('planet',21)}</span><div><b>Saturn Command</b><small>Central de operações</small></div></div><div class="adm-actions">${themeToggleMarkup()}<span class="adm-status"><i></i> Sistema operacional</span><button class="btn g s" onclick="logout()">Sair da conta ${ic('arr',15)}</button></div></div>${b}</main></div>`;
}


const smV=id=>($('#'+id)||{}).value;
function announceAudienceChanged(){const row=$('#announceTargetRow'),isSeller=smV('announceAudience')==='seller';if(row)row.hidden=!isSeller}
async function sendAnnouncement(){const title=smV('announceTitle'),body=smV('announceBody'),audience=smV('announceAudience');if(!title||!body)return alert('Preencha o título e a mensagem.');try{await API('POST','/admin/announcements',{title,body,audience,sellerId:audience==='seller'?smV('announceSeller'):undefined,popup:!!($('#announcePopup')||{}).checked});alert('Comunicado publicado. Ele aparecerá no painel dos sellers selecionados.');admin()}catch(e){alert(e.message)}}
async function deleteAnnouncement(id){if(!confirm('Excluir este comunicado para todos os destinatários?'))return;try{await API('DELETE','/admin/announcements/'+encodeURIComponent(id));admin()}catch(e){alert(e.message)}}
async function grantSecretTheme(){const email=smV('secretThemeEmail').trim();if(!email)return alert('Informe o e-mail que receberá o tema secreto.');try{await API('POST','/admin/secret-themes',{email});admin()}catch(e){alert(e.message)}}
async function revokeSecretTheme(email){if(!confirm(`Revogar o tema Marketplace de ${email}?`))return;try{await API('DELETE','/admin/secret-themes/'+encodeURIComponent(email));admin()}catch(e){alert(e.message)}}
function adminAppearanceStoreChanged(id){appearanceStoreId=id;admin()}
async function saveAdminAppearance(){const id=($('#adminAppearanceStore')||{}).value;if(!id)return alert('Selecione uma loja.');const theme=($('#adminAppearanceTheme')||{}).value,pixels={meta:($('#adminMetaPixel')||{}).value.trim(),tiktok:($('#adminTikTokPixel')||{}).value.trim(),googleAds:($('#adminGoogleAds')||{}).value.trim(),googleAdsLabel:($('#adminGoogleAdsLabel')||{}).value.trim()};try{await API('PUT','/admin/stores/'+encodeURIComponent(id)+'/appearance',{theme,pixels});alert('Tema e pixels salvos nesta loja.');admin()}catch(e){alert(e.message)}}
const openLive=m=>window.open(location.pathname+'#faturamento-'+m,'_blank');
async function simGen(statusOverride,countOverride){try{const r=await API('POST','/admin/demo/sales',{store:smV('sm-st'),seller:smV('sm-sl')==='all'?undefined:smV('sm-sl'),count:countOverride||+smV('sm-n'),min:+smV('sm-min'),max:+smV('sm-max'),status:statusOverride||smV('sm-status')});alert(`${r.created} pedido(s) simulados: ${r.approved} aprovado(s), ${r.pending} pendente(s).`);admin()}catch(e){alert(e.message)}}
function simPending(){simGen('pending',1)}
async function simHook(q){try{const r=await API('POST','/admin/demo/webhook',{store:smV('sm-st'),seller:smV('sm-sl')==='all'?undefined:smV('sm-sl')});const o=$('#sm-out');if(o)o.textContent=JSON.stringify(r,null,2)}catch(e){if(q!==true)alert(e.message)}}
function simLoop(){const b=$('#sm-loop');if(window._smI){clearInterval(window._smI);window._smI=null;b.textContent='Iniciar simulação contínua';return}const s=Math.max(1,+smV('sm-sec')||4),t=()=>{if(!$('#sm-out')){clearInterval(window._smI);window._smI=null;return}simHook(true)};t();window._smI=setInterval(t,s*1000);b.textContent='Parar simulação contínua'}
async function simClear(){if(!confirm('Apagar TODAS as vendas simuladas?'))return;try{await API('DELETE','/admin/demo',{});admin()}catch(e){alert(e.message)}}
const admDo=async(m,u,b,ok)=>{try{const r=await API(m,u,b);if(ok)alert(ok);admin();return r}catch(e){alert(e.message)}};
async function admApprove(id,kind){if(confirm(kind==='divulgador'?'Aprovar como DIVULGADOR? É uma conta de demonstração: vê vendas simuladas, sem taxa e sem saque.':'Aprovar como SELLER? O seller poderá criar loja e conectar domínio próprio.'))admDo('POST','/admin/sellers/'+encodeURIComponent(id)+'/approve',{kind})}
async function admReject(id){const n=prompt('Motivo (o seller vai ver essa mensagem):');if(n===null)return;admDo('POST','/admin/sellers/'+encodeURIComponent(id)+'/reject',{note:n})}
async function admDomVerify(id){const d=await admDo('POST','/admin/domains/'+encodeURIComponent(id)+'/verify',{});if(d&&d.status!=='verified')alert(d.lastError||'Ainda não verificado.')}
async function admDomOk(id){if(confirm('Liberar este domínio sem checar o DNS? Faça isso só se você confia no seller.'))admDo('POST','/admin/domains/'+encodeURIComponent(id)+'/approve',{})}
async function admDomDel(id){if(confirm('Remover este domínio?'))admDo('DELETE','/admin/domains/'+encodeURIComponent(id))}
async function admDomAdd(sid){const h=($('#ad-'+sid)||{}).value;if(!h)return alert('Informe o domínio.');admDo('POST','/admin/stores/'+encodeURIComponent(sid)+'/domains',{hostname:h})}
const ago0=t=>new Date(t).toLocaleDateString('pt-BR');
// ---- VITRINE (temas padrão Saturn: escuro e claro)
const sc=i=>{if(i==='top')return window.scrollTo({top:0,behavior:'smooth'});const e=document.getElementById(i);e&&e.scrollIntoView({behavior:'smooth'})};
function grid(sid){const q=(($('#q')||{}).value||'').toLowerCase(),l=(window._pr||[]).filter(p=>(!cat||p.cat===cat)&&p.name.toLowerCase().includes(q));
  $('#pg').innerHTML=l.map(p=>{const off=p.old>p.price?Math.round((1-p.price/p.old)*100):0;return`<div class="s-p" data-pixel-product="${esc(p.id)}"><div class="s-pi"><img src="${esc(p.img)}" alt="" loading="lazy"></div><b>${esc(p.name)}</b><div class="s-pr">${R(p.price)}${off?` <span class="s-of">-${off}%</span>`:''}</div>${off?`<small style="text-decoration:line-through">${R(p.old)}</small>`:''}<small>${R(p.price*(1-(CFG().pix==null?5:CFG().pix)/100))} no Pix</small><button class="btn s" onclick="add('${esc(sid)}','${esc(p.id)}')">Comprar ${ic('arr',14)}</button></div>`}).join('')||'<div class="empty">Nenhum produto encontrado.</div>';observePixelProducts()}
async function shop(id,request=routeRequest){
 const A=$('#app'),s=await D.get('stores',id);if(request!==routeRequest)return;
 if(!s){A.className='gx';A.innerHTML=hdr()+'<div class="empty">Loja não encontrada.</div>';return}if(s.unavailable){A.className='gx';A.innerHTML=hdr()+'<div class="empty">Esta loja está temporariamente indisponível.</div>';return}document.title=s.name;
  const pr=await D.list('products',['store',id]);if(request!==routeRequest)return;window._pr=pr;setupStorePixels(s);trackStorePage('store:'+id+':'+request);runStorePixelTest(s,pr);
 if(s.theme==='premium')return shopPremium(s,pr);
 if(s.theme==='market')return shopMarket(s,pr);
 const th=s.theme==='light'?'light':'dark',msgs=s.msgs&&s.msgs.length?s.msgs:[s.banner||'Bem-vindo!'],cats=[...new Set(pr.map(p=>p.cat).filter(Boolean))],n=cart.filter(c=>c.store===id).reduce((a,c)=>a+c.qty,0),img=v=>/^data:image\//.test(v||'');
 A.className='tm '+th;
 A.innerHTML=`<div class="s-ann">${ic('rocket',15)}<span id="annt">${esc(msgs[0])}</span></div><div class="s-w"><header class="s-h">${img(s.logo)?`<img src="${esc(s.logo)}" class="s-lg" alt="">`:''}<b class="s-nm">${esc(s.name)}</b><nav><a onclick="sc('top')">Início</a><a onclick="sc('prods')">Produtos</a><a onclick="sc('sobre')">Sobre</a><a onclick="sc('contato')">Contato</a></nav><div class="s-se">${ic('search',16)}<input id="q" placeholder="Buscar produtos..." oninput="grid('${esc(id)}')"></div><a class="s-ct" href="#checkout-${esc(id)}">${ic('cart',22)}<i>${n}</i></a></header>
 <section class="s-hero" style="${img(s.bn)?`background-image:linear-gradient(90deg,#07030fe6 0,#07030f80 55%,transparent),url('${s.bn}')`:''}"><div><h1>Bem-vindo à<br><span class="gt">${esc(s.name)}</span></h1><p>${esc(s.desc||'Sua loja online com a melhor experiência de compra.')}</p><button class="btn" onclick="sc('prods')">Explorar agora ${ic('arr',16)}</button></div>${img(s.bn)?'':`<div class="s-pl">${PLN(220)}</div>`}</section>
 <section class="s-ft">${[['shield','Compra segura','Seus dados protegidos'],['truck','Entrega rápida','Para todo o Brasil'],['head','Suporte','Estamos aqui para ajudar'],['card','Pagamento flexível','Pix com desconto']].map(([i,a,b])=>`<div>${ic(i,26)}<span><b>${a}</b><small>${b}</small></span></div>`).join('')}</section>
 <h2 id="prods" class="s-t">${ic('store',20)} Produtos em destaque</h2>${cats.length?`<div class="s-cats"><a class="${cat?'':'on'}" onclick="cat='';shop('${esc(id)}')">Todos</a>${cats.map(c=>`<a class="${cat===c?'on':''}" onclick="cat='${esc(c)}';shop('${esc(id)}')">${esc(c)}</a>`).join('')}</div>`:''}<div class="s-pg" id="pg"></div>
 <section class="s-of2" id="sobre">${ic('tag',38)}<div><b>Ofertas da <span class="gt">${esc(s.name)}</span></b><small>${s.cupom?`Use o cupom ${esc(s.cupom)} e ganhe ${s.cpct||10}% off`:'Descontos imperdíveis por tempo limitado!'}</small></div></section>
 <footer class="s-f" id="contato"><div><b>${esc(s.name)}</b><small>${esc(s.desc||'Mais que uma loja, uma experiência.')}</small></div><div><b>Links rápidos</b><a onclick="sc('top')">Início</a><a onclick="sc('prods')">Produtos</a><a onclick="sc('sobre')">Sobre</a></div><div><small>© 2026 ${esc(s.name)}. Loja criada com <a href="#painel" class="pu">Saturn Store</a>.</small></div></footer></div>`;
 grid(id);
 clearInterval(window._iv);if(msgs.length>1){let mi=0;window._iv=setInterval(()=>{const e=$('#annt');if(!e){clearInterval(window._iv);return}mi=(mi+1)%msgs.length;e.style.opacity=0;setTimeout(()=>{e.textContent=msgs[mi];e.style.opacity=1},250)},3500)}
}
function marketGrid(sid){const q=(($('#q')||{}).value||'').trim().toLowerCase(),px=Number(CFG().pix??5),items=(window._pr||[]).filter(p=>(!cat||p.cat===cat)&&p.name.toLowerCase().includes(q)),root=$('#marketProducts');if(!root)return;root.innerHTML=items.map(p=>{const off=p.old>p.price?Math.round((1-p.price/p.old)*100):0;return`<article class="mk-product" data-pixel-product="${esc(p.id)}"><button class="mk-product-photo" onclick="marketOpenProduct('${esc(p.id)}')" aria-label="Ver ${esc(p.name)}">${isImg(p.img)?`<img src="${esc(p.img)}" alt="" loading="lazy">`:`<span>${ic('bag',38)}</span>`}${off?`<b class="mk-off">-${off}%</b>`:''}</button><div class="mk-product-content">${p.cat?`<small class="mk-category">${esc(p.cat)}</small>`:''}<button class="mk-product-title" onclick="marketOpenProduct('${esc(p.id)}')">${esc(p.name)}</button><div class="mk-price-row"><b>${R(p.price)}</b>${off?`<s>${R(p.old)}</s>`:''}</div><div class="mk-pix-price">${ic('bolt',13)} ${R(p.price*(1-px/100))} no Pix</div><button class="mk-add" onclick="add('${esc(sid)}','${esc(p.id)}')">Adicionar ao carrinho</button></div></article>`}).join('')||'<div class="mk-empty">Nenhum produto encontrado. Experimente outra busca ou categoria.</div>';observePixelProducts();marketCartSummary(sid)}
function marketCartSummary(sid){const it=cart.filter(c=>c.store===sid),qty=it.reduce((n,x)=>n+x.qty,0),total=it.reduce((n,x)=>n+x.price*x.qty,0),bar=$('#marketCartBar');if(!bar)return;bar.hidden=!qty;const q=$('#marketCartCount'),v=$('#marketCartTotal');if(q)q.textContent=qty+' '+(qty===1?'item':'itens');if(v)v.textContent=R(total)}
function marketCategory(value,sid){cat=value;document.querySelectorAll('.mk-category-chip').forEach(b=>b.classList.toggle('on',b.dataset.cat===value));marketGrid(sid)}
function marketCheckout(sid){location.hash='checkout-'+sid}
function marketCloseProduct(){const m=$('#marketProductModal');if(m)m.classList.remove('on')}
function marketOpenProduct(pid){const p=(window._pr||[]).find(x=>x.id===pid),m=$('#marketProductModal');if(!p||!m)return;trackProductView(pid);const px=Number(CFG().pix??5),off=p.old>p.price?Math.round((1-p.price/p.old)*100):0;m.innerHTML=`<section class="mk-modal-panel" role="dialog" aria-modal="true" aria-label="${esc(p.name)}"><button class="mk-modal-close" onclick="marketCloseProduct()" aria-label="Fechar">×</button><div class="mk-modal-image">${isImg(p.img)?`<img src="${esc(p.img)}" alt="${esc(p.name)}">`:`${ic('bag',48)}`}${off?`<b class="mk-off">-${off}%</b>`:''}</div><div class="mk-modal-copy">${p.cat?`<small>${esc(p.cat)}</small>`:''}<h2>${esc(p.name)}</h2><div class="mk-price-row"><b>${R(p.price)}</b>${off?`<s>${R(p.old)}</s>`:''}</div><p class="mk-pix-price">${ic('bolt',14)} ${R(p.price*(1-px/100))} pagando no Pix</p><p class="mk-safe-note">${ic('shield',16)} Pagamento Pix processado com segurança.</p><button class="mk-add" onclick="add('${esc(window._mkStore)}','${esc(p.id)}');marketCloseProduct()">Adicionar ao carrinho</button></div></section>`;m.classList.add('on')}
function shopMarket(s,pr){const A=$('#app'),id=s.id,msgs=s.msgs&&s.msgs.length?s.msgs:[s.banner||'Sua próxima descoberta está aqui'],cats=[...new Set(pr.map(p=>p.cat).filter(Boolean))],qty=cart.filter(c=>c.store===id).reduce((n,x)=>n+x.qty,0),banner=isImg(s.bn),logo=isImg(s.logo);window._mkStore=id;A.className='tm market';A.innerHTML=`<div class="mk-ann">${ic('bolt',14)}<span>${esc(msgs[0])}</span><span>${ic('shield',14)} Pix seguro</span></div><header class="mk-header"><a class="mk-brand" href="#loja-${esc(id)}">${logo?`<img src="${esc(s.logo)}" alt="">`:`<span class="mk-brand-mark">${ic('store',21)}</span>`}<b>${esc(s.name)}</b></a><label class="mk-search">${ic('search',18)}<input id="q" placeholder="Buscar produtos" oninput="marketGrid('${esc(id)}')"></label><button class="mk-header-cart" onclick="marketCheckout('${esc(id)}')" aria-label="Ir ao carrinho">${ic('cart',23)}<i id="marketHeaderCount">${qty}</i></button></header><main class="mk-main"><section class="mk-hero" ${banner?`style="--mk-banner:url('${esc(s.bn)}')"`:''}><div class="mk-hero-shade"></div><div class="mk-hero-copy"><span>FEITO PARA VOCÊ</span><h1>${esc(s.name)}</h1><p>${esc(s.desc||'Descubra produtos escolhidos com carinho para você.')}</p><a href="#mk-products">Explorar produtos ${ic('arr',15)}</a></div><div class="mk-hero-orbit" aria-hidden="true"><i></i><i></i><i></i></div></section><section class="mk-promises"><div>${ic('shield',18)}<span><b>Compra protegida</b><small>Checkout seguro via Pix</small></span></div><div>${ic('bag',18)}<span><b>Pedido acompanhado</b><small>Confirmação após o pagamento</small></span></div><div>${ic('head',18)}<span><b>Atendimento da loja</b><small>${esc(s.name)}</small></span></div></section><section class="mk-catalog" id="mk-products"><div class="mk-catalog-head"><div><span>CURADORIA DA LOJA</span><h2>Encontre o seu próximo favorito</h2></div><label class="mk-search mk-search-mobile">${ic('search',17)}<input placeholder="Buscar produtos" oninput="$('#q').value=this.value;marketGrid('${esc(id)}')"></label></div>${cats.length?`<div class="mk-categories"><button class="mk-category-chip on" data-cat="" onclick="marketCategory('','${esc(id)}')">Tudo</button>${cats.map(c=>`<button class="mk-category-chip" data-cat="${esc(c)}" onclick="marketCategory(this.dataset.cat,'${esc(id)}')">${esc(c)}</button>`).join('')}</div>`:''}<div class="mk-products" id="marketProducts"></div></section><footer class="mk-footer"><b>${esc(s.name)}</b><span>${esc(s.desc||'Uma experiência de compra simples e segura.')}</span><small>© 2026 ${esc(s.name)} · Saturn Store</small></footer></main><div class="mk-cartbar" id="marketCartBar" ${qty?'':'hidden'}><div><small id="marketCartCount">${qty} ${qty===1?'item':'itens'}</small><b id="marketCartTotal">${R(cart.filter(c=>c.store===id).reduce((n,x)=>n+x.price*x.qty,0))}</b></div><button onclick="marketCheckout('${esc(id)}')">Ver carrinho ${ic('arr',16)}</button></div><div class="mk-modal-backdrop" id="marketProductModal" onclick="if(event.target===this)marketCloseProduct()"></div>`;marketGrid(id)}
// ---- VITRINE PREMIUM (preto + dourado: faixa inclinada rodando, carrossel, gaveta do carrinho)
const isImg=v=>/^data:image\//.test(v||'');
const pmMq=(l,x='')=>{const h=Array(4).fill(l.map(t=>`<span>${esc(t)}</span><i>•</i>`).join('')).join('');return`<div class="pm-mq ${x}"><div>${h}${h}</div></div>`};
const pmSvg={menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',box:'<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500 12 12l8-4.500M12 12v9"/>',x:'<path d="M5 5l14 14M19 5 5 19"/>'};
const pmI=(n,s=24)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${pmSvg[n]||''}</svg>`;
const pmPix=()=>CFG().pix==null?5:CFG().pix;
const pmN=sid=>cart.filter(c=>c.store===sid).reduce((a,c)=>a+c.qty,0);
function pmGrid(sid){const q=(($('#q')||{}).value||'').toLowerCase(),px=pmPix(),
 l=(window._pr||[]).filter(p=>(!cat||p.cat===cat)&&p.name.toLowerCase().includes(q));
 $('#pg').innerHTML=l.map(p=>{const off=p.old>p.price?Math.round((1-p.price/p.old)*100):0;
  return`<div class="pm-p" data-pixel-product="${esc(p.id)}"><div class="pm-pi">${off?`<b class="pm-off">${off}% OFF</b>`:''}${isImg(p.img)?`<img src="${esc(p.img)}" alt="" loading="lazy">`:`<span class="pm-ph">${pmI('box',46)}</span>`}</div><h4>${esc(p.name)}</h4><div class="pm-pr">${off?`<s>${R(p.old)}</s>`:''}<b>${R(p.price)}</b></div><small>No Pix <b>${R(p.price*(1-px/100))}</b></small>${p.cat?`<em class="pm-tag">${esc(p.cat)}</em>`:''}<button class="pm-add" onclick="add('${esc(sid)}','${esc(p.id)}')">ADICIONAR AO CARRINHO</button></div>`}).join('')||'<div class="empty">Nenhum produto encontrado.</div>';observePixelProducts()}
function pmFanSet(){const els=[...document.querySelectorAll('.pm-c')],N=els.length,h=Math.floor(N/2);
 els.forEach((e,i)=>{const o=((i-(window._pi||0)+N+h)%N)-h,a=Math.abs(o);e.style.cssText=`--o:${o};--a:${a};z-index:${10-a};opacity:${a>2?0:1}`;e.classList.toggle('mid',o===0)})}
function pmGo(d){const N=document.querySelectorAll('.pm-c').length;if(!N)return;window._pi=((window._pi||0)+d+N)%N;pmFanSet()}
function pmNav(){const e=$('.pm-nav');e&&e.classList.toggle('on')}
function pmSearch(){const e=$('.pm-sb');if(!e)return;e.classList.toggle('on');if(e.classList.contains('on'))$('#q').focus()}
function pmCart(sid,open){const d=$('#pmdw');if(!d)return;const on=open===undefined?!d.classList.contains('on'):open;d.classList.toggle('on',on);document.body.style.overflow=on?'hidden':'';if(on)pmDraw(sid)}
function pmQ(pid,sid,dl){const c=cart.find(x=>x.id===pid&&x.store===sid);if(!c)return;c.qty+=dl;if(c.qty<=0)cart=cart.filter(x=>x!==c);saveCart();pmDraw(sid)}
function pmUp(sid,d){window._pu=(window._pu||0)+d;pmDraw(sid)}
function pmGoCheckout(sid){pmCart(sid,false);location.hash='checkout-'+sid}
function pmDraw(sid){const r=$('#pmdr');if(!r)return;
 const it=cart.filter(c=>c.store===sid),sub=it.reduce((a,c)=>a+c.price*c.qty,0),pr=window._pr||[],px=pmPix(),
  save=it.reduce((a,c)=>{const p=pr.find(x=>x.id===c.id);return a+(p&&p.old>p.price?(p.old-p.price)*c.qty:0)},0),
  oth=pr.filter(p=>!it.some(c=>c.id===p.id)),k=oth.length?((window._pu||0)%oth.length+oth.length)%oth.length:0,u=oth[k];
 const n=pmN(sid),b=$('.pm-ct i');if(b)b.textContent=n;
 r.innerHTML=`<div class="pm-dh"><h3>Carrinho de compras (${n})</h3><button onclick="pmCart('${esc(sid)}',false)" aria-label="Fechar">${pmI('x',26)}</button></div>
 <div class="pm-dl">${it.map(c=>{const p=pr.find(x=>x.id===c.id)||{};return`<div class="pm-it"><div class="pm-ti">${isImg(c.img)?`<img src="${esc(c.img)}" alt="">`:pmI('box',34)}</div><div class="pm-tx"><span>${esc(c.name)}</span><div>${p.old>c.price?`<s>${R(p.old)}</s>`:''}<b>${R(c.price)}</b></div></div><div class="pm-qt"><button onclick="pmQ('${esc(c.id)}','${esc(sid)}',-1)" aria-label="Diminuir">−</button><em>${c.qty}</em><button onclick="pmQ('${esc(c.id)}','${esc(sid)}',1)" aria-label="Aumentar">+</button></div><button class="pm-rm" onclick="pmQ('${esc(c.id)}','${esc(sid)}',-999)" aria-label="Remover">${pmI('trash',20)}</button></div>`}).join('')||'<div class="empty">Seu carrinho está vazio.</div>'}
 ${u?`<div class="pm-upt"><b>APROVEITE E LEVE TAMBÉM</b><span><button onclick="pmUp('${esc(sid)}',-1)">‹</button>${k+1}/${oth.length}<button onclick="pmUp('${esc(sid)}',1)">›</button></span></div><div class="pm-up"><div class="pm-ti">${isImg(u.img)?`<img src="${esc(u.img)}" alt="">`:pmI('box',34)}</div><div class="pm-tx"><span>${esc(u.name)}</span></div><div class="pm-upr">${u.old>u.price?`<s>${R(u.old)}</s>`:''}<b>${R(u.price)}</b><button onclick="add('${esc(sid)}','${esc(u.id)}')" aria-label="Adicionar">+</button></div></div>`:''}</div>
 <div class="pm-df"><div class="pm-tot"><span>Total</span><b>${R(sub)}</b></div>${save>0?`<p class="pm-sv">✓ Você está economizando <b>${R(save)}</b></p>`:''}<p class="pm-px">ou <b>${R(sub*(1-px/100))}</b> no Pix (${px}% off)</p><button class="pm-fin" ${it.length?'':'disabled'} onclick="pmGoCheckout('${esc(sid)}')">Finalizar Compra</button></div>`}
function shopPremium(s,pr){
 const A=$('#app'),id=s.id,msgs=s.msgs&&s.msgs.length?s.msgs:[s.banner||'Bem-vindo!'],cats=[...new Set(pr.map(p=>p.cat).filter(Boolean))],px=pmPix(),
  fan=pr.filter(p=>isImg(p.img)).slice(0,5),min=pr.length?Math.min(...pr.map(p=>p.price)):0,nm=s.name.toUpperCase(),w=msgs[0].trim().split(/\s+/),lw=w.pop();
 A.className='tm premium';window._pi=Math.floor(fan.length/2);
 A.innerHTML=`<div class="pm-ann"><span id="annt">${esc(msgs[0])}</span></div>
 <header class="pm-h"><button class="pm-ib" onclick="pmNav()" aria-label="Menu">${pmI('menu',28)}</button><a class="pm-lg" onclick="sc('top')">${isImg(s.logo)?`<img src="${esc(s.logo)}" alt="${esc(s.name)}">`:`<b>${esc(s.name)}</b>`}</a><span class="sp"></span><button class="pm-ib" onclick="pmSearch()" aria-label="Buscar">${ic('search',26)}</button><button class="pm-ib pm-ct" onclick="pmCart('${esc(id)}')" aria-label="Carrinho">${ic('cart',27)}<i>${pmN(id)}</i></button></header>
 <nav class="pm-nav"><a onclick="pmNav();sc('top')">Início</a><a onclick="pmNav();sc('prods')">Produtos</a><a onclick="pmNav();sc('sobre')">Ofertas</a><a onclick="pmNav();sc('contato')">Contato</a>${cats.map(c=>`<a onclick="pmNav();cat='${esc(c)}';shopPremium0('${esc(id)}')">${esc(c)}</a>`).join('')}</nav>
 <div class="pm-sb"><input id="q" placeholder="Buscar produtos..." oninput="pmGrid('${esc(id)}')"></div>
 <section class="pm-hero"${isImg(s.bn)?` style="--bn:url('${s.bn}')"`:''}><div class="pm-rb">${pmMq(msgs)}</div>
  <div class="pm-fan">${(fan.length?fan:[{img:s.bn}]).map(p=>`<div class="pm-c">${isImg(p.img)?`<img src="${esc(p.img)}" alt="">`:`<span class="pm-ph">${PLN(90)}</span>`}</div>`).join('')}</div>
  <div class="pm-body"><div class="pm-gh a">${pmMq([nm,'PREMIUM'])}</div><div class="pm-gh b">${pmMq(['PREMIUM',nm],'rv')}</div>
   <span class="pm-pill"><i></i> COLEÇÃO PREMIUM</span>
   ${fan.length>1?`<button class="pm-ar l" onclick="pmGo(-1)" aria-label="Anterior">‹</button><button class="pm-ar r" onclick="pmGo(1)" aria-label="Próximo">›</button>`:''}
   <h1><span>${esc(s.name)}</span><em>PREMIUM</em></h1>
   <h2>${esc(w.join(' '))} <em>${esc(lw)}</em></h2>
   <p>${esc(s.desc||'Qualidade premium, acabamento que dura.')}</p>
   ${pr.length?`<div class="pm-tr"><div><small>A PARTIR DE</small><b>${R(min)}</b><span>preço normal</span></div><div class="hot"><u>MELHOR PREÇO</u><small>NO PIX</small><b>${R(min*(1-px/100))}</b><span>${px}% de desconto</span></div><div>${s.cupom?`<small>CUPOM ${esc(s.cupom)}</small><b>${s.cpct||10}% OFF</b><span>aplique no checkout</span>`:`<small>CATÁLOGO</small><b>${pr.length}</b><span>${pr.length>1?'produtos':'produto'}</span>`}</div></div>`:''}
   <button class="pm-cta" onclick="sc('prods')">VER COLEÇÃO PREMIUM →</button></div>
  ${pmMq(['PIX COM '+px+'% OFF','COMPRA SEGURA','ENTREGA PARA TODO O BRASIL','SUPORTE AO CLIENTE'],'sm')}</section>
 <section class="pm-sec" id="prods"><div class="pm-st"><h2>DESTAQUES</h2><a onclick="cat='';shopPremium0('${esc(id)}')">VER TODOS →</a></div>
  ${cats.length?`<div class="pm-cats"><a class="${cat?'':'on'}" onclick="cat='';shopPremium0('${esc(id)}')">Todos</a>${cats.map(c=>`<a class="${cat===c?'on':''}" onclick="cat='${esc(c)}';shopPremium0('${esc(id)}')">${esc(c)}</a>`).join('')}</div>`:''}
  <div class="pm-pg" id="pg"></div></section>
 <section class="pm-of" id="sobre"><div>${ic('tag',38)}<span><b>OFERTAS DA <em>${esc(nm)}</em></b><small>${s.cupom?`Use o cupom ${esc(s.cupom)} e ganhe ${s.cpct||10}% off`:`Pague no Pix e ganhe ${px}% de desconto`}</small></span></div></section>
 <footer class="pm-f" id="contato"><div><b>${esc(s.name)}</b><small>${esc(s.desc||'Mais que uma loja, uma experiência.')}</small></div><div><b>LINKS</b><a onclick="sc('top')">Início</a><a onclick="sc('prods')">Produtos</a><a onclick="sc('sobre')">Ofertas</a></div><div><small>© 2026 ${esc(s.name)}. Loja criada com <a href="#painel">Saturn Store</a>.</small></div></footer>
 <div class="pm-dw" id="pmdw"><div class="pm-ov" onclick="pmCart('${esc(id)}',false)"></div><aside class="pm-dr" id="pmdr"></aside></div>`;
 pmGrid(id);pmFanSet();
 clearInterval(window._pf);if(fan.length>1)window._pf=setInterval(()=>{if(!$('.pm-fan')){clearInterval(window._pf);return}pmGo(1)},3500);
 clearInterval(window._iv);if(msgs.length>1){let mi=0;window._iv=setInterval(()=>{const e=$('#annt');if(!e){clearInterval(window._iv);return}mi=(mi+1)%msgs.length;e.style.opacity=0;setTimeout(()=>{e.textContent=msgs[mi];e.style.opacity=1},250)},3500)}
}
const shopPremium0=id=>shop(id);
async function add(sid,pid){const p=(window._pr||[]).find(x=>x.id===pid);if(!p)return;trackStoreEvent('AddToCart',pixelItemsPayload([{...p,qty:1}]));const c=cart.find(x=>x.id===pid);c?c.qty++:cart.push({id:pid,store:sid,name:p.name,price:p.price,img:p.img,qty:1});saveCart();const n=cart.filter(x=>x.store===sid).reduce((a,x)=>a+x.qty,0),e=$('.s-ct i'),e2=$('.pm-ct i'),e3=$('#marketHeaderCount');if(e)e.textContent=n;if(e2){e2.textContent=n;pmCart(sid,true)}if(e3){e3.textContent=n;marketCartSummary(sid)}}
// ---- CHECKOUT próprio (Carrinho > Entrega > Pagamento)
async function checkout(id,request=routeRequest){
  const A=$('#app'),s=await D.get('stores',id);if(request!==routeRequest)return;if(!s||s.unavailable){A.className='gx';A.innerHTML=hdr()+'<div class="empty">Loja indisponível.</div>';return}setupStorePixels(s);trackStorePage('checkout:'+id+':'+request);if(step==3&&!window._ord)step=2;A.className='tm '+(['light','premium','market'].includes(s.theme)?s.theme:'dark');A.style.setProperty('--ac',s.theme==='premium'?'#c9a45c':s.theme==='market'?'#ee2855':'#8b2bff');
  const it=cart.filter(c=>c.store===id),sub=it.reduce((a,c)=>a+c.price*c.qty,0),d=window._cup?sub*(s.cpct||10)/100:0,tot=sub-d,pix=tot*(1-Number(CFG().pix??5)/100);
  if(paid){if(s.theme==='market')A.innerHTML=`<div class="mk-check-page"><header class="mk-check-nav"><a href="#loja-${esc(id)}">← ${esc(s.name)}</a><b>Pedido concluído</b><span></span></header><section class="mk-success">${ic('check',28)}<span>PAGAMENTO CONFIRMADO</span><h1>Obrigado pela sua compra.</h1><p>Seu pedido <b>${esc(paid)}</b> foi confirmado via Pix.</p><a class="mk-add" href="#loja-${esc(id)}">Voltar para a loja</a></section></div>`;else A.innerHTML=hdr()+`<div class="f card" style="text-align:center"><h2 class="ok">Pedido confirmado ✓</h2><p>Obrigado! Pedido ${esc(paid)} pago via Pix.</p><a class="btn" href="#loja-${esc(id)}">Voltar à loja</a></div>`;paid=null;return}
  if(!it.length){A.innerHTML=s.theme==='market'?`<div class="mk-check-page"><header class="mk-check-nav"><a href="#loja-${esc(id)}">← ${esc(s.name)}</a><b>Seu carrinho</b><span></span></header><div class="mk-check-empty">Seu carrinho está vazio.<a class="mk-add" href="#loja-${esc(id)}">Voltar à loja</a></div></div>`:hdr()+`<div class="empty">Carrinho vazio. <a href="#loja-${esc(id)}" style="color:var(--pk)">Voltar à loja</a></div>`;return}
  if(step===2)trackStoreCheckout(id);
  if(s.theme==='market'){marketCheckoutView(A,id,s,it,sub,d,tot,pix);if(step==3&&window._ord)pollOrder(id);return}
 const sm=`<div>${it.map(c=>`<div style="display:flex;gap:10px;margin-bottom:10px"><img src="${esc(c.img)}" width="62" style="border-radius:6px" alt=""><div style="flex:1;text-transform:uppercase;font-size:13px">${esc(c.name)}<br>× ${c.qty} <a style="color:var(--mut);cursor:pointer" onclick="rm('${esc(c.id)}','${esc(id)}')">remover</a></div><b>${R(c.price*c.qty)}</b></div>`).join('')}<hr style="border-color:var(--line)">Subtotal <b style="float:right">${R(sub)}</b><br>${d?`Desconto <b style="float:right">-${R(d)}</b><br>`:''}<span style="font-size:20px">Total</span><b style="float:right;font-size:20px">${R(tot)}</b><div style="clear:both"></div><p><input class="in" id="cp" placeholder="Cupom de desconto" style="width:65%"> <button class="btn g s" onclick="cupom('${esc(id)}')">Aplicar</button></p></div>`;
 const steps=`<div class="steps"><span>✓ Carrinho</span><span class="${step==2?'on':''}">Entrega</span><span class="${step==3?'on':''}">Pagamento</span></div>`;
 const f=step==2?`<h3>DADOS DE CONTATO</h3><input class="in" id="ce" type="email" placeholder="E-mail" value="${esc(window._e||'')}"><h3>ENTREGA</h3><input class="in" id="cn" placeholder="Nome completo" value="${esc(window._n||'')}"><input class="in" id="cc" placeholder="CEP" value="${esc(window._c||'')}"><input class="in" id="ca" placeholder="Endereço e número" value="${esc(window._a||'')}"><button class="btn ac" style="width:60%;float:right" onclick="toPay('${esc(id)}')">Continuar</button>`
  :`<h3>PAGAMENTO · Pix</h3><p>Total no Pix: <b>${R(window._ord.total)}</b></p><div class="pix" id="pc">${esc(window._ord.pixCode)}</div><button class="btn g s" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('pc').textContent)">Copiar código Pix</button><p style="color:var(--mut);font-size:13px">Aguardando a confirmação do pagamento… esta tela atualiza sozinha.</p><div class="receipt-submit">${window._ord.receiptUploaded?`<div class="receipt-uploaded">${ic('check',19)} Comprovante enviado. O pedido continua pendente até a confirmação do gateway.</div>`:`<label class="receipt-file">${ic('up',18)} <span>Enviar comprovante Pix</span><input type="file" accept="image/png,image/jpeg,image/webp" onchange="uploadReceipt(this)"></label><small id="receiptStatus">Opcional · JPG, PNG ou WEBP até 2 MB</small>`}<p>O comprovante ajuda o seller a investigar atrasos, mas não confirma o pagamento sozinho.</p></div>${CFG().mock?`<button class="btn ac" onclick="simPay('${esc(window._ord.ref)}')">Simular pagamento (modo teste)</button> `:''}<button class="btn g" onclick="step=2;window._ord=null;checkout('${esc(id)}')">Voltar</button>`;
 A.innerHTML=`<div class="top" style="background:var(--card)"><a href="#loja-${esc(id)}"><b>${esc(s.name)}</b></a></div>${steps}<div class="ck"><div>${f}</div>${sm}</div>`;if(step==3&&window._ord)pollOrder(id);
}
function marketCheckoutView(A,id,s,it,sub,discount,total,pixTotal){
 const pct=Number(CFG().pix??5),paying=step===3,shownTotal=paying?Number(window._ord.total)||0:pixTotal;
 const lines=it.map(c=>`<div class="mk-summary-item"><div class="mk-summary-thumb">${isImg(c.img)?`<img src="${esc(c.img)}" alt="">`:ic('bag',22)}</div><div><b>${esc(c.name)}</b><small>Quantidade: ${c.qty}</small></div><strong>${R(c.price*c.qty)}</strong></div>`).join('');
 const summary=`<aside class="mk-order-card"><div class="mk-order-head"><span>RESUMO DO PEDIDO</span><b>${it.reduce((n,x)=>n+x.qty,0)} ${it.reduce((n,x)=>n+x.qty,0)===1?'item':'itens'}</b></div><div class="mk-summary-lines">${lines}</div>${!paying?`<div class="mk-coupon"><input class="mk-input" id="cp" value="${esc(window._cup||'')}" placeholder="Cupom de desconto"><button onclick="cupom('${esc(id)}')">Aplicar</button></div>`:''}<div class="mk-total-lines"><div><span>Subtotal</span><b>${R(sub)}</b></div>${discount?`<div><span>Desconto do cupom</span><b>− ${R(discount)}</b></div>`:''}${pct?`<div class="mk-discount-line"><span>Desconto Pix (${pct}%)</span><b>− ${R(total-pixTotal)}</b></div>`:''}<div class="mk-grand-total"><span>Total ${paying?'do pedido':''}</span><b>${R(shownTotal)}</b></div></div><p class="mk-summary-note">O pagamento só é confirmado depois da validação do Pix.</p></aside>`;
 const stage=paying?`<div class="mk-step-tag"><span>02</span><div><small>ETAPA 2 DE 2</small><b>Pagamento</b></div></div><section class="mk-check-card"><div class="mk-card-heading"><span class="mk-round-icon">${ic('truck',20)}</span><div><h2>Endereço de entrega</h2><small>Confira os dados do seu pedido</small></div><button class="mk-edit-link" onclick="step=2;window._ord=null;checkout('${esc(id)}')">Editar</button></div><div class="mk-address-summary"><b>${esc(window._n||'')}</b><span>${esc(window._a||'')}</span><span>CEP ${esc(window._c||'')}</span><small>${esc(window._e||'')}</small></div></section><section class="mk-check-card mk-payment-card"><div class="mk-step-tag inside"><span>03</span><div><small>FORMA DE PAGAMENTO</small><b>Pagamento via Pix</b></div></div><label class="mk-payment-choice"><span class="mk-pix-icon">PIX</span><span><b>Pix</b><small>Pagamento instantâneo · desconto de ${pct}% aplicado</small></span><i aria-label="Selecionado">✓</i></label><div class="mk-pix-handoff"><span class="mk-pix-mark">${ic('bolt',19)}</span><div><b>Seu Pix está pronto</b><small>Use o código abaixo no aplicativo do seu banco.</small></div></div><div class="mk-pix-code" id="pc">${esc(window._ord.pixCode||'')}</div><button class="mk-copy-pix" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('pc').textContent).then(()=>{const s=document.getElementById('mkPixCopyState');if(s)s.textContent='Código Pix copiado.'})">${ic('bolt',16)} Copiar código Pix</button><small class="mk-copy-state" id="mkPixCopyState">Aguardando a confirmação segura do pagamento.</small><div class="receipt-submit mk-receipt">${window._ord.receiptUploaded?`<div class="receipt-uploaded">${ic('check',19)} Comprovante enviado. O pedido segue pendente até confirmação do gateway.</div>`:`<label class="receipt-file">${ic('up',18)} <span>Enviar comprovante Pix</span><input type="file" accept="image/png,image/jpeg,image/webp" onchange="uploadReceipt(this)"></label><small id="receiptStatus">Opcional · JPG, PNG ou WEBP até 2 MB</small>`}<p>O comprovante é apenas uma evidência e não confirma o pagamento sozinho.</p></div>${CFG().mock?`<button class="mk-test-pay" onclick="simPay('${esc(window._ord.ref)}')">Simular confirmação · modo de teste</button>`:''}</section>`:`<div class="mk-step-tag"><span>01</span><div><small>ETAPA 1 DE 2</small><b>Entrega</b></div></div><section class="mk-check-card"><div class="mk-card-heading"><span class="mk-round-icon">${ic('user',20)}</span><div><h2>Informações de contato</h2><small>Para acompanhar seu pedido</small></div></div><input class="mk-input" id="cn" autocomplete="name" placeholder="Nome e sobrenome" value="${esc(window._n||'')}"><input class="mk-input" id="ce" type="email" autocomplete="email" placeholder="E-mail" value="${esc(window._e||'')}"><div class="mk-card-heading mk-address-heading"><span class="mk-round-icon cyan">${ic('truck',20)}</span><div><h2>Endereço de entrega</h2><small>Informe onde você quer receber</small></div></div><input class="mk-input" id="cc" inputmode="numeric" autocomplete="postal-code" placeholder="CEP / Código postal" value="${esc(window._c||'')}"><input class="mk-input" id="ca" autocomplete="street-address" placeholder="Endereço, número e bairro" value="${esc(window._a||'')}"><button class="mk-check-submit" onclick="toPay('${esc(id)}')">Continuar para pagamento <span>${R(pixTotal)}</span></button><small class="mk-form-privacy">${ic('shield',14)} Seus dados são enviados com segurança para esta loja.</small></section>`;
 A.innerHTML=`<div class="mk-check-page"><header class="mk-check-nav"><a href="#loja-${esc(id)}">← Continuar comprando</a><b>Finalizar pedido</b><span>${ic('shield',16)} Checkout seguro</span></header><div class="mk-check-progress"><span class="${paying?'done':''}"><i>${paying?'✓':'1'}</i> Entrega</span><b></b><span class="${paying?'active':''}"><i>${paying?'2':'2'}</i> Pagamento</span></div><main class="mk-check-layout"><section class="mk-check-flow">${stage}</section>${summary}</main><footer class="mk-check-footer"><span>${ic('shield',15)} Pagamento disponível via Pix</span><small>Loja ${esc(s.name)} · powered by Saturn Store</small></footer></div>`;
}
function rm(pid,sid){cart=cart.filter(c=>c.id!==pid);saveCart();checkout(sid)}
async function cupom(sid){const v=$('#cp').value.trim();try{const r=await API('POST','/public/stores/'+encodeURIComponent(sid)+'/coupon',{code:v});window._cup=r.valid?v.toUpperCase():null;if(!r.valid)alert('Cupom inválido')}catch(e){window._cup=null;alert(e.message)}checkout(sid)}
// O pedido e o valor são criados e calculados no servidor; o navegador só envia {id, qty}.
async function toPay(sid){const e=$('#ce').value.trim(),n=$('#cn').value.trim(),c=$('#cc').value.trim(),a=$('#ca').value.trim();if(!e||!n||!c||!a){alert('Preencha todos os campos.');return}Object.assign(window,{_e:e,_n:n,_c:c,_a:a});
 try{const it=cart.filter(x=>x.store===sid).map(x=>({id:x.id,qty:x.qty}));window._ord=await API('POST','/public/stores/'+encodeURIComponent(sid)+'/checkout',{items:it,coupon:window._cup||'',email:e,name:n,cep:c,addr:a});step=3;checkout(sid)}catch(err){alert(err.message||'Não foi possível iniciar o pagamento.')}}
function readReceiptFile(file){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result||''));r.onerror=()=>no(new Error('Não foi possível ler a imagem.'));r.readAsDataURL(file)})}
async function compactReceipt(file){let data=await readReceiptFile(file);if(data.length<=680000)return data;const img=new Image();const ready=new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error('Formato de imagem inválido.'))});img.src=data;await ready;const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Não foi possível preparar a imagem.');ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const q of [.86,.76,.66,.56]){data=canvas.toDataURL('image/jpeg',q);if(data.length<=680000)return data}throw new Error('Não foi possível reduzir a imagem para o limite de 500 KB.')}
async function uploadReceipt(input){const file=input.files&&input.files[0];if(!file)return;if(file.size>2*1024*1024){alert('Escolha uma imagem de até 2 MB.');input.value='';return}const status=$('#receiptStatus');if(status)status.textContent='Enviando com segurança…';try{const data=await compactReceipt(file);await API('POST','/public/orders/'+encodeURIComponent(window._ord.id)+'/receipt',{data,name:file.name});window._ord.receiptUploaded=true;if(status)status.textContent='Comprovante enviado. O pedido segue pendente até confirmação do gateway.';const form=$('.receipt-submit');if(form)form.innerHTML=`<div class="receipt-uploaded">${ic('check',19)} Comprovante enviado. O pedido continua pendente até a confirmação do gateway.</div><p>Confirme o pagamento diretamente no seu app bancário.</p>`}catch(e){if(status)status.textContent=e.message||'Falha ao enviar o comprovante.';else alert(e.message)}finally{input.value=''}}
function pollOrder(sid){clearInterval(window._po);window._po=setInterval(async()=>{if(!$('#pc')||!window._ord){clearInterval(window._po);return}try{const r=await API('GET','/public/orders/'+encodeURIComponent(window._ord.id)+'/status');if(r.hasReceipt&&!window._ord.receiptUploaded){window._ord.receiptUploaded=true;const f=$('.receipt-submit');if(f)f.innerHTML=`<div class="receipt-uploaded">${ic('check',19)} Comprovante enviado. O pedido continua pendente até a confirmação do gateway.</div>`}if(r.status==='approved'){const items=cart.filter(c=>c.store===sid),purchase=pixelItemsPayload(items,Number(window._ord.total)||0);purchase.transaction_id=String(window._ord.id||'');trackStoreEvent('Purchase',purchase);window._saturnCheckoutKey=null;clearInterval(window._po);cart=cart.filter(c=>c.store!==sid);saveCart();paid=window._ord.id;window._ord=null;step=2;window._cup=null;checkout(sid)}}catch(e){}},3000)}
async function simPay(ref){try{await API('POST','/dev/simulate-payment',{providerRef:ref})}catch(e){alert(e.message)}}
// ---- Taxas da Saturn (3,5%): tela de conta bloqueada / pagamento
async function billingView(A){
 let bl;try{bl=await API('GET','/seller/billing')}catch(e){window._bill=false;seller=null;return authView(A)}
 A.className='gx gd';
 const blk=bl.status==='blocked',manual=blk&&bl.blockReason==='manual',ch=bl.charge;
 const body=manual?`<p class="sub">Sua conta foi suspensa pela administração da Saturn Store. Entre em contato com o suporte.</p>`
 :bl.due<=0?`<p class="sub">Você não tem taxas em aberto.</p>`
 :`<p class="sub">${blk?'Sua conta e suas lojas ficam suspensas até o pagamento':'Pague para manter sua conta ativa'} da taxa de 3,5% sobre as vendas aprovadas.</p><div class="big">${R(bl.due)}</div><small>${bl.fees.length} venda(s) com taxa em aberto</small>${ch?`<div class="pix" id="bpc" style="margin-top:14px">${esc(ch.pixCode)}</div><button class="btn g s" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('bpc').textContent)">Copiar código Pix</button><p><small>Aguardando a confirmação do pagamento… esta tela atualiza sozinha.</small></p>${bl.mock?`<button class="btn s" onclick="simPay('${esc(ch.providerRef)}')">Simular pagamento (modo teste)</button>`:''}`:`<button class="btn w" onclick="genCharge()">Gerar Pix da taxa ${ic('arr',20)}</button>`}`;
 A.innerHTML=BG+`<div class="au">${logo()}<div class="glass"><span class="pill">${ic('lock',16)} ${blk?'Conta bloqueada':'Taxas da Saturn'}</span><h2>${blk?'Pagamento pendente':'Pagar taxas'}</h2>${body}<p style="margin-top:16px">${blk?'':`<a class="lk" onclick="window._bill=false;panel()">← Voltar ao painel</a> &nbsp; `}<a class="lk" onclick="logout()">Sair da conta</a></p></div></div>`;
 if(ch&&bl.due>0)pollBill();
}
function pollBill(){clearInterval(window._pb);window._pb=setInterval(async()=>{if(!$('#bpc')){clearInterval(window._pb);return}try{const m=await API('GET','/me');if(m.billing.due<=0){clearInterval(window._pb);window._bill=false;panel()}}catch(e){}},3000)}
async function genCharge(){try{await API('POST','/seller/billing/charge',{});window._bill=true;panel()}catch(e){alert(e.message)}}
// ---- Domínio próprio
async function domBox(sid){
 let L=[];try{L=await API('GET','/seller/stores/'+encodeURIComponent(sid)+'/domains')}catch(e){}
 return `<p class="sub">Conecte seu próprio domínio (ex.: loja.seusite.com.br).</p>`+L.map(d=>`<div class="pc" style="margin:10px 0"><b>${esc(d.hostname)}</b> ${d.status==='verified'?'<span class="ok">● Ativo</span>':'<span class="dn">● Pendente de verificação</span>'}${d.status==='verified'?'':`<p><small>No painel de DNS do seu domínio, crie estes registros:<br>1) <b>TXT</b> com nome <b>${esc(d.txtName)}</b> e valor <b>${esc(d.txtValue)}</b><br>2) <b>${esc(d.type)}</b> em <b>${esc(d.hostname)}</b> apontando para <b>${esc(d.target)}</b><br>A propagação do DNS pode levar de alguns minutos a algumas horas.</small></p>${d.lastError?`<small class="dn">${esc(d.lastError)}</small><br>`:''}<button class="btn s" onclick="verifyDom('${esc(d.id)}')">Verificar agora</button> `}<button class="btn g s" onclick="rmDom('${esc(d.id)}')">Remover</button></div>`).join('')+`<label>Novo domínio</label><input class="in" id="dmh" placeholder="loja.seusite.com.br"><button class="btn" onclick="addDom('${esc(sid)}')">Adicionar domínio</button>`;
}
async function addDom(sid){const h=$('#dmh').value.trim();if(!h){alert('Informe o domínio.');return}try{await API('POST','/seller/stores/'+encodeURIComponent(sid)+'/domains',{hostname:h});panel()}catch(e){alert(e.message)}}
async function verifyDom(id){try{const d=await API('POST','/seller/domains/'+encodeURIComponent(id)+'/verify',{});if(d.status==='verified')alert('Domínio verificado! Sua loja já responde nele.');panel()}catch(e){alert(e.message)}}
async function rmDom(id){if(!confirm('Remover este domínio?'))return;try{await API('DELETE','/seller/domains/'+encodeURIComponent(id));panel()}catch(e){alert(e.message)}}
// ---- Admin: bloquear / dar novo prazo
async function admFee(id,reset){admDo('POST','/admin/sellers/'+encodeURIComponent(id)+'/fee',{pct:reset?null:smV('fx-p')},'Taxa atualizada.')}
async function admFeeRow(id){admDo('POST','/admin/sellers/'+encodeURIComponent(id)+'/fee',{pct:smV('fe-'+id)},'Taxa atualizada.')}
async function admSim(id,on){admDo('POST','/admin/sellers/'+encodeURIComponent(id)+'/sim',{on})}
async function admBlock(id){if(!confirm('Bloquear este seller?'))return;try{await API('POST','/admin/sellers/'+encodeURIComponent(id)+'/block',{});admin()}catch(e){alert(e.message)}}
async function admUnblock(id){if(!confirm('Desbloquear e dar novo prazo para pagamento?'))return;try{await API('POST','/admin/sellers/'+encodeURIComponent(id)+'/unblock',{});admin()}catch(e){alert(e.message)}}

// ---- FATURAMENTO (painel novo) + NOTIFICAÇÕES ----
let rvP=window._rvP||'7d';const RVL={today:'Hoje','7d':'7 dias','30d':'30 dias',all:'Tudo'};
const fp=()=>seller&&seller.feePct!=null?seller.feePct:3.5,fee=()=>fp()/100,fpt=()=>String(fp()).replace('.',',');
const ago=t=>{const m=Math.floor((Date.now()-t)/6e4);return m<1?'agora':m<60?m+' min':m<1440?Math.floor(m/60)+' h':new Date(t).toLocaleDateString('pt-BR')};
function rvCount(el,a,b){if(!el)return;const t0=performance.now(),f=t=>{const k=Math.min(1,(t-t0)/700),e=1-Math.pow(1-k,3);el.textContent=R(a+(b-a)*e);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
const rvSm=p=>{let d=`M${p[0][0]},${p[0][1]}`;for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i],m=(a+c)/2;d+=` C${m},${b} ${m},${e} ${c},${e}`}return d};
function rvChart(r){const W=720,H=230,P=8,s=r.series,n=s.length,mx=Math.max(1,...s.map(x=>x.v))*1.15,X=i=>n<2?W/2:P+i*(W-2*P)/(n-1),gy=k=>H-24-k*(H-44),Y=v=>gy(v/mx),pt=s.map((x,i)=>[X(i),Y(x.v)]),tk=Math.max(1,Math.ceil(n/7)),
 lab=t=>r.step<864e5?new Date(t).getHours()+'h':new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
 return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="rv-ch"><defs><linearGradient id="rvg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b45cff" stop-opacity=".55"/><stop offset="1" stop-color="#b45cff" stop-opacity="0"/></linearGradient></defs>`
 +[0,.25,.5,.75,1].map(k=>`<line x1="0" x2="${W}" y1="${gy(k)}" y2="${gy(k)}" class="rv-gl"/>`).join('')
 +`<path d="${rvSm(pt)} L${X(n-1)},${gy(0)} L${X(0)},${gy(0)}Z" fill="url(#rvg)"/><path d="${rvSm(pt)}" class="rv-ln"/>`
 +pt.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${n>40?2:4}" class="rv-dt"><title>${lab(s[i].t)} · ${R(s[i].v)} · ${s[i].n} venda(s)</title></circle>`).join('')
 +s.map((x,i)=>i%tk===0?`<text x="${X(i)}" y="${H-6}" class="rv-tx" text-anchor="middle">${lab(x.t)}</text>`:'').join('')+'</svg>'}
async function loadRev(p){if(p){rvP=window._rvP=p;window._rvLast=0}const el=document.getElementById('rv');if(!el)return;
 let r;try{r=await API('GET','/seller/revenue?period='+rvP+'&store=all')}catch(e){el.innerHTML='<p class="sub">'+esc(e.message)+'</p>';return}
 if(!document.getElementById('rv'))return;
 const fe=r.revenue*fee(),top=Math.max(1,...r.byStore.map(x=>x.revenue));
 const label=$('#rvPeriodLabel'),menu=$('#rvPeriodMenu'),button=$('#rvPeriodButton');if(label)label.textContent=RVL[rvP];if(menu){menu.classList.remove('on');menu.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.textContent===RVL[rvP]))}if(button)button.setAttribute('aria-expanded','false');
 const change=r.deltaPct==null?`<span class="rv-benchmark">${rvP==='all'?'Visão acumulada':'Sem base no período anterior'}</span>`:`<span class="rv-dl ${r.deltaPct>=0?'up':'dn'}">${r.deltaPct>=0?'▲':'▼'} ${String(Math.abs(r.deltaPct)).replace('.',',')}% <small>vs. período anterior</small></span>`;
 el.innerHTML=`<div class="rv-hero"><div class="rv-top"><div class="rv-summary"><span class="rv-k">Faturamento ${esc(r.label)}</span>${seller&&seller.sim?'<span class="rv-demo">Conta de divulgador · demonstração</span>':''}<div class="rv-big" id="rvn">${R(window._rvLast||0)}</div><div class="rv-change">${change}<span class="rv-sales-count">${r.sales.toLocaleString('pt-BR')} ${r.sales===1?'venda':'vendas'} no período</span></div></div><div class="rv-emblem">${ic('chart',34)}<span>VENDAS APROVADAS</span></div></div><div class="rv-chart-head"><b>Desempenho das vendas</b><span><i></i> Faturamento</span></div>${rvChart(r)}<div class="rv-chart-foot"><span>Valores em reais (R$)</span><a class="lk" onclick="enablePush()">${ic('bell',15)} Avisar a cada venda</a></div></div>`
 +`<div class="rv-kpis"><article class="rv-stat"><span class="rv-stat-icon">${ic('cart',23)}</span><div><small>Total de vendas</small><b>${r.sales.toLocaleString('pt-BR')}</b><em>Pedidos aprovados</em></div></article><article class="rv-stat"><span class="rv-stat-icon">${ic('dollar',23)}</span><div><small>Ticket médio</small><b>${R(r.ticket)}</b><em>Valor médio por venda</em></div></article><article class="rv-stat"><span class="rv-stat-icon">${ic('tag',23)}</span><div><small>Taxa Saturn · ${fpt()}%</small><b>${R(fe)}</b><em>Taxa sobre o faturamento</em></div></article><article class="rv-stat featured"><span class="rv-stat-icon">${ic('bag',23)}</span><div><small>Líquido para você</small><b>${R(r.revenue-fe)}</b><em>Após a taxa Saturn</em></div></article></div>`
 +`<div class="r3 b">${pc('Por loja',r.byStore.length?r.byStore.map(x=>`<div class="rv-row"><div><b>${esc(x.name)}</b><small>${x.sales} venda(s)</small></div><div class="rv-bar"><i style="width:${Math.max(4,x.revenue/top*100)}%"></i></div><span>${R(x.revenue)}</span></div>`).join(''):'<p class="empty">Sem vendas no período</p>')}${pc('Últimas vendas',r.recent.length?r.recent.map(x=>`<div class="rv-sale"><span class="rv-ok">${ic('bolt',16)}</span><div><b>Venda aprovada</b><small>${esc(x.customer)} · ${esc(x.store)} · ${ago(x.at)}</small></div><span class="rv-v">${R(x.total)}</span></div>`).join(''):'<p class="empty">Nenhuma venda ainda</p>')}</div>`;
 rvCount(document.getElementById('rvn'),window._rvLast||0,r.revenue);window._rvLast=r.revenue}
setInterval(()=>{if(document.getElementById('rv'))loadRev()},10000);
const pcPush=()=>pc('Notificações de venda no celular','<p class="sub">Receba um aviso <b>“Venda aprovada”</b> com o valor de cada venda. No iPhone: abra no Safari, Compartilhar → Adicionar à Tela de Início, abra pelo ícone e ative aqui.</p><button class="btn" onclick="enablePush()">Ativar notificações</button>');
async function enablePush(){try{
 if(!('serviceWorker' in navigator)||!('PushManager' in window))return alert('Este navegador não suporta notificações. No iPhone: Safari → Compartilhar → Adicionar à Tela de Início, abra pelo ícone e ative de novo.');
 if(await Notification.requestPermission()!=='granted')return alert('Permita as notificações para receber os avisos de venda.');
 const reg=await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;
 const {key}=await API('GET','/seller/push/key'),raw=atob((key+'='.repeat((4-key.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')),k=Uint8Array.from(raw,c=>c.charCodeAt(0));
 let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});
 await API('POST','/seller/push/subscribe',sub.toJSON());alert('Pronto! Você vai receber “Venda aprovada” com o valor de cada venda.')
}catch(e){alert('Não foi possível ativar: '+e.message)}}

// ---- SUPORTE (seller/divulgador + equipe) e GERENTES ----
let supT=null,supF='open';
const supThread=(d,staff)=>{const t=d.thread;return `<button class="btn g s" onclick="supT=null;${staff?'supStaff()':'supSeller()'}">Voltar</button><h2 style="margin:14px 0 4px">${esc(t.subject)}</h2><p class="sub">${staff?esc(t.seller.name)+' · '+esc(t.seller.email)+(t.seller.phone?' · '+esc(t.seller.phone):'')+(t.seller.kind==='divulgador'?' · divulgador':'')+' · ':''}${t.status==='closed'?'Resolvido':'Aberto'}</p><div class="sup-box" id="sp-box">${d.messages.map(m=>`<div class="sup-m ${m.staff===!!staff?'me':''}"><small>${m.staff?'Suporte Saturn':staff?esc(t.seller.name):'Você'} · ${new Date(m.at).toLocaleString('pt-BR')}</small><div>${esc(m.body).replace(/\n/g,'<br>')}</div></div>`).join('')}</div><textarea class="in" id="sp-txt" rows="3" maxlength="2000" placeholder="Escreva sua mensagem…"></textarea><div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap"><button class="btn" onclick="supSend(${staff?1:0})">Enviar</button>${staff?`<button class="btn g" onclick="supStatus('${t.status==='closed'?'open':'closed'}')">${t.status==='closed'?'Reabrir':'Marcar como resolvido'}</button>`:''}</div>`};
const supEnd=()=>{const b=$('#sp-box');if(b)b.scrollTop=b.scrollHeight};
async function supStaff(){const el=$('#sp');if(!el)return;try{
 if(supT){el.innerHTML=supThread(await API('GET','/staff/support/'+supT),true);supEnd();return}
 const L=await API('GET','/staff/support?status='+supF);
 el.innerHTML=`<div class="rv-tabs" style="display:inline-flex;margin-bottom:14px">${[['open','Abertos'],['closed','Resolvidos'],['all','Todos']].map(([k,l])=>`<button class="${supF===k?'on':''}" onclick="supF='${k}';supStaff()">${l}</button>`).join('')}</div>`+pc(`Conversas (${L.length})`,L.length?`<div class="scroll"><table><tr><th>Quem</th><th>Assunto</th><th>Última mensagem</th><th>Situação</th><th></th></tr>${L.map(t=>`<tr><td>${esc(t.seller.name)}<br><small>${esc(t.seller.email)}${t.seller.kind==='divulgador'?' · divulgador':''}</small></td><td>${esc(t.subject)}</td><td>${esc(t.last.slice(0,80))}<br><small>${ago(t.updated)}</small></td><td>${t.status==='closed'?'<span class="up">Resolvido</span>':t.fromStaff?'<span class="mu">Respondido</span>':'<span class="warn">Aguardando resposta</span>'}</td><td><a class="lk" onclick="supT='${t.id}';supStaff()">Abrir</a></td></tr>`).join('')}</table></div>`:'<p class="empty">Nenhuma conversa.</p>')
}catch(e){el.innerHTML='<p class="sub">'+esc(e.message)+'</p>'}}
async function supSeller(){const el=$('#sp');if(!el)return;try{
 if(supT){el.innerHTML=supThread(await API('GET','/seller/support/'+supT),false);supEnd();return}
 const L=await API('GET','/seller/support');
 el.innerHTML=pc('Nova conversa','<label>Assunto</label><input class="in" id="sp-sub" maxlength="100" placeholder="Ex.: dúvida sobre pagamento"><label>Mensagem</label><textarea class="in" id="sp-txt" rows="4" maxlength="2000"></textarea><button class="btn" onclick="supNew()">Enviar ao suporte</button>')+pc('Minhas conversas',L.length?L.map(t=>`<div class="rv-sale" style="cursor:pointer" onclick="supT='${t.id}';supSeller()"><div><b>${esc(t.subject)}</b><small>${esc(t.last.slice(0,90))} · ${ago(t.updated)}</small></div><span class="${t.status==='closed'?'up':t.fromStaff?'warn':'mu'}">${t.status==='closed'?'Resolvido':t.fromStaff?'Respondido':'Enviado'}</span></div>`).join(''):'<p class="empty">Você ainda não abriu nenhuma conversa.</p>')
}catch(e){el.innerHTML='<p class="sub">'+esc(e.message)+'</p>'}}
async function supNew(){try{await API('POST','/seller/support',{subject:($('#sp-sub')||{}).value,body:($('#sp-txt')||{}).value});supSeller()}catch(e){alert(e.message)}}
async function supSend(staff){const b=(($('#sp-txt')||{}).value||'').trim();if(!b)return;try{await API('POST',(staff?'/staff/support/':'/seller/support/')+supT+'/messages',{body:b});staff?supStaff():supSeller()}catch(e){alert(e.message)}}
async function supStatus(st){try{await API('POST','/staff/support/'+supT+'/status',{status:st});supStaff()}catch(e){alert(e.message)}}
async function manager(){const request=++panelRequest, A=$('#app');screenLoading(A,'Abrindo o suporte');const me=await API('GET','/me').catch(()=>null);if(request!==panelRequest)return;
 if(!(me&&(me.role==='manager'||me.role==='admin'))){A.innerHTML=BG+`<div class="au">${logo()}<div class="glass"><h2>Acesso restrito</h2><p class="sub">Esta área é exclusiva da equipe da Saturn Store.</p><a class="btn w" href="#home">Voltar</a></div></div>`;return}
 supT=null;A.innerHTML=BG+`<div class="sh sh-manager"><aside class="sb"><div class="sl">${PLN(86)}<div class="bt s">SATURN</div><div class="stt s">STORE</div><span class="pill" style="margin-top:12px">${ic('head',14)} Gerente</span></div><nav><a class="on">${ic('head',22)} Suporte</a></nav><div class="admin-identity"><span>${ic('head',17)}</span><div><b>Equipe Saturn</b><small>Central de suporte</small></div></div></aside><main class="mn"><div class="top"><span class="sp"></span>${themeToggleMarkup()}<button class="btn g s" onclick="logout()">Sair da conta ${ic('arr',16)}</button></div><h1>Suporte</h1><div id="sp"></div></main></div>`;supStaff();clearInterval(window._spI);window._spI=setInterval(()=>{if(!$('#sp')||supT)return clearInterval(window._spI);supStaff()},15000)}
async function gerLoad(){const el=$('#gm');if(!el)return;try{const L=await API('GET','/admin/managers');
 el.innerHTML=pc('Novo gerente','<label>Nome</label><input class="in" id="gm-n"><label>E-mail</label><input class="in" id="gm-e" type="email"><label>Senha (mínimo 8 caracteres)</label><input class="in" id="gm-p" type="text" autocomplete="off"><button class="btn" onclick="gerAdd()">Criar gerente</button>')+pc('Gerentes ('+L.length+')',L.length?`<div class="scroll"><table><tr><th>Nome</th><th>E-mail</th><th>Criado em</th><th></th></tr>${L.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.email)}</td><td>${new Date(m.at).toLocaleDateString('pt-BR')}</td><td><a class="lk" onclick="gerDel('${m.id}')">Remover</a></td></tr>`).join('')}</table></div>`:'<p class="empty">Nenhum gerente ainda.</p>')
}catch(e){el.innerHTML='<p class="sub">'+esc(e.message)+'</p>'}}
async function gerAdd(){try{await API('POST','/admin/managers',{name:smV('gm-n'),email:smV('gm-e'),password:smV('gm-p')});alert('Gerente criado. Ele entra com esse e-mail e senha.');gerLoad()}catch(e){alert(e.message)}}
async function gerDel(id){if(!confirm('Remover este gerente?'))return;try{await API('DELETE','/admin/managers/'+encodeURIComponent(id));gerLoad()}catch(e){alert(e.message)}}
init();
