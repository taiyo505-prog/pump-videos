// トップの検索（条件をえらぶと、その場で絞りこむ）
(function(){
var S=[],st={area:[],pref:[],pet:[],size:[],feat:[],kind:[],price:[]},sortEl=document.getElementById('sort'),res=document.getElementById('res'),cnt=document.getElementById('cnt'),fa=document.getElementById('fa');
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function icon(s){return s.kind!=='宿'?'🍽️':(s.pets.dog?'🐶':'🐱')}
function pet(s){var p=[];if(s.pets.dog)p.push('犬'+(s.dog_size&&s.dog_size.length?'（'+s.dog_size.join('・')+'型）':''));if(s.pets.cat)p.push('猫');return p.join(' / ')+' OK'}
function badge(s){return(s.plan==='premium'?"<span class='badge prem'>イチオシ</span>":s.plan==='standard'?"<span class='badge std'>おすすめ</span>":'')+(s.sample?"<span class='badge smp'>サンプル</span>":'')}
function card(s){return "<a class='card' href='spot/"+esc(s.id)+".html'><div class='thumb"+(s.kind==='宿'?'':' food')+"'>"+icon(s)+"</div><div class='b'><h3>"+badge(s)+esc(s.name)+"</h3><div class='meta'>"+esc(s.an)+' '+esc(s.city)+'・'+esc(s.kind)+(s.price_from?'・1人1泊 '+s.price_from.toLocaleString()+'円〜':'')+(s.rating?'・★'+s.rating:'')+(s.pf===0?'・ペット料金無料':s.pf?'・ペット'+s.pf.toLocaleString()+'円〜':'')+"</div><div class='tags'><span class='tag pet'>"+esc(pet(s))+'</span>'+(s.features||[]).slice(0,4).map(function(f){return "<span class='tag'>"+esc(f)+'</span>'}).join('')+'</div></div></a>'}
function ok(s){if((st.area.length||st.pref.length)&&st.area.indexOf(s.area)<0&&st.pref.indexOf(s.pref)<0)return false;
 if(st.pet.length&&!st.pet.every(function(p){return s.pets[p]}))return false;
 if(st.size.length&&!st.size.every(function(z){return (s.dog_size||[]).indexOf(z)>=0}))return false;
 if(st.feat.length&&!st.feat.every(function(f){return (s.features||[]).indexOf(f)>=0}))return false;
 if(st.kind.length&&st.kind.indexOf(s.kind==='宿'?'宿':'飲食店')<0)return false;
 if(st.price.length){if(!s.price_from)return false;if(!st.price.some(function(r){var a=r.split('-');return s.price_from>=+a[0]&&s.price_from<+a[1]}))return false}
 return true}
var RANK={premium:0,standard:1,free:2};
function srt(r){var m=sortEl?sortEl.value:'rec',big=1e12;function n(v){return v==null||v===0&&m!=='petfee'?big:v}
 if(m==='rec')return r;
 return r.slice().sort(function(a,b){
  if(m==='cheap')return n(a.price_from)-n(b.price_from);
  if(m==='high')return (b.price_from||-1)-(a.price_from||-1);
  if(m==='petfee')return (a.pf==null?big:a.pf)-(b.pf==null?big:b.pf);
  if(m==='petfeeh')return (b.pf==null?-1:b.pf)-(a.pf==null?-1:a.pf);
  if(m==='rating')return (b.rating||0)-(a.rating||0);
  if(m==='name')return a.name.localeCompare(b.name,'ja');return 0})}
function draw(){var r=srt(S.filter(ok));cnt.textContent=r.length+'件見つかりました';var gb=document.getElementById('gores');if(gb)gb.textContent='🔍 この条件でさがす（'+r.length+'件）';res.innerHTML=r.length?r.map(card).join(''):"<p class='empty'>条件に合う宿・お店がまだありません。条件を減らしてみてね。</p>";
 regUI();try{localStorage.setItem('it-f',JSON.stringify({st:st,sort:sortEl?sortEl.value:'rec'}))}catch(e){}}
document.querySelectorAll('.chips').forEach(function(c){c.addEventListener('click',function(e){var b=e.target.closest('.chip');if(!b)return;var g=c.getAttribute('data-g'),v=b.getAttribute('data-v');if(!st[g])st[g]=[];var a=st[g],i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);b.classList.toggle('on',i<0);draw()})});
// 地方: タップで中のエリアをまとめて選ぶ／外す。▾で1つずつ選べる
function regAreas(r){return [].map.call(fa.querySelectorAll(".chip[data-reg='"+r+"']"),function(b){return b.getAttribute('data-v')})}
function regUI(){[].forEach.call(fa.querySelectorAll('.rgb'),function(b){var a=regAreas(b.getAttribute('data-r')),n=a.filter(function(v){return st.area.indexOf(v)>=0}).length;b.classList.toggle('on',n===a.length);b.classList.toggle('part',n>0&&n<a.length)});
 [].forEach.call(fa.querySelectorAll(".chip[data-reg]"),function(b){b.classList.toggle('on',st.area.indexOf(b.getAttribute('data-v'))>=0)});var c=document.getElementById('fclr');if(c){var any=st.area.length||st.pref.length;c.classList.toggle('on',!any);c.textContent=any?'エリアをえらびなおす（すべてに戻す）':'すべてのエリア'}}
var gb0=document.getElementById('gores');if(gb0)gb0.addEventListener('click',function(){cnt.scrollIntoView({behavior:'smooth',block:'start'})});
if(sortEl)sortEl.addEventListener('change',function(){draw()});
fa.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
 if(b.id==='fclr'){st.area=[];st.pref=[];[].forEach.call(fa.querySelectorAll(".chips[data-g='pref'] .chip"),function(x){x.classList.remove('on')});draw();return}
 if(b.classList.contains('rgx')){var box=fa.querySelector(".rga[data-rr='"+b.getAttribute('data-x')+"']");box.hidden=!box.hidden;b.classList.toggle('open',!box.hidden);return}
 if(b.classList.contains('rgb')){var a=regAreas(b.getAttribute('data-r')),all=a.every(function(v){return st.area.indexOf(v)>=0});st.area=st.area.filter(function(v){return a.indexOf(v)<0});if(!all)st.area=st.area.concat(a);draw();return}});
try{var sv=JSON.parse(localStorage.getItem('it-f')||'null');if(sv&&sv.st){st=Object.assign(st,sv.st);if(!st.price)st.price=[];if(sortEl&&sv.sort)sortEl.value=sv.sort;if(!st.area)st.area=[];if(!st.pref)st.pref=[];Object.keys(st).forEach(function(g){st[g].forEach(function(v){var b=document.querySelector(".chips[data-g='"+g+"'] .chip[data-v='"+v+"']");if(b)b.classList.add('on')})})}}catch(e){}
fetch('static/spots.json?v='+(document.currentScript&&document.currentScript.src.split('v=')[1]||Date.now())).then(function(r){return r.json()}).then(function(d){S=d;draw()}).catch(function(){cnt.textContent='読み込めませんでした。'});
})();
