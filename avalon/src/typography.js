let family='sans-serif';
function initTypography(refresh){
 if(typeof wx!=='undefined'&&wx.loadFont){try{family=wx.loadFont('assets/fonts/AvalonHand.ttf')||'sans-serif';}catch(error){console.warn('自定义字体加载失败，使用系统字体',error);}}
 if(typeof document!=='undefined'&&document.fonts)document.fonts.load('16px AvalonHand').then(refresh).catch(()=>{});
}
function fontFamily(){return family==='sans-serif'?family:`"${family}", sans-serif`;}
module.exports={initTypography,fontFamily};
