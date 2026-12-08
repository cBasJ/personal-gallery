// Browser uses the exact game entry and shared Canvas pages, with a thin host adapter.
const {cloudUrl}=require('../src/network');
const onlinePreview=!!document.querySelector('meta[name="avalon-online-preview"]');
const canvas=document.getElementById('game');
const listeners={};
let width,height;
function resize(){
 const viewport=window.visualViewport;
 const viewportHeight=viewport?.height||window.innerHeight;
 const viewportWidth=viewport?.width||document.documentElement.clientWidth||window.innerWidth;
 const scale=Math.min(1,viewportHeight/667);
 width=Math.min(viewportWidth>=600&&viewportHeight>=600?1180:430,viewportWidth/scale);height=viewportHeight/scale;
 canvas.style.width=width*scale+'px';canvas.style.height=viewportHeight+'px';
 listeners.resize?.({});
}
resize();
window.addEventListener('resize',()=>{if(keyboardInput.hidden)resize();});
window.visualViewport?.addEventListener('resize',()=>{if(keyboardInput.hidden)resize();});
function point(event){const r=canvas.getBoundingClientRect();return {clientX:(event.clientX-r.left)*width/r.width,clientY:(event.clientY-r.top)*height/r.height};}
canvas.addEventListener('pointerdown',e=>{if(!keyboardInput.hidden)e.preventDefault();if(!e.isPrimary)return;canvas.setPointerCapture(e.pointerId);listeners.start?.({touches:[point(e)]});});
canvas.addEventListener('pointermove',e=>{if(e.isPrimary&&canvas.hasPointerCapture(e.pointerId))listeners.move?.({touches:[point(e)]});});
canvas.addEventListener('pointerup',e=>{if(e.isPrimary)listeners.end?.({changedTouches:[point(e)]});});
canvas.addEventListener('pointercancel',e=>{if(e.isPrimary)listeners.cancel?.();});
canvas.addEventListener('wheel',e=>{
 e.preventDefault();
 const viewport=canvas.getBoundingClientRect().height;
 const multiplier=e.deltaMode===1?16:e.deltaMode===2?viewport:1;
 listeners.wheel?.(e.deltaY*multiplier*height/viewport);
},{passive:false});
const keyboardInput=document.createElement('input');
keyboardInput.hidden=true;
keyboardInput.autocomplete='off';
Object.assign(keyboardInput.style,{position:'fixed',zIndex:1,margin:0,padding:'0 8px',border:0,outline:'none',background:'#fff',color:'#17211d',font:'20px AvalonHand, sans-serif'});
document.body.append(keyboardInput);
keyboardInput.addEventListener('input',()=>listeners.input?.({value:keyboardInput.value}));
keyboardInput.addEventListener('blur',()=>{
 keyboardInput.hidden=true;
 listeners.keyboardComplete?.({value:keyboardInput.value});
 requestAnimationFrame(()=>{if(keyboardInput.hidden)resize();});
});
keyboardInput.addEventListener('keydown',event=>{
 if(event.isComposing||!['Enter','Escape'].includes(event.key))return;
 event.preventDefault();
 if(event.key==='Enter')listeners.keyboardConfirm?.({value:keyboardInput.value});
 keyboardInput.blur();
});
let modalActive=false;
const sharedSessionKeys=new Set(['avalonToken','avalonRoom']);
function sharedKey(key){
 const endpoint=sessionStorage.getItem('avalonServer')||window.wx.defaultServerUrl;
 return 'avalon:web-session:'+encodeURIComponent(endpoint)+':'+key;
}
function readStorage(key){
 if(!sharedSessionKeys.has(key))return sessionStorage.getItem(key)||'';
 try{
  const legacyToken=sessionStorage.getItem('avalonToken');
  if(legacyToken!==null){
   if(localStorage.getItem(sharedKey('avalonToken'))===null){
    const legacyRoom=sessionStorage.getItem('avalonRoom');
    if(legacyRoom!==null)localStorage.setItem(sharedKey('avalonRoom'),legacyRoom);
    localStorage.setItem(sharedKey('avalonToken'),legacyToken);
   }
   for(const legacyKey of sharedSessionKeys)sessionStorage.removeItem(legacyKey);
  }
  return localStorage.getItem(sharedKey(key))||'';
 }catch{return sessionStorage.getItem(key)||'';}
}
function writeStorage(key,value){
 if(sharedSessionKeys.has(key)){
  try{localStorage.setItem(sharedKey(key),String(value));sessionStorage.removeItem(key);return;}catch{}
 }
 sessionStorage.setItem(key,String(value));
}
function removeStorage(key){
 sessionStorage.removeItem(key);
 if(sharedSessionKeys.has(key)){try{localStorage.removeItem(sharedKey(key));}catch{}}
}
window.wx={
 createRoomSocket:url=>new WebSocket(url),
 reuseKeyboard:true,
 createCanvas:()=>canvas,
 loadFont:()=> 'AvalonHand',
 createImage:()=>{const image=new Image();Object.defineProperty(image,'src',{set(value){image.setAttribute('src',(window.__roleAssets||{})[value]||value);},get(){return image.getAttribute('src');}});return image;},
 getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:window.devicePixelRatio||1,safeArea:{top:0}}),
 defaultServerUrl:onlinePreview?cloudUrl:['localhost','127.0.0.1','[::1]'].includes(location.hostname)?location.origin:window.__avalonApiUrl||location.origin,
 getStorageSync:readStorage,setStorageSync:writeStorage,removeStorageSync:removeStorage,
 withSessionLock:fn=>navigator.locks?navigator.locks.request(sharedKey('login'),fn):fn(),
 keepConnectionInBackground:true,
 onTouchStart:fn=>listeners.start=fn,onTouchMove:fn=>listeners.move=fn,onTouchEnd:fn=>listeners.end=fn,onWheel:fn=>listeners.wheel=fn,
 onTouchCancel:fn=>listeners.cancel=fn,onWindowResize:fn=>listeners.resize=fn,
 onKeyboardInput:fn=>listeners.input=fn,
 onKeyboardConfirm:fn=>listeners.keyboardConfirm=fn,
 onKeyboardComplete:fn=>listeners.keyboardComplete=fn,
 positionKeyboardInput:(rect,field)=>{
  const canvasRect=canvas.getBoundingClientRect();
  const sx=canvasRect.width/width,sy=canvasRect.height/height;
  Object.assign(keyboardInput.style,{left:canvasRect.left+(rect.x+8)*sx+'px',top:canvasRect.top+(rect.y+2)*sy+'px',width:(rect.w-16)*sx+'px',height:(rect.h-4)*sy+'px'});
  keyboardInput.setAttribute('aria-label',field==='code'?'房间号':'昵称');
  keyboardInput.inputMode=field==='code'?'numeric':'text';
  Object.assign(keyboardInput.style,field==='code'?{opacity:'0.01',caretColor:'transparent',background:'transparent'}:{opacity:'1',caretColor:'auto',background:'#fff'});
 },
 showKeyboard:({defaultValue,maxLength})=>{
  keyboardInput.maxLength=maxLength;
  keyboardInput.value=defaultValue;
  keyboardInput.hidden=false;
  keyboardInput.focus({preventScroll:true});
 },
 hideKeyboard:()=>keyboardInput.blur(),
 updateKeyboard:({value})=>{keyboardInput.value=value;},
 onError:fn=>window.addEventListener('error',e=>fn(e.message)),
 onUnhandledRejection:fn=>window.addEventListener('unhandledrejection',e=>fn({reason:e.reason})),
 onHide:fn=>document.addEventListener('visibilitychange',()=>{if(document.hidden)fn();}),
 onShow:fn=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)fn();}),
 request:async options=>{const url=onlinePreview&&options.url.startsWith(cloudUrl+'/')?options.url.slice(cloudUrl.length):options.url;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),options.timeout||8000);try{const r=await fetch(url,{method:options.method,headers:options.header,body:JSON.stringify(options.data),signal:controller.signal});options.success({statusCode:r.status,data:await r.json()});}catch(e){options.fail(e);}finally{clearTimeout(timer);}},
 showModal:options=>{
  if(modalActive){options.fail?.();return;}modalActive=true;
  const dialog=document.getElementById('modal'),form=document.getElementById('modal-form'),field=document.getElementById('modal-input');
  document.getElementById('modal-title').textContent=options.title||'提示';document.getElementById('modal-content').textContent=options.content||'';
  field.hidden=!options.editable;field.value='';field.placeholder=options.placeholderText||'';document.getElementById('modal-cancel').hidden=options.showCancel===false;
  let settled=false;const finish=confirm=>{if(settled)return;settled=true;modalActive=false;dialog.close();options.success?.({confirm,cancel:!confirm,content:field.value});};
  form.onsubmit=e=>{e.preventDefault();finish(e.submitter.value==='confirm');};dialog.oncancel=e=>{e.preventDefault();finish(false);};dialog.showModal();if(options.editable)field.focus();
 },
 setClipboardData:async({data})=>{try{await navigator.clipboard.writeText(data);}catch{window.wx.showModal({title:'房间号',content:data,showCancel:false});}}
};
require('../game');

require('../src/role-images').prefetchRoomArt();
