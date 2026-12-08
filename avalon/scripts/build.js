const fs=require('fs'),path=require('path');
const esbuild=require('esbuild');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
process.chdir(root);
const output=path.join(root,'build','web');
const configured=process.env.AVALON_API_URL ?? 'https://avalon-website-api.pages.dev/realtime';
let endpoint='';
if(configured){
 const url=new URL(configured);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('AVALON_API_URL 需要填写 HTTPS 服务地址');
 endpoint=url.href.replace(/\/+$/,'');
}
(async()=>{const result=await esbuild.build({entryPoints:['server/browser-entry.js'],bundle:true,write:false,platform:'browser',format:'iife',target:'es2020',minify:true});
const scriptName='avalon.'+createHash('sha256').update(result.outputFiles[0].contents).digest('hex').slice(0,12)+'.js';
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>阿瓦隆 · 联机测试</title><link rel="preload" href="./assets/cards/homepage.jpg" as="image" media="(max-width: 599px), (max-height: 599px)"><link rel="preload" href="./assets/cards/homepage-tablet.webp" as="image" media="(min-width: 600px) and (min-height: 600px)"><style>
@font-face{font-family:AvalonHand;src:url("./assets/fonts/AvalonHand.woff2") format('woff2'),url("./assets/fonts/AvalonHand.ttf") format('truetype');font-weight:100 900;font-display:swap}*{box-sizing:border-box}html,body{margin:0;background:#e6eae3;color:#17211d;font-family:AvalonHand,sans-serif}body{display:flex;justify-content:center;height:100dvh;overflow:hidden}canvas{display:block;background:#f8f7f2;touch-action:none;box-shadow:0 0 50px #17211d16}dialog{width:min(350px,90vw);border:0;border-radius:20px;background:#faf9f5;padding:24px;box-shadow:0 30px 80px #0004}dialog::backdrop{background:#0c141180;backdrop-filter:blur(3px)}h2{font-size:19px;margin:0 0 16px}p{font-size:13px;line-height:1.7;color:#758078}input{width:100%;padding:13px;border:1px solid #d4d7d1;border-radius:12px;font:inherit;margin:5px 0 18px}footer{display:flex;gap:9px}button{flex:1;border:1px solid #d4d6d0;background:white;padding:13px;border-radius:12px;font:600 16px AvalonHand,sans-serif;color:#26312c;cursor:pointer}button[value=confirm]{background:#1f5544;border-color:#1f5544;color:white}[hidden]{display:none!important}
</style></head><body><canvas id="game" aria-label="阿瓦隆联机游戏"></canvas><dialog id="modal"><form id="modal-form"><h2 id="modal-title"></h2><p id="modal-content"></p><input id="modal-input" autocomplete="off"><footer><button id="modal-cancel" value="cancel" type="submit">取消</button><button value="confirm" type="submit">确认</button></footer></form></dialog><script>window.__avalonApiUrl=${JSON.stringify(endpoint)};</script><script src="./${scriptName}"></script></body></html>`;
fs.rmSync(output,{recursive:true,force:true});
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'index.html'),html);
fs.writeFileSync(path.join(output,'avalon.js'),result.outputFiles[0].contents);
fs.writeFileSync(path.join(output,scriptName),result.outputFiles[0].contents);
fs.cpSync('assets',path.join(output,'assets'),{recursive:true});
console.log('网页已构建到 '+output);
})().catch(error=>{console.error(error);process.exitCode=1;});

