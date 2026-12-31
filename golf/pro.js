// SHOTLINE PRO（有料プラン）。アプリ版は RevenueCat 経由で App Store の課金を使う。
// ブラウザ版では買えないので、試すためのスイッチを出す。状態が変わると document に 'sl:pro' を投げる。
(function(){
'use strict';
var C=window.Capacitor,cfg=window.SL_CONFIG||{},rc=cfg.revenuecat||{};
var native=!!(C&&C.isNativePlatform&&C.isNativePlatform()),ios=native&&C.getPlatform()==='ios';
var RC=native&&C.Plugins&&C.Plugins.Purchases,apiKey=ios?rc.iosKey:rc.androidKey,TRIAL='sl-pro-trial-v1';
var active=false,offering=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function set(on){on=!!on;if(on===active)return;active=on;document.dispatchEvent(new CustomEvent('sl:pro',{detail:{active:on}}))}
function fromInfo(info){var a=info&&info.entitlements&&info.entitlements.active;return !!(a&&Object.keys(a).length)}
var FEATURES=[
 ['🎨','線の色とスタイルが全部使える','レッド以外に、ゴールド・ブルー・グリーン・ピンク・ホワイトなど8色。光る線・太い線・点線も。'],
 ['🏷','ロゴなしで保存','保存した動画の右下の「SHOTLINE」の文字が消える。'],
 ['🎬','スイング比較','2本の動画をインパクトでそろえて、ならべてスロー再生。'],
 ['📒','記録が無制限','無料は10ショットまで。PRO ならずっと残せる。'],
 ['📊','くわしい分析','クラブ別の平均・最大・ばらつき（左右の割合）と、球筋のクセ。']
];
function card(h){var d=document.createElement('div');d.className='card';d.innerHTML=h;return d}
function legal(){var l=cfg.legal||{},a=[];if(l.termsUrl)a.push("<a style='color:var(--acc)' href='"+esc(l.termsUrl)+"' target='_blank'>利用規約</a>");if(l.privacyUrl)a.push("<a style='color:var(--acc)' href='"+esc(l.privacyUrl)+"' target='_blank'>プライバシーポリシー</a>");return a.join('・')}
function render(el){
 el.innerHTML='';
 el.appendChild(card("<h2 style='font-size:22px'>SHOT<span style='color:var(--red)'>LINE</span> <span class='tag'>PRO</span></h2>"+(active?"<p class='sub'>✅ PRO を使ってるよ。ありがとう！</p>":"<p class='sub'>弾道トレーサー・記録・スコアは無料で使える。もっと使いこみたい人向けのプラン。</p>")+"<div class='pf'>"+FEATURES.map(function(f){return '<div><i>'+f[0]+'</i><span><b>'+esc(f[1])+"</b><br><span class='sub'>"+esc(f[2])+'</span></span></div>'}).join('')+'</div>'));
 if(!native){
  var t=card("<h3>おためしスイッチ</h3><p class='sub'>Web版ではお金はかからない。PRO の機能を試すためのスイッチだよ。アプリ版では App Store で購入する。</p>");
  var b=document.createElement('button');b.className='big'+(active?' sec':'');b.textContent=active?'PRO をオフにする':'PRO をオンにして試す';
  b.onclick=function(){try{localStorage.setItem(TRIAL,active?'0':'1')}catch(e){}set(!active);render(el)};
  t.appendChild(b);el.appendChild(t);return}
 if(!RC||!apiKey){el.appendChild(card("<p class='sub'>購入の準備中だよ。もうしばらく待ってね。</p>"));return}
 if(active){el.appendChild(card("<p class='sub'>プランの変更・解約は、iPhone の「設定」→ 自分の名前 →「サブスクリプション」から。</p>"));return}
 var box=card("<h3>プランを選ぶ</h3><div class='pk'><p class='sub'>読み込み中…</p></div><p class='sub msg'></p>"),pk=box.querySelector('.pk'),msg=box.querySelector('.msg');
 el.appendChild(box);
 (offering?Promise.resolve(offering):RC.getOfferings().then(function(o){return offering=o&&o.current})).then(function(of){
  var ps=of?of.availablePackages:[];pk.innerHTML='';
  if(!ps.length){pk.innerHTML="<p class='sub'>今は購入できない。時間をおいてもう一度開いてね。</p>";return}
  ps.forEach(function(p){var lab={MONTHLY:'月額',ANNUAL:'年額',LIFETIME:'買い切り'}[p.packageType]||p.product.title,b=document.createElement('button');
   b.className='plan'+(p.packageType==='ANNUAL'?' best':'');
   b.innerHTML='<span>'+esc(lab)+(p.packageType==='ANNUAL'?"<span class='tag'>おトク</span>":'')+'<small>'+(p.packageType==='LIFETIME'?'1回払うだけでずっと使える':'自動で更新。いつでも解約できる')+'</small></span><span>'+esc(p.product.priceString)+'</span>';
   b.onclick=function(){msg.textContent='購入画面を開いてるよ…';RC.purchasePackage({aPackage:p}).then(function(r){set(fromInfo(r.customerInfo));render(el)}).catch(function(e){msg.textContent=(e&&(e.code==='1'||e.userCancelled))?'':'購入できなかった。通信を確認して、もう一度試してね。'})};
   pk.appendChild(b)})
 }).catch(function(){pk.innerHTML="<p class='sub'>読み込めなかった。通信を確認してね。</p>"});
 var r=document.createElement('button');r.className='big sec';r.textContent='購入を復元';
 r.onclick=function(){msg.textContent='確認中…';RC.restorePurchases().then(function(x){var on=fromInfo(x.customerInfo);set(on);msg.textContent=on?'復元したよ。':'復元できる購入が見つからなかった。';if(on)render(el)}).catch(function(){msg.textContent='復元できなかった。'})};
 el.appendChild(r);
 el.appendChild(card("<p class='sub'>月額・年額は、期間が終わる24時間前までに解約しない限り自動で更新され、Apple ID に請求されます。解約は「設定」→ 自分の名前 →「サブスクリプション」から。"+(legal()?'<br>'+legal():'')+'</p>'));
}
window.SL_PRO={get active(){return active},render:render};
if(native&&RC&&apiKey){
 RC.configure({apiKey:apiKey}).then(function(){return RC.getCustomerInfo()}).then(function(r){set(fromInfo(r.customerInfo))}).catch(function(){});
 try{RC.addCustomerInfoUpdateListener(function(info){set(fromInfo(info))})}catch(e){}
}else if(!native){try{set(localStorage.getItem(TRIAL)==='1')}catch(e){}}
})();
