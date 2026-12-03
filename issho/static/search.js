// トップの検索（条件をえらぶと、その場で絞りこむ）
(function(){
var S=[],st={pet:[],size:[],feat:[],kind:[]},res=document.getElementById('res'),cnt=document.getElementById('cnt'),fa=document.getElementById('fa');
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function icon(s){return s.kind!=='宿'?'🍽️':(s.pets.dog?'🐶':'🐱')}
function pet(s){var p=[];if(s.pets.dog)p.push('犬'+(s.dog_size&&s.dog_size.length?'（'+s.dog_size.join('・')+'型）':''));if(s.pets.cat)p.push('猫');return p.join(' / ')+' OK'}
function badge(s){return(s.plan==='premium'?"<span class='badge prem'>イチオシ</span>":s.plan==='standard'?"<span class='badge std'>おすすめ</span>":'')+(s.sample?"<span class='badge smp'>サンプル</span>":'')}
function card(s){return "<a class='card' href='spot/"+esc(s.id)+".html'><div class='thumb"+(s.kind==='宿'?'':' food')+"'>"+icon(s)+"</div><div class='b'><h3>"+badge(s)+esc(s.name)+"</h3><div class='meta'>"+esc(s.an)+' '+esc(s.city)+'・'+esc(s.kind)+(s.price_from?'・'+s.price_from.toLocaleString()+'円〜':'')+"</div><div class='tags'><span class='tag pet'>"+esc(pet(s))+'</span>'+(s.features||[]).slice(0,4).map(function(f){return "<span class='tag'>"+esc(f)+'</span>'}).join('')+'</div></div></a>'}
function ok(s){if(fa.value&&s.area!==fa.value)return false;
 if(st.pet.length&&!st.pet.every(function(p){return s.pets[p]}))return false;
 if(st.size.length&&!st.size.every(function(z){return (s.dog_size||[]).indexOf(z)>=0}))return false;
 if(st.feat.length&&!st.feat.every(function(f){return (s.features||[]).indexOf(f)>=0}))return false;
 if(st.kind.length&&st.kind.indexOf(s.kind==='宿'?'宿':'飲食店')<0)return false;return true}
function draw(){var r=S.filter(ok);cnt.textContent=r.length+'件見つかりました';res.innerHTML=r.length?r.map(card).join(''):"<p class='empty'>条件に合う宿・お店がまだありません。条件を減らしてみてね。</p>";
 try{localStorage.setItem('it-f',JSON.stringify({st:st,a:fa.value}))}catch(e){}}
document.querySelectorAll('.chips').forEach(function(c){c.addEventListener('click',function(e){var b=e.target.closest('.chip');if(!b)return;var g=c.getAttribute('data-g'),v=b.getAttribute('data-v'),a=st[g],i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);b.classList.toggle('on',i<0);draw()})});
fa.addEventListener('change',draw);
try{var sv=JSON.parse(localStorage.getItem('it-f')||'null');if(sv){st=sv.st;fa.value=sv.a||'';Object.keys(st).forEach(function(g){st[g].forEach(function(v){var b=document.querySelector(".chips[data-g='"+g+"'] .chip[data-v='"+v+"']");if(b)b.classList.add('on')})})}}catch(e){}
fetch('static/spots.json').then(function(r){return r.json()}).then(function(d){S=d;draw()}).catch(function(){cnt.textContent='読み込めませんでした。'});
})();
