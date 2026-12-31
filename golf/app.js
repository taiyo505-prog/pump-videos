// SHOTLINE：ゴルフの動画にボールの軌道（トレーサー）を重ねるアプリ。データはすべて端末の中（localStorage）に保存する。
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function load(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast('保存できなかった（容量がいっぱいかも）');return false}}
var tt;function toast(m){var t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},2200)}
var Cap=window.Capacitor,native=!!(Cap&&Cap.isNativePlatform&&Cap.isNativePlatform());
function haptic(){try{if(native&&Cap.Plugins.Haptics)Cap.Plugins.Haptics.impact({style:'LIGHT'})}catch(e){}}
function pro(){return !!(window.SL_PRO&&SL_PRO.active)}
function clamp(v,a,b){return v<a?a:v>b?b:v}

var CLUBS=['ドライバー','3W','5W','7W','UT','4I','5I','6I','7I','8I','9I','PW','AW','SW'];
var RESULTS=['フェアウェイ','グリーン','左','右','ラフ','バンカー','OB','池'];
var SHAPES=[['ストレート',0],['ドロー',35],['フック',75],['フェード',-35],['スライス',-75]];
var COLORS=[['#FF3B30','レッド',1],['#FFC93C','ゴールド'],['#2E9BFF','ブルー'],['#2BD47D','グリーン'],['#FF4FA3','ピンク'],['#FFFFFF','ホワイト'],['#FF8A00','オレンジ'],['#A66BFF','パープル']];
var STYLES=[['glow','光る',1],['solid','ふつう',1],['thick','太い'],['dash','点線']];

// ---------- タブ ----------
var cur='tracer';
function show(v){cur=v;document.querySelectorAll('.view').forEach(function(s){s.classList.toggle('on',s.id==='v-'+v)});
 document.querySelectorAll('nav button').forEach(function(b){b.classList.toggle('on',b.dataset.v===v)});
 if(v!=='tracer'&&V&&!V.paused)V.pause();
 if(v==='log')renderLog();if(v==='cmp')renderCmp();if(v==='score')renderRounds();if(v==='pro')SL_PRO.render($('probody'));
 window.scrollTo(0,0)}
document.querySelectorAll('nav button').forEach(function(b){b.onclick=function(){show(b.dataset.v)}});
$('probtn').onclick=function(){show('pro')};
function proBtn(){var b=$('probtn');b.classList.toggle('on',pro());b.textContent=pro()?'PRO ✓':'PRO'}
document.addEventListener('sl:pro',function(){proBtn();buildChips();if(cur==='pro')SL_PRO.render($('probody'));if(cur==='log')renderLog();if(cur==='cmp')renderCmp()});

// ---------- トレーサー ----------
var cv=$('cv'),dctx=cv.getContext('2d'),ex=document.createElement('canvas'),ectx=ex.getContext('2d'),ctx=dctx,V=null,W=0,H=0;
var S,step=1,dragging=null,exporting=false,rates=[1,.5,.25],ri=0;
function fresh(){var u=load('sl-unit','y');S={blob:null,impact:null,p0:null,p1:null,h:55,c:0,ft:4,color:'#FF3B30',style:'glow',club:load('sl-lastclub','7I'),carry:'',unit:u,result:'',shape:'ストレート',info:true,saved:null}}
fresh();

function openVideo(src,blob){
 if(V){V.pause();V.removeAttribute('src');V.load();V.remove()}
 fresh();S.blob=blob;
 V=document.createElement('video');V.setAttribute('playsinline','');V.setAttribute('webkit-playsinline','');V.preload='auto';
 $('vw').insertBefore(V,cv);
 V.addEventListener('loadedmetadata',function(){
  var vw=V.videoWidth||720,vh=V.videoHeight||1280,k=Math.min(1,1280/Math.max(vw,vh));
  W=cv.width=Math.round(vw*k/2)*2;H=cv.height=Math.round(vh*k/2)*2;ex.width=W;ex.height=H;
  $('pick').classList.add('hidden');$('edit').classList.remove('hidden');setStep(1);
  try{V.currentTime=0.01}catch(e){}
 });
 V.addEventListener('error',function(){toast('この動画は開けなかった');closeVideo()});
 V.addEventListener('ended',function(){$('b-play').textContent='▶'});
 V.src=src;V.load();
}
function closeVideo(){if(V){V.pause();V.remove();V=null}$('edit').classList.add('hidden');$('pick').classList.remove('hidden')}
function pickFile(inp){inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f)return;openVideo(URL.createObjectURL(f),f);inp.value=''};inp.click()}
$('b-cam').onclick=function(){pickFile($('f-cam'))};
$('b-lib').onclick=function(){pickFile($('f-lib'))};
$('b-demo').onclick=function(){fetch('demo.mp4').then(function(r){return r.blob()}).then(function(b){openVideo(URL.createObjectURL(b),b)}).catch(function(){toast('サンプルを読み込めなかった')})};
$('b-close').onclick=closeVideo;

function setStep(n){step=n;for(var i=1;i<=4;i++)$('s'+i).classList.toggle('hidden',i!==n);
 document.querySelectorAll('.steps b').forEach(function(b,i){b.classList.toggle('on',i<n)});
 $('hint').textContent=n===1?'打つ前のボールをタップ':n===3?'ボールが落ちた所をタップ':'';
 if(n===1||n===3){var st=$('stage').getBoundingClientRect(),hd=document.querySelector('header').offsetHeight;if(st.top<hd||st.bottom>innerHeight)window.scrollBy({top:st.top-hd-8,behavior:'smooth'})}
 if(n===4)syncForm()}
document.querySelectorAll('[data-back]').forEach(function(b){b.onclick=function(){var n=+b.dataset.back;V.pause();if(n<=2)S.p1=null;if(n<=1){S.p0=null;S.impact=null;V.currentTime=S.ref||0}else if(S.impact!=null)V.currentTime=S.impact;path=null;if(n>2)buildPath();setStep(n)}});

// 再生まわり
function dur(){return V&&isFinite(V.duration)?V.duration:0}
$('seek').oninput=function(){if(V&&dur()){V.pause();V.currentTime=this.value/1000*dur()}};
$('b-play').onclick=function(){if(!V)return;if(AG&&AG.v===V&&AG.ac.state!=='running')try{AG.ac.resume()}catch(e){}if(V.paused){if(V.ended)V.currentTime=0;V.play()}else V.pause()};
$('b-prev').onclick=function(){if(V){V.pause();V.currentTime=Math.max(0,V.currentTime-1/30)}};
$('b-next').onclick=function(){if(V){V.pause();V.currentTime=Math.min(dur(),V.currentTime+1/30)}};
$('b-back').onclick=function(){if(V){V.pause();V.currentTime=S.impact!=null?Math.max(0,S.impact-1.5):0}};
$('b-rate').onclick=function(){ri=(ri+1)%rates.length;if(V)V.playbackRate=rates[ri];this.textContent=rates[ri]+'x'};
$('b-here').onclick=function(){if(!V)return;V.pause();impactAt(V.currentTime,false)};
function impactAt(t,auto){S.impact=t;haptic();toast('インパクト：'+t.toFixed(2)+'秒'+(auto?'（ずれてたら直してね）':''));if(S.p1){buildPath();setStep(4);V.currentTime=Math.min(dur(),t+S.ft+0.2)}else{setStep(3);V.currentTime=Math.min(dur()-0.05,t+2)}}
$('b-auto').onclick=function(){
 if(!V||!S.p0)return;V.pause();busy('ボールが飛び出したコマをさがしてるよ…',null);
 var aud=S.blob&&S.blob.size<=SMALL?Promise.race([findImpact(S.blob),new Promise(function(r){setTimeout(function(){r(null)},12000)})]).catch(function(){return null}):Promise.resolve(null);
 aud.then(function(ta){return findLaunch(ta)}).then(function(t){busy(false);
  if(t==null){toast('見つけられなかった。コマ送りで合わせてね');V.currentTime=S.ref||0;return}
  V.currentTime=t;impactAt(t,true)}).catch(function(){busy(false);toast('見つけられなかった。コマ送りで合わせてね')});
};
// ボールがあるか（タップした場所の明るい点の数で見る）
function seekTo(t){return new Promise(function(res){var d=false;function f(){if(d)return;d=true;V.removeEventListener('seeked',f);requestAnimationFrame(function(){setTimeout(res,20)})}V.addEventListener('seeked',f);V.currentTime=clamp(t,0,dur());setTimeout(f,2000)})}
var BP=document.createElement('canvas'),BX=BP.getContext('2d');
function brightCount(thr){var R=Math.max(6,Math.round(W*0.02)),cx=Math.round(S.p0.x*W),cy=Math.round(S.p0.y*H);BP.width=BP.height=R*2;
 BX.drawImage(V,(cx-R)*V.videoWidth/W,(cy-R)*V.videoHeight/H,R*2*V.videoWidth/W,R*2*V.videoHeight/H,0,0,R*2,R*2);
 var d=BX.getImageData(0,0,R*2,R*2).data,mx=0,n=0,i,l;for(i=0;i<d.length;i+=4){l=0.3*d[i]+0.59*d[i+1]+0.11*d[i+2];if(l>mx)mx=l;if(thr!=null&&l>thr)n++}return thr==null?mx:n}
function ballRef(){var mx=brightCount(null);S.thr=Math.max(140,mx-35);S.refN=brightCount(S.thr)}
function present(t){return seekTo(t).then(function(){return brightCount(S.thr)>=Math.max(2,S.refN*0.35)})}
// 打球音の時刻（あれば）のまわりで、ボールがあるコマ→ないコマの境目を二分探索する
function findLaunch(ta){
 var lo,hi,ref=S.ref||0;
 function search(){if(hi-lo<=1/40)return Promise.resolve(Math.max(ref,hi-1/60));var m=(lo+hi)/2;return present(m).then(function(p){if(p)lo=m;else hi=m;return search()})}
 function full(){lo=ref;hi=dur()-0.05;return present(lo).then(function(p){if(!p)return null;return present(hi).then(function(q){return q?null:search()})})}
 if(!S.refN)return ta;
 if(ta==null)return full();
 lo=Math.max(ref,ta-0.35);hi=Math.min(dur()-0.05,ta+0.35);
 return present(lo).then(function(p){return p?present(hi).then(function(q){return q?ta:search()}):ta});
}
var SMALL=40e6;
function findImpact(blob){
 if(blob.size>SMALL)return Promise.resolve(null);
 var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return Promise.resolve(null);
 return blob.arrayBuffer().then(function(ab){var ac=new AC();
  return new Promise(function(res,rej){var p=ac.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)}).then(function(buf){
   var sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels,win=Math.max(1,Math.round(sr*0.004)),m=Math.floor(n/win),e=new Float32Array(m),i,j,k;
   var d0=buf.getChannelData(0),d1=ch>1?buf.getChannelData(1):null;
   for(k=0;k<m;k++){var mx=0;for(j=k*win,i=j+win;j<i;j++){var v=Math.abs(d0[j]);if(d1){var w=Math.abs(d1[j]);if(w>v)v=w}if(v>mx)mx=v}e[k]=mx}
   var best=-1,bk=-1,start=Math.ceil(0.15/0.004),back=60,sum=0;
   for(k=0;k<m;k++){if(k>=back)sum-=e[k-back];if(k>=start&&k>=back){var base=sum/back,sc=e[k]-base*1.5;if(sc>best){best=sc;bk=k}}sum+=e[k]}
   try{ac.close()}catch(x){}
   if(bk<0||e[bk]<0.04)return null;
   return bk*win/sr;
  })})
}

// 軌道の形
var path=null;
function buildPath(){
 if(!S.p0||!S.p1){path=null;return}
 var sx=S.p0.x*W,sy=S.p0.y*H,ex=S.p1.x*W,ey=S.p1.y*H,d=Math.hypot(ex-sx,ey-sy);
 var hh=(S.h/100)*(0.22*H+0.9*d)+H*0.04,lat=(S.c/100)*0.38*W;
 var top=Math.min(sy,ey);
 var p1x=sx+(ex-sx)*0.12+lat*0.55,p1y=top-hh*1.15,p2x=ex+lat,p2y=ey-hh*0.75;
 var pts=[],len=[0],N=140;
 for(var i=0;i<=N;i++){var t=i/N,u=1-t,x=u*u*u*sx+3*u*u*t*p1x+3*u*t*t*p2x+t*t*t*ex,y=u*u*u*sy+3*u*u*t*p1y+3*u*t*t*p2y+t*t*t*ey;pts.push([x,y]);if(i)len.push(len[i-1]+Math.hypot(x-pts[i-1][0],y-pts[i-1][1]))}
 path={pts:pts,len:len,total:len[N]};
}
function ease(t){return 1-Math.pow(1-t,2.3)}
function strokePath(frac,alpha,editing){
 if(!path)return null;var L=path.total*clamp(frac,0,1),p=path.pts,l=path.len,i,head=p[0];
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);
 for(i=1;i<p.length;i++){if(l[i]>=L){var r=(L-l[i-1])/((l[i]-l[i-1])||1);head=[p[i-1][0]+(p[i][0]-p[i-1][0])*r,p[i-1][1]+(p[i][1]-p[i-1][1])*r];ctx.lineTo(head[0],head[1]);break}ctx.lineTo(p[i][0],p[i][1]);head=p[i]}
 var lw=Math.max(3,W/170),st=editing?'solid':S.style;
 if(st==='thick')lw*=1.9;
 if(st==='dash')ctx.setLineDash([lw*2.2,lw*2]);
 if(st==='glow'){ctx.shadowColor=S.color;ctx.shadowBlur=lw*3.2}
 ctx.strokeStyle=S.color;ctx.lineWidth=lw;ctx.stroke();
 if(st==='glow'){ctx.shadowBlur=0;ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=lw*0.35;ctx.stroke()}
 ctx.restore();return head}
function dot(x,y,r,fill,ring){ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=fill;ctx.fill();if(ring){ctx.lineWidth=Math.max(2,W/300);ctx.strokeStyle=ring;ctx.stroke()}}
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function infoBox(){
 if(!S.info||!S.club)return;var s=W/720,x=24*s,y=H-150*s,carry=S.carry?('CARRY '+S.carry+(S.unit==='m'?'m':'y')):'';
 ctx.save();ctx.font='900 '+Math.round(40*s)+'px -apple-system,sans-serif';
 var w=Math.max(ctx.measureText(S.club).width,(function(){ctx.font='800 '+Math.round(26*s)+'px -apple-system,sans-serif';return ctx.measureText(carry+(S.result?'  '+S.result:'')).width})())+40*s;
 rr(x,y,w,(carry||S.result?112:70)*s,16*s);ctx.fillStyle='rgba(0,0,0,.55)';ctx.fill();
 ctx.fillStyle=S.color;ctx.fillRect(x,y+14*s,6*s,(carry||S.result?84:42)*s);
 ctx.fillStyle='#fff';ctx.font='900 '+Math.round(40*s)+'px -apple-system,sans-serif';ctx.textBaseline='top';ctx.fillText(S.club,x+22*s,y+14*s);
 if(carry||S.result){ctx.font='800 '+Math.round(26*s)+'px -apple-system,sans-serif';ctx.fillStyle='#EAF5EE';ctx.fillText(carry+(S.result?(carry?'  ':'')+S.result:''),x+22*s,y+66*s)}
 ctx.restore()}
function watermark(){if(pro())return;var s=W/720;ctx.save();ctx.font='900 '+Math.round(26*s)+'px -apple-system,sans-serif';ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillStyle='rgba(255,255,255,.75)';ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=6*s;ctx.fillText('SHOTLINE',W-22*s,H-22*s);ctx.restore()}
function draw(){
 requestAnimationFrame(draw);
 if(!V||!W||cur!=='tracer')return;
 if(exporting){ctx=ectx;try{ctx.drawImage(V,0,0,W,H)}catch(e){}}else{ctx=dctx;ctx.clearRect(0,0,W,H)}
 var t=V.currentTime,d=dur();
 if(!exporting&&d){$('seek').value=Math.round(t/d*1000);$('tm').textContent=t.toFixed(2)+' / '+d.toFixed(2);$('b-play').textContent=V.paused?'▶':'⏸'}
 var r=Math.max(7,W/70),editing=step===4&&V.paused&&!exporting;
 if(path&&S.impact!=null){
  if(editing)strokePath(1,0.45,true);
  if(t>=S.impact-0.0001){var tau=clamp((t-S.impact)/S.ft,0,1),h=strokePath(ease(tau),1,false);if(h&&tau<1&&!editing)dot(h[0],h[1],r*0.55,'#fff')}
  if(!editing&&t>=S.impact)infoBox();
 }
 if(!exporting&&V.paused&&step>=1){if(S.p0)dot(S.p0.x*W,S.p0.y*H,r,'rgba(43,212,125,.35)','#2BD47D');if(S.p1)dot(S.p1.x*W,S.p1.y*H,r,'rgba(255,59,48,.35)','#FF3B30')}
 if(editing&&S.info)infoBox();
 if(exporting||editing)watermark();
 ctx=dctx;
}
requestAnimationFrame(draw);

// タップ・ドラッグ
function cpos(e){var b=cv.getBoundingClientRect();return{x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height,k:W/b.width}}
function snap(p){ // タップの近くの白いボールに吸いつく
 try{var o=document.createElement('canvas'),R=Math.round(W*0.035),cx=Math.round(p.x*W),cy=Math.round(p.y*H);o.width=o.height=R*2;var c=o.getContext('2d');var sx_=V.videoWidth/W,sy_=V.videoHeight/H;c.drawImage(V,(cx-R)*sx_,(cy-R)*sy_,R*2*sx_,R*2*sy_,0,0,R*2,R*2);
  var d=c.getImageData(0,0,R*2,R*2).data,mx=0,i,L=[];for(i=0;i<d.length;i+=4){var l=0.3*d[i]+0.59*d[i+1]+0.11*d[i+2];L.push(l);if(l>mx)mx=l}
  if(mx<175)return{x:p.x,y:p.y};var sx=0,sy=0,n=0;for(i=0;i<L.length;i++)if(L[i]>mx-28){sx+=i%(R*2);sy+=Math.floor(i/(R*2));n++}
  if(!n||n>R*R*1.2)return{x:p.x,y:p.y};return{x:(cx-R+sx/n)/W,y:(cy-R+sy/n)/H}}catch(e){return{x:p.x,y:p.y}}}
cv.addEventListener('pointerdown',function(e){if(!V||exporting)return;var p=cpos(e);
 if(step===1){V.pause();S.p0=snap(p);S.ref=V.currentTime;try{ballRef()}catch(x){S.refN=0}haptic();setStep(2);return}
 if(step===3){S.p1={x:p.x,y:p.y};haptic();buildPath();setStep(4);if(S.impact!=null)V.currentTime=Math.min(dur(),S.impact+S.ft+0.2);return}
 if(step===4){var hr=40*p.k,d0=Math.hypot((p.x-S.p0.x)*W,(p.y-S.p0.y)*H),d1=Math.hypot((p.x-S.p1.x)*W,(p.y-S.p1.y)*H);
  if(Math.min(d0,d1)<hr){V.pause();dragging=d0<d1?'p0':'p1';cv.setPointerCapture(e.pointerId);e.preventDefault()}}
});
cv.addEventListener('pointermove',function(e){if(!dragging)return;var p=cpos(e);S[dragging]={x:clamp(p.x,0,1),y:clamp(p.y,0,1)};buildPath()});
function endDrag(){if(dragging){dragging=null;haptic()}}
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);

// ④ の入力
function chipRow(el,items,cur,onPick,lockFn){el.innerHTML='';items.forEach(function(it){var b=document.createElement('button');b.className='chip'+(it.v===cur?' on':'');b.textContent=it.t;b.onclick=function(){onPick(it.v)};el.appendChild(b)})}
function buildChips(){
 chipRow($('shapes'),SHAPES.map(function(s){return{t:s[0],v:s[0]}}),S.shape,function(v){S.shape=v;SHAPES.forEach(function(s){if(s[0]===v){S.c=s[1];$('r-c').value=s[1]}});buildPath();buildChips()});
 var ce=$('colors');ce.innerHTML='';COLORS.forEach(function(c){var b=document.createElement('button'),lock=!c[2]&&!pro();b.className='sw'+(S.color===c[0]?' on':'')+(lock?' lock':'');b.style.background=c[0];b.title=c[1];
  b.onclick=function(){if(lock){toast(c[1]+'は PRO で使えるよ');show('pro');return}S.color=c[0];buildChips()};ce.appendChild(b)});
 var se=$('styles');se.innerHTML='';STYLES.forEach(function(s){var b=document.createElement('button'),lock=!s[2]&&!pro();b.className='chip'+(S.style===s[0]?' on':'');b.textContent=(lock?'🔒':'')+s[1];
  b.onclick=function(){if(lock){toast('「'+s[1]+'」は PRO で使えるよ');show('pro');return}S.style=s[0];buildChips()};se.appendChild(b)});
 chipRow($('results'),RESULTS.map(function(r){return{t:r,v:r}}),S.result,function(v){S.result=S.result===v?'':v;buildChips()});
 if(!pro()){if(!COLORS.some(function(c){return c[0]===S.color&&c[2]}))S.color='#FF3B30';if(!STYLES.some(function(s){return s[0]===S.style&&s[2]}))S.style='glow'}
}
(function(){var c=$('club');CLUBS.forEach(function(k){var o=document.createElement('option');o.value=o.textContent=k;c.appendChild(o)})})();
function syncForm(){$('r-h').value=S.h;$('r-c').value=S.c;$('r-t').value=Math.round(S.ft*10);$('flt').textContent=S.ft.toFixed(1);$('club').value=S.club;$('carry').value=S.carry;$('unit').value=S.unit;$('showinfo').checked=S.info;buildChips()}
$('r-h').oninput=function(){S.h=+this.value;buildPath()};
$('r-c').oninput=function(){S.c=+this.value;S.shape='';buildPath();buildChips()};
$('r-t').oninput=function(){S.ft=this.value/10;$('flt').textContent=S.ft.toFixed(1)};
$('club').onchange=function(){S.club=this.value;save('sl-lastclub',S.club)};
$('carry').oninput=function(){S.carry=this.value.replace(/[^0-9]/g,'').slice(0,3)};
$('unit').onchange=function(){S.unit=this.value;save('sl-unit',S.unit)};
$('showinfo').onchange=function(){S.info=this.checked};
$('b-prev2').onclick=function(){if(!V)return;V.currentTime=Math.max(0,S.impact-1.2);V.playbackRate=rates[ri];V.play()};

// 記録
function thumb(){var o=document.createElement('canvas'),k=200/Math.max(W,H);o.width=Math.round(W*k);o.height=Math.round(H*k);
 ctx=ectx;ctx.drawImage(V,0,0,W,H);strokePath(1,1,false);ctx=dctx;o.getContext('2d').drawImage(ex,0,0,o.width,o.height);return o.toDataURL('image/jpeg',0.6)}
function saveShot(quiet){
 var shots=load('sl-shots',[]);
 if(S.saved){var s=shots.find(function(x){return x.id===S.saved});if(s){Object.assign(s,{club:S.club,carry:+S.carry||0,unit:S.unit,result:S.result,shape:S.shape||shapeName(),thumb:thumb()});save('sl-shots',shots);if(!quiet)toast('記録を更新したよ');return true}}
 if(!pro()&&shots.length>=10){toast('無料は10ショットまで。PRO なら無制限');show('pro');return false}
 var id=Date.now().toString(36);shots.unshift({id:id,ts:Date.now(),club:S.club,carry:+S.carry||0,unit:S.unit,result:S.result,shape:S.shape||shapeName(),thumb:thumb()});
 if(save('sl-shots',shots)){S.saved=id;if(!quiet)toast('記録に保存したよ');return true}return false}
function shapeName(){var c=S.c;return c>55?'フック':c>15?'ドロー':c<-55?'スライス':c<-15?'フェード':'ストレート'}
$('b-save').onclick=function(){saveShot(false)};

// 動画の書き出し
function busyCancel(f){var c=$('busycancel');c.classList.toggle('hidden',!f);c.onclick=f}
function busy(m,p,sub){var b=$('busy');if(m===false){b.classList.remove('on');busyCancel(null);return}b.classList.add('on');$('busymsg').textContent=m;$('busybar').parentNode.style.display=p==null?'none':'';$('busybar').style.width=(p||0)*100+'%';$('busysub').textContent=sub||''}
var AG=null;
function audioGraph(){if(AG)return AG;var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 try{var ac=new AC(),src=ac.createMediaElementSource(V),dest=ac.createMediaStreamDestination();src.connect(ac.destination);src.connect(dest);AG={ac:ac,dest:dest,v:V,src:src};return AG}catch(e){return null}}
function pickMime(){var c=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'];for(var i=0;i<c.length;i++)if(MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(c[i]))return c[i];return ''}
$('b-export').onclick=function(){
 if(!V||S.impact==null||!path)return;
 if(!window.MediaRecorder||!ex.captureStream){exportImage();return}
 if(AG&&AG.v!==V)AG=null;var ag=audioGraph();if(ag&&ag.ac.state==='suspended')ag.ac.resume();
 var a=Math.max(0,S.impact-1.5),b=Math.min(dur(),S.impact+S.ft+1.5),mime=pickMime(),chunks=[],stream=ex.captureStream(30);
 if(ag){var at=ag.dest.stream.getAudioTracks()[0];if(at)stream.addTrack(at)}
 var rec;try{rec=mime?new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8e6}):new MediaRecorder(stream)}catch(e){exportImage();return}
 rec.ondataavailable=function(ev){if(ev.data&&ev.data.size)chunks.push(ev.data)};
 V.pause();V.playbackRate=1;busy('動画を作ってるよ…',0,'この画面のまま待ってね');$('busy').insertBefore(ex,$('busymsg'));
 var done=false;
 rec.onstop=function(){exporting=false;if(ex.parentNode)ex.parentNode.removeChild(ex);V.playbackRate=rates[ri];var type=(rec.mimeType||mime||'video/mp4').split(';')[0],blob=new Blob(chunks,{type:type});
  busy(false);if(!blob.size){toast('動画を作れなかった');return}
  saveShot(true);shareFile(blob,'shotline-'+Date.now()+(type.indexOf('mp4')>=0?'.mp4':'.webm'))};
 function go(){exporting=true;rec.start(250);V.play().catch(function(){});(function tick(){if(done)return;var t=V.currentTime;busy('動画を作ってるよ…',clamp((t-a)/(b-a),0,1),'この画面のまま待ってね');
  if(t>=b-0.02||V.ended){done=true;V.pause();setTimeout(function(){rec.stop()},350);return}requestAnimationFrame(tick)})()}
 V.addEventListener('seeked',function once(){V.removeEventListener('seeked',once);setTimeout(go,120)});V.currentTime=a;
};
function exportImage(){ // 動画を書き出せない端末では、軌道を描いた画像を保存する
 V.pause();V.currentTime=Math.min(dur(),S.impact+S.ft);V.addEventListener('seeked',function once(){V.removeEventListener('seeked',once);
  ctx=ectx;ctx.drawImage(V,0,0,W,H);strokePath(1,1,false);infoBox();watermark();ctx=dctx;ex.toBlob(function(b){saveShot(true);shareFile(b,'shotline-'+Date.now()+'.jpg')},'image/jpeg',0.92)})}
function shareFile(blob,name){
 var P=native&&Cap.Plugins;
 if(P&&P.Filesystem&&P.Share){var fr=new FileReader();fr.onload=function(){var b64=String(fr.result).split(',')[1];
  P.Filesystem.writeFile({path:name,data:b64,directory:'CACHE'}).then(function(r){return P.Share.share({title:'SHOTLINE',files:[r.uri]})}).then(function(){toast('保存・シェアできたよ')}).catch(function(e){if(!/cancel/i.test(String(e&&e.message)))toast('シェアできなかった')})};fr.readAsDataURL(blob);return}
 var file;try{file=new File([blob],name,{type:blob.type})}catch(e){}
 if(file&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:'SHOTLINE'}).catch(function(){});return}
 var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();toast('保存したよ');
}

// ---------- 記録タブ ----------
var logClub='';
function renderLog(){
 var shots=load('sl-shots',[]),by={};
 shots.forEach(function(s){(by[s.club]=by[s.club]||[]).push(s)});
 var clubs=CLUBS.filter(function(c){return by[c]});
 if(!shots.length){$('stats').innerHTML="<p class='sub'>まだ記録がないよ。トレーサーで動画を作ると、ここにたまっていく。</p>";$('shots').innerHTML='';$('logfilter').innerHTML='';return}
 var P=pro(),h="<table><tr><th class='l'>クラブ</th><th>回数</th><th>平均</th><th>最大</th><th>"+(P?'左 / 右':'左右 🔒')+'</th></tr>';
 clubs.forEach(function(c){var a=by[c],cs=a.filter(function(s){return s.carry>0}),u=(a[0].unit==='m'?'m':'y'),avg=cs.length?Math.round(cs.reduce(function(x,s){return x+s.carry},0)/cs.length):0,mx=cs.reduce(function(x,s){return Math.max(x,s.carry)},0);
  var L=a.filter(function(s){return s.result==='左'}).length,R=a.filter(function(s){return s.result==='右'}).length;
  h+="<tr><td class='l'><b>"+esc(c)+'</b></td><td>'+a.length+'</td><td>'+(avg?avg+u:'-')+'</td><td>'+(mx?mx+u:'-')+'</td><td>'+(P?Math.round(L/a.length*100)+'% / '+Math.round(R/a.length*100)+'%':'—')+'</td></tr>'});
 h+='</table>';
 if(P){var sh={};shots.forEach(function(s){if(s.shape)sh[s.shape]=(sh[s.shape]||0)+1});var top=Object.keys(sh).sort(function(a,b){return sh[b]-sh[a]})[0];if(top)h+="<p class='sub' style='margin-top:10px'>いちばん多い球筋：<b>"+esc(top)+'</b>（'+Math.round(sh[top]/shots.length*100)+'%）</p>'}
 else h+="<p class='sub' style='margin-top:10px'>🔒 左右のばらつき・球筋のクセは PRO で見られるよ</p>";
 if(!P)h+="<p class='sub'>記録 "+shots.length+' / 10（無料）</p>';
 $('stats').innerHTML=h;
 var f=$('logfilter');f.innerHTML='';[''].concat(clubs).forEach(function(c){var b=document.createElement('button');b.className='chip'+(c===logClub?' on':'');b.textContent=c||'すべて';b.onclick=function(){logClub=c;renderLog()};f.appendChild(b)});
 var list=shots.filter(function(s){return !logClub||s.club===logClub});
 $('shots').innerHTML=list.map(function(s){var d=new Date(s.ts);return "<div class='shot'><img src='"+esc(s.thumb)+"' alt=''><div class='m'><div class='t'>"+esc(s.club)+(s.carry?'　'+s.carry+(s.unit==='m'?'m':'y'):'')+"</div><div class='sub'>"+(d.getMonth()+1)+'/'+d.getDate()+' '+esc([s.shape,s.result].filter(Boolean).join('・'))+"</div></div><button class='x' data-id='"+esc(s.id)+"'>✕</button></div>"}).join('');
 $('shots').querySelectorAll('.x').forEach(function(b){b.onclick=function(){if(!confirm('この記録を消す？'))return;save('sl-shots',load('sl-shots',[]).filter(function(s){return s.id!==b.dataset.id}));renderLog()}});
}

// ---------- 比較タブ（PRO） ----------
var CV=[null,null],CI=[null,null];
function renderCmp(){
 var el=$('cmpbody');
 if(!pro()){el.innerHTML="<div class='lockbox'><div class='num'>🔒</div><p class='sub'>スイング比較は PRO の機能だよ。</p><button class='big' id='b-gopro'>PRO を見る</button></div>";$('b-gopro').onclick=function(){show('pro')};return}
 if(el.dataset.ready)return;el.dataset.ready='1';
 el.innerHTML="<div class='cmp'><div class='slot' id='sl0'><button class='btn'>＋ 動画A</button></div><div class='slot' id='sl1'><button class='btn'>＋ 動画B</button></div></div>"+
  "<p class='sub' id='cmpinfo' style='margin:8px 0'>2本えらぶと、打球音でインパクトを自動でそろえるよ。</p>"+
  "<div class='row'><button class='btn' id='c-play'>▶ 同時に再生</button><button class='btn' id='c-pause'>⏸</button></div>"+
  "<div class='row' style='margin-top:6px'><button class='btn' id='c-prev'>−1コマ</button><button class='btn' id='c-next'>+1コマ</button><button class='btn' id='c-rate'>0.5x</button></div>"+
  "<div class='row' style='margin-top:6px'><button class='btn' id='c-setA'>Aの今をインパクトに</button><button class='btn' id='c-setB'>Bの今をインパクトに</button></div>";
 var rate=.5;
 [0,1].forEach(function(i){var slot=$('sl'+i);slot.onclick=function(){if(CV[i])return;var inp=document.createElement('input');inp.type='file';inp.accept='video/*';inp.onchange=function(){var f=inp.files[0];if(!f)return;
  var v=document.createElement('video');v.setAttribute('playsinline','');v.muted=true;v.preload='auto';v.src=URL.createObjectURL(f);slot.innerHTML="<span class='lab'>"+(i?'B':'A')+'</span>';slot.appendChild(v);CV[i]=v;v.addEventListener('loadeddata',function(){v.currentTime=0.01});
  v.onclick=function(){if(!confirm('動画'+(i?'B':'A')+'を入れかえる？'))return;CV[i]=null;CI[i]=null;slot.innerHTML="<button class='btn'>＋ 動画"+(i?'B':'A')+'</button>'};
  findImpact(f).then(function(t){CI[i]=t;info()}).catch(function(){info()})};inp.click()}});
 function info(){$('cmpinfo').textContent='インパクト：A '+(CI[0]!=null?CI[0].toFixed(2)+'秒':'未設定')+' / B '+(CI[1]!=null?CI[1].toFixed(2)+'秒':'未設定')+'（ずれてたらコマ送りして「今をインパクトに」）'}
 function each(f){CV.forEach(function(v,i){if(v)f(v,i)})}
 $('c-play').onclick=function(){var n=0;each(function(v,i){v.pause();v.playbackRate=rate;v.currentTime=Math.max(0,(CI[i]||1.5)-1.5);n++});if(!n){toast('先に動画をえらんでね');return}setTimeout(function(){each(function(v){v.play().catch(function(){})})},250)};
 $('c-pause').onclick=function(){each(function(v){v.pause()})};
 $('c-prev').onclick=function(){each(function(v){v.pause();v.currentTime=Math.max(0,v.currentTime-1/30)})};
 $('c-next').onclick=function(){each(function(v){v.pause();v.currentTime=v.currentTime+1/30})};
 $('c-rate').onclick=function(){rate=rate===1?.5:rate===.5?.25:1;this.textContent=rate+'x';each(function(v){v.playbackRate=rate})};
 $('c-setA').onclick=function(){if(CV[0]){CI[0]=CV[0].currentTime;info()}};
 $('c-setB').onclick=function(){if(CV[1]){CI[1]=CV[1].currentTime;info()}};
}

// ---------- スコアタブ ----------
var DEF_PAR=[4,5,4,3,4,4,3,5,4,4,4,3,5,4,4,3,5,4],RD=null;
function rounds(){return load('sl-rounds',[])}
function stats(r){var s=0,p=0,pt=0,fw=0,fwn=0,g=0;r.holes.forEach(function(h){s+=h.score;p+=h.par;pt+=h.putts;if(h.par>3){fwn++;if(h.fw)fw++}if(h.score-h.putts<=h.par-2)g++});return{score:s,par:p,putts:pt,fw:fwn?Math.round(fw/fwn*100):0,gir:Math.round(g/18*100),out:r.holes.slice(0,9).reduce(function(a,h){return a+h.score},0),inn:r.holes.slice(9).reduce(function(a,h){return a+h.score},0)}}
function pm(n){return n>0?'+'+n:n===0?'±0':String(n)}
function renderRounds(){
 $('sc-list').classList.remove('hidden');$('sc-edit').classList.add('hidden');
 var rs=rounds();
 if(rs.length){var st=rs.map(stats),last=st.slice(0,5),avg=Math.round(last.reduce(function(a,s){return a+s.score},0)/last.length*10)/10,best=Math.min.apply(null,st.map(function(s){return s.score})),ap=Math.round(last.reduce(function(a,s){return a+s.putts},0)/last.length*10)/10;
  $('sc-kpi').innerHTML="<div class='kpis'><div><small>平均（直近5）</small><b class='num'>"+avg+"</b></div><div><small>ベスト</small><b class='num'>"+best+"</b></div><div><small>平均パット</small><b class='num'>"+ap+'</b></div></div>'}
 else $('sc-kpi').innerHTML="<p class='sub'>ラウンドのスコア・パット数・フェアウェイキープ・パーオン率を記録できるよ。</p>";
 $('rounds').innerHTML=rs.length?rs.map(function(r,i){var s=stats(r);return "<div class='shot' data-i='"+i+"' style='cursor:pointer'><div class='m'><div class='t'>"+esc(r.name||'ラウンド')+"</div><div class='sub'>"+esc(r.date)+'　パット '+s.putts+'・FW '+s.fw+'%・パーオン '+s.gir+"%</div></div><div style='text-align:right'><b class='num' style='font-size:22px'>"+s.score+"</b><div class='sub'>"+pm(s.score-s.par)+'</div></div></div>'}).join(''):"<p class='sub'>まだないよ。</p>";
 $('rounds').querySelectorAll('[data-i]').forEach(function(d){d.onclick=function(){editRound(+d.dataset.i)}});
}
function editRound(i){
 var rs=rounds(),today=new Date(),ds=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
 RD=i==null?{id:Date.now().toString(36),name:'',date:ds,holes:DEF_PAR.map(function(p){return{par:p,score:p,putts:2,fw:false}})}:JSON.parse(JSON.stringify(rs[i]));RD.idx=i;
 $('sc-list').classList.add('hidden');$('sc-edit').classList.remove('hidden');$('b-delround').classList.toggle('hidden',i==null);
 $('rc-name').value=RD.name;$('rc-date').value=RD.date;drawHoles();window.scrollTo(0,0)}
function drawHoles(){
 var h=$('holes');h.innerHTML='';RD.holes.forEach(function(x,i){var d=document.createElement('div');d.className='hole';
  d.innerHTML='<b>'+(i+1)+"</b><select>"+[3,4,5].map(function(p){return '<option'+(p===x.par?' selected':'')+'>'+p+'</option>'}).join('')+"</select><div class='step'><button>−</button><b>"+x.score+"</b><button>＋</button></div><div class='step'><button>−</button><b>"+x.putts+'</b><button>＋</button></div>'+(x.par>3?"<input type='checkbox'"+(x.fw?' checked':'')+'>':'<span></span>');
  var sel=d.querySelector('select'),bs=d.querySelectorAll('.step button'),cb=d.querySelector('input');
  sel.onchange=function(){var old=x.par;x.par=+sel.value;if(x.score===old)x.score=x.par;drawHoles()};
  bs[0].onclick=function(){x.score=Math.max(1,x.score-1);if(x.putts>x.score)x.putts=x.score;drawHoles()};bs[1].onclick=function(){x.score=Math.min(15,x.score+1);drawHoles()};
  bs[2].onclick=function(){x.putts=Math.max(0,x.putts-1);drawHoles()};bs[3].onclick=function(){x.putts=Math.min(x.score,x.putts+1);drawHoles()};
  if(cb)cb.onchange=function(){x.fw=cb.checked;sum()};
  h.appendChild(d)});sum()}
function sum(){var s=stats(RD);$('rc-sum').innerHTML="<div class='kpis'><div><small>スコア</small><b class='num'>"+s.score+"</b><small>"+pm(s.score-s.par)+"</small></div><div><small>OUT / IN</small><b class='num' style='font-size:20px'>"+s.out+' / '+s.inn+"</b></div><div><small>パット</small><b class='num'>"+s.putts+"</b></div><div><small>FWキープ</small><b class='num' style='font-size:20px'>"+s.fw+"%</b></div><div><small>パーオン</small><b class='num' style='font-size:20px'>"+s.gir+'%</b></div></div>'}
$('b-newround').onclick=function(){editRound(null)};
$('b-cancelround').onclick=renderRounds;
$('b-saveround').onclick=function(){RD.name=$('rc-name').value.trim();RD.date=$('rc-date').value||RD.date;var rs=rounds(),i=RD.idx;delete RD.idx;if(i==null)rs.unshift(RD);else rs[i]=RD;rs.sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:0});if(save('sl-rounds',rs)){toast('保存したよ');renderRounds()}};
$('b-delround').onclick=function(){if(!confirm('このラウンドを消す？'))return;var rs=rounds();rs.splice(RD.idx,1);save('sl-rounds',rs);renderRounds()};

proBtn();buildChips();
window.SL_TEST={setSmall:function(v){SMALL=v},S:function(){return S},step:function(){return step},path:function(){return path}};
})();
