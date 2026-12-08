const {RoomSocket}=require('./room-socket');
const cloudUrl='https://express-korh-353909-13-1540716693.sh.run.tcloudbase.com';
const cloudContainer={env:'prod-d9g10nhmz56fbee84',service:'express-korh'};
const previousCloudUrl='https://express-daui-353744-13-1540509727.sh.run.tcloudbase.com';
const storageVersion='cloud-v3';
const loopback=/^https?:\/\/(?:localhost|127(?:\.\d+){3}|\[::1\])(?=[:/]|$)/i;

class Network {
 constructor(wx,onState,onError){
  this.wx=wx;this.onState=onState;this.onError=onError;
  this.defaultUrl=wx.defaultServerUrl||cloudUrl;
  const wechat=typeof GameGlobal!=='undefined'&&!wx.defaultServerUrl;
  this.container=wechat?cloudContainer:null;
  this.onDevice=wechat&&wx.getDeviceInfo?.()?.platform!=='devtools';
  let address=wx.getStorageSync('avalonServer');
  if(wechat||wx.defaultServerUrl===cloudUrl){
   const previous=wx.getStorageSync('avalonEndpointVersion');
   const needsMigration=previous!==storageVersion;
   const oldLoopback=wechat&&loopback.test(address||'')&&(this.onDevice||needsMigration&&previous!=='cloud-v2');
   const oldCloud=needsMigration&&(!address||address.replace(/\/+$/,'')===previousCloudUrl);
   if(oldLoopback||oldCloud){
    address='';
    wx.removeStorageSync('avalonServer');
    wx.removeStorageSync('avalonToken');
    wx.removeStorageSync('avalonRoom');
   }
   if(needsMigration)wx.setStorageSync('avalonEndpointVersion',storageVersion);
  }
  this.url=address||this.defaultUrl;
  this.token=wx.getStorageSync('avalonToken')||'';this.code=wx.getStorageSync('avalonRoom')||'';
  this.socket=new RoomSocket(this);
  this.busy=false;this.entering=false;this.timer=null;this.state=null;this.endpointVersion=0;
 }

 get usesCloudContainer(){return !!this.container&&this.url===this.defaultUrl;}

 setEndpoint(value){
  const address=value.trim().replace(/\/+$/,'');
  if(address&&!/^https?:\/\/[^/\s?#]+(?:\/[^\s?#]*)?$/i.test(address))throw Error('请输入有效的 HTTP 或 HTTPS 联机地址');
  if(this.onDevice&&loopback.test(address))throw Error('手机无法访问电脑的本机地址，请留空使用默认在线服务');
  const url=address||this.defaultUrl;
  if(url!==this.url)this.clearSession();
  if(address)this.wx.setStorageSync('avalonServer',url);
  else this.wx.removeStorageSync('avalonServer');
  if(url===this.url)return;
  this.endpointVersion++;this.url=url;
 }

 clearSession(){
  const wasInRoom=!!this.state;
  this.stop();this.token='';this.code='';this.state=null;
  this.wx.removeStorageSync('avalonToken');this.wx.removeStorageSync('avalonRoom');
  if(wasInRoom)this.onState({left:true});
 }

 async checkHealth(){
  const result=await this.sendRequest('/health','GET');
  if(!result||result.ok!==true)throw Error('该地址没有返回阿瓦隆联机服务状态');
 }

 async request(path,data){const version=this.endpointVersion;if(['poll','command'].includes(path)){const pending=this.socket.request(path,data);if(pending){try{return await pending;}catch(error){if(error.code!=='WS_FALLBACK')throw error;if(version!==this.endpointVersion)throw Error('联机地址已更改，请重试');}}}return this.sendRequest('/api/'+path,'POST',data);}

 sendRequest(path,method,data){
  const version=this.endpointVersion;
  const token=this.token;
  const header=method==='POST'?{'content-type':'application/json',Authorization:'Bearer '+token}:{};
  const throughCloud=this.usesCloudContainer;
  return new Promise((resolve,reject)=>{
   const current=()=>{
    if(version===this.endpointVersion)return true;
    reject(Error('联机地址已更改，请重试'));
    return false;
   };
   const success=r=>{
    if(!current())return;
    if(r.statusCode===401&&method==='POST'&&(!throughCloud||r.data?.error==='登录已过期')){
     if(this.token===token){
      if(this.wx.withSessionLock&&this.wx.getStorageSync('avalonToken')!==token){
       this.stop();this.token='';this.code='';this.state=null;
      }else this.clearSession();
     }
     const error=Error('会话失效，请重新进入房间');
     error.code='ESESSION';reject(error);
    }else if(throughCloud&&(r.statusCode===401||r.statusCode===403)){
     reject(Error('微信云托管未授权，请检查该小游戏的云环境授权'));
    }else if(r.statusCode!==200)reject(Error(r.data?.error||`联机服务返回 HTTP ${r.statusCode}`));
    else resolve(r.data);
   };
   const fail=error=>{
    if(!current())return;
    const detail=error?.errMsg||error?.message||'';
    const timedOut=error?.name==='AbortError'||Number(error?.errCode)===102002||/timeout|timed out|超时/i.test(detail);
    const reason=timedOut?(throughCloud?'微信云托管请求超时，请稍后重试':'联机请求超时，请检查网络和服务地址'):
     throughCloud?'微信云托管连接失败，请检查小游戏的云环境授权和服务配置':
     /domain list|合法域名/i.test(detail)?'微信拦截了请求，请检查当前 AppID 的 request 合法域名':
     /ssl|tls|certificate/i.test(detail)?'联机服务证书校验失败，请检查 HTTPS 地址':
     '无法连接联机服务，请检查网络和服务地址';
    const failure=Error(reason);
    if(timedOut)failure.code='ETIMEDOUT';
    reject(failure);
   };
   const options={method,data,header,timeout:8000};
   if(!throughCloud){
    this.wx.request({...options,url:this.url+path,success,fail});
    return;
   }
   const cloud=this.wx.cloud;
   if(typeof cloud?.init!=='function'||typeof cloud?.callContainer!=='function'){
    reject(Error('当前微信环境不支持云托管调用，请更新微信后重试'));
    return;
   }
   if(!this.cloudInit){
    this.cloudInit=Promise.resolve().then(()=>cloud.init({})).catch(error=>{
     this.cloudInit=null;
     throw error;
    });
   }
   this.cloudInit.then(()=>{
    if(!current())return;
    const {env,service}=this.container;
    return cloud.callContainer({...options,path,config:{env},header:{...header,'X-WX-SERVICE':service}})
     .then(success);
   }).catch(fail);
  });
 }
 async login(){
  if(this.token&&!this.wx.withSessionLock)return;
  const version=this.endpointVersion;
  const login=()=>{
   if(version!==this.endpointVersion)throw Error('联机地址已更改，请重试');
   if(this.wx.withSessionLock){
    const sharedToken=this.wx.getStorageSync('avalonToken')||'';
    if(sharedToken!==this.token){
     this.stop();
     this.token=sharedToken;
     this.state=null;
     this.code=this.wx.getStorageSync('avalonRoom')||'';
    }
   }
   return this.issueSession();
  };
  return this.wx.withSessionLock?this.wx.withSessionLock(login):login();
 }
 async issueSession(){
  if(this.token)return;
  const version=this.endpointVersion;
  let result;
  try{result=await this.request('session',{});}
  catch(error){
   if(error.code!=='ETIMEDOUT'||version!==this.endpointVersion)throw error;
   result=await this.request('session',{});
  }
  this.token=result.token;this.wx.setStorageSync('avalonToken',this.token);
 }
 accept(state){if(!state.left&&this.state&&state.code===this.state.code&&state.revision<this.state.revision)return this.state;if(state.left){this.code='';this.state=null;this.wx.removeStorageSync('avalonRoom');this.stop();}else{this.code=state.code;this.state=state;this.wx.setStorageSync('avalonRoom',this.code);}this.onState(state);return state;}
 async enter(kind,data){
  if(this.entering)throw Error('正在进入房间，请稍候');
  this.entering=true;
  try{
   await this.login();
   let state;
   try{state=await this.request(kind,data);}
   catch(error){
    if(error.code!=='ESESSION')throw error;
    // The server rejects expired sessions before creating or joining a room.
    await this.login();
    state=await this.request(kind,data);
   }
   this.accept(state);this.watch();return state;
  }finally{this.entering=false;}
 }
 async command(command,payload={}){
  if(this.busy)throw Error('上一操作尚未完成');if(!this.state)throw Error('尚未进入房间');this.busy=true;
  const actionStage=this.state.actionStage;
  const requestId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  try{for(let attempt=0;attempt<3;attempt++){if(attempt){this.accept(await this.request('poll',{code:this.code}));if(actionStage&&this.state.actionStage!==actionStage)throw Error('操作阶段已结束，请查看最新状态');}try{return this.accept(await this.request('command',{code:this.code,command,payload,requestId,revision:this.state.revision,actionStage:this.state.actionStage}));}catch(error){if(error.message!=='房间状态已更新，请重试'||attempt===2)throw error;}}}finally{this.busy=false;}
 }
 watch(){this.stop();const generation=this.generation;const poll=async()=>{try{if(!this.busy&&this.code&&!this.socket.tick()){const state=await this.request('poll',{code:this.code});if(generation===this.generation)this.accept(state);}}catch(e){if(generation===this.generation)this.onError(e);}finally{if(this.code&&generation===this.generation)this.timer=setTimeout(poll,this.state&&this.state.resultUntil?Math.max(50,Math.min(1500,this.state.resultUntil-Date.now()+25)):1500);}};this.timer=setTimeout(poll,this.state&&this.state.resultUntil?Math.max(50,Math.min(1500,this.state.resultUntil-Date.now()+25)):1500);}
 async resume(){
  if(!this.code||!this.token)return false;
  try{
   const state=this.accept(await this.request('poll',{code:this.code}));
   if(state.left)return false;
   this.watch();
   return true;
  }catch(error){
   if(/^(房间不存在|你不在此房间)$/.test(error.message))this.accept({left:true});
   throw error;
  }
 }
 stop(){this.socket?.close();this.generation=(this.generation||0)+1;if(this.timer)clearTimeout(this.timer);this.timer=null;}
}
module.exports={Network,cloudUrl};
