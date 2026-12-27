/* ぷらっと工作 アンドロイド 組み立て説明書: 画面のしくみ */
(function(){
'use strict';
var K=window.ANDROID_KITS,ORDER=Object.keys(K).sort(function(a,b){return K[a].g-K[b].g;}),TAG={past:'もうできる',now:'動きはじめ'},P=document.getElementById('panel'),DATA=null,KEY='kousakuAndroid';
var COLORS=['#ffffff','#f7c9b8','#bfe0ea','#cfe3b4','#5b5350'];
var ROLES=['話し相手','見守りの声かけ','勉強の相手','店やイベントの案内','家族の伝言係'];
var TONES=['やさしく、ていねいに','明るく、元気に','落ち着いて、短く','友だちのように、くだけた話し方で'];
var MODELS=[['gemma3:4b','ふつう(約3.4GB)'],['gemma3:1b','軽い。返事は速いが、まちがいがふえる']];
var DEF={name:'ロボ',role:ROLES[0],tone:TONES[0],greeting:'こんにちは。準備ができました。',model:MODELS[0][0],color:COLORS[0]};
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){return {};}}
var S=load();S.spec=Object.assign({},DEF,S.spec);S.chk=S.chk||{};S.have=S.have||{};
if(!S.os)S.os=/Mac/.test(navigator.platform||'')&&!('ontouchend' in document)?'mac':'win';
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function $(q,r){return (r||P).querySelector(q);}
function all(q,r){return Array.prototype.slice.call((r||P).querySelectorAll(q));}
function yen(n){return n.toLocaleString('ja-JP')+'円';}
function link(u,t){return '<a href="'+E(u)+'" target="_blank" rel="noopener">'+E(t)+'</a>';}

/* ===== 動くロボットの絵 ===== */
function bot(c){
 var dark=c==='#5b5350'?'#fff':'#3b2511';
 return '<svg class="bot" viewBox="0 0 240 250" role="img" aria-label="箱型の小さなロボット"><ellipse cx="120" cy="238" rx="74" ry="8" fill="#e3c88f"/>'+
 '<rect x="112" y="92" width="16" height="26" fill="#555"/>'+
 '<g data-j="right"><rect x="46" y="124" width="18" height="78" rx="9" fill="#d9701f" stroke="#3b2511" stroke-width="3"/></g>'+
 '<g data-j="left"><rect x="176" y="124" width="18" height="78" rx="9" fill="#d9701f" stroke="#3b2511" stroke-width="3"/></g>'+
 '<rect x="66" y="114" width="108" height="120" rx="10" fill="'+c+'" stroke="#3b2511" stroke-width="3"/><rect x="92" y="146" width="56" height="34" rx="6" fill="#7a4b20"/>'+
 '<text x="120" y="169" text-anchor="middle" font-size="16" font-weight="900" fill="#fff" class="nm"></text><circle cx="120" cy="206" r="5" fill="none" stroke="'+dark+'" stroke-width="2"/>'+
 '<g data-j="head"><rect x="70" y="16" width="100" height="80" rx="12" fill="'+c+'" stroke="#3b2511" stroke-width="3"/><g data-j="face"><rect x="80" y="30" width="80" height="48" rx="10" fill="#2b2118"/>'+
 '<g class="eyes"><rect x="96" y="44" width="13" height="19" rx="6.5" fill="#7be3f2"/><rect x="131" y="44" width="13" height="19" rx="6.5" fill="#7be3f2"/></g></g></g></svg>';
}
var HOME={pan:0,tilt:0,left:0,right:0},now=Object.assign({},HOME),raf=0;
var MOVES={ /* android.py の「うごき表」と同じ */
 'うなずく':[[.3,{tilt:20}],[.3,{tilt:0}],[.3,{tilt:20}],[.3,{tilt:0}]],
 '手をふる':[[.8,{right:140}],[.3,{right:110}],[.3,{right:140}],[.3,{right:110}],[.3,{right:140}],[.8,{right:0}]],
 'ばんざい':[[1,{left:150,right:150}],[.6,{}],[1,{left:0,right:0}]]
};
function draw(){all('.bot').forEach(function(b){
 $('[data-j=head]',b).setAttribute('transform','translate('+(now.pan*.12)+' '+(now.tilt*.35)+')');
 $('[data-j=face]',b).setAttribute('transform','translate('+(now.pan*.28)+' '+(now.tilt*.5)+')');
 $('[data-j=right]',b).setAttribute('transform','rotate('+now.right+' 55 133)');
 $('[data-j=left]',b).setAttribute('transform','rotate('+(-now.left)+' 185 133)');
 var n=$('.nm',b);n.textContent=S.spec.name.slice(0,4);n.setAttribute('font-size',S.spec.name.length>3?13:16);
});}
function play(name){
 cancelAnimationFrame(raf);var q=MOVES[name].slice(),from=Object.assign({},now),t0=performance.now();
 (function f(t){
  if(!q.length)return;var d=q[0][0]*1000,r=Math.max(0,Math.min(1,(t-t0)/d)),e=r*r*(3-2*r),g=q[0][1];
  for(var k in g)now[k]=from[k]+(g[k]-from[k])*e;
  draw();if(r>=1){q.shift();from=Object.assign({},now);t0=t;}raf=requestAnimationFrame(f);
 })(t0);
}
function talk(){
 play('手をふる');
 if(!('speechSynthesis' in window)){return;}
 speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(S.spec.greeting);u.lang='ja-JP';speechSynthesis.speak(u);
}
var ACTS='<div class="acts"><button class="btn" data-m="うなずく">うなずく</button><button class="btn" data-m="手をふる">手をふる</button><button class="btn" data-m="ばんざい">ばんざい</button><button class="btn" data-talk>🔊 話す</button></div>';

/* ===== 進みぐあい ===== */
function isDone(k,i){var s=K[k].steps[i],c=S.chk[k+i]||[];return s.ok.every(function(x,n){return c[n];});}
function count(k){return K[k].steps.filter(function(x,i){return isDone(k,i);}).length;}
function nextStep(k){for(var i=0;i<K[k].steps.length;i++)if(!isDone(k,i))return i;return K[k].steps.length-1;}

/* ===== つくる ===== */
function vMake(){
 var done=ORDER.filter(function(k){return count(k)===K[k].steps.length;}).length,cur=ORDER.filter(function(k){return count(k)<K[k].steps.length;})[0];
 var h='<div class="hero">'+bot(S.spec.color)+ACTS+(S.birth?'<p class="bd">🎂 '+E(S.spec.name)+' ・ '+E(S.birth)+' 生まれ</p>':'')+'</div>'+
 '<h2>アンドロイド誕生までの軌跡</h2><p>目をさまし、体をもち、覚え、まね、感じる。10の段を1つずつ作って、1体のアンドロイドを誕生させます。</p>'+
 '<a class="go" href="#'+(cur?cur+(nextStep(cur)+1):'g3')+'">'+(done||count('a')?(cur?'続きから：第'+K[cur].g+'段 '+K[cur].name:'誕生の記録を見る'):'第1段から始める')+' ▶</a><ol class="road">';
 ORDER.forEach(function(k){var x=K[k],n=count(k),t=x.steps.length;
  h+='<li class="'+(n===t?'done':k===cur?'cur':'')+'"><a href="#'+k+(nextStep(k)+1)+'"><span class="no">'+(n===t?'✓':x.g)+'</span><span class="bd2"><b>'+x.name+'</b><i class="tag '+x.st+'">'+TAG[x.st]+'</i><span class="pw">'+x.power+'</span><span>'+x.goal+'</span><span class="m">'+x.cost+'</span>'+(n&&n<t?'<span class="bar"><i style="width:'+(n/t*100)+'%"></i></span>':'')+'</span></a></li>';});
 h+='</ol><p class="mini">第6〜9段は、あとに回してもかまいません。第1〜5段ができれば、第10段の「誕生」へ進めます。</p>'+
 '<h2>誕生のあとに育てる力</h2><p>まだ世の中にも完成した物がない力です。新しい部品や設計が出たら、体を取りかえて足していきます。</p><ul>'+(DATA?DATA.future.map(function(f){return '<li><b>'+E(f.power)+'</b>：'+E(f.now)+'</li>';}).join(''):'')+'</ul><a class="go sub" href="#world">世の中の今を見る</a>'+
 '<h2>計画と印刷</h2><a class="go sub" href="kousaku-kao.html">📱 スマホを顔にする</a><a class="go sub" href="kousaku-sekkei.html">📐 どんな体が合うか試す</a><a class="go sub" href="kousaku-kasetsu.html">💴 費用と時期を計算する</a><a class="go sub" href="kousaku-kata.html">✂️ 第2段の型紙(A4)</a><a class="go sub" href="kousaku-a3.html">🗺 全体図(A3)</a>'+
 '<h2>この説明書について</h2><ul><li>プログラムは、画面の中の体と、まね役の基板で動かして確かめました。会話AI・声・マイクと、部品を使った実物の組み立ては、まだ試していません。まちがいがあるかもしれないので、工程ごとの確認を飛ばさないでください。</li><li>チェックと仕様書は、この端末の中だけに保存されます。どこにも送りません。</li><li>応援やお金をお願いするページではありません。</li></ul>'+
 '<p class="mini">転載OK：文・図・プログラムは '+link('https://creativecommons.org/licenses/by/4.0/deed.ja','CC BY 4.0')+' です。「ぷらっと東海 ぷらっと工作」と書けば、転載や作りかえができます。作りかえたときは、そのことも書いてください。</p>';
 P.innerHTML=h;
}

/* ===== 工程 ===== */
function cmd(s){
 var w=S.os==='win';
 return s.replace('{py}',w?'py':'python3').replace('{model}',S.spec.model).replace('{sim}',w?'py':(/--test|android\.py sim/.test(s)?'mjpython':'python3'));
}
function vStep(k,i){
 var x=K[k],s=x.steps[i],n=x.steps.length,c=S.chk[k+i]||[],nx=ORDER[ORDER.indexOf(k)+1];
 var h='<div class="dots" aria-label="工程">'+x.steps.map(function(y,j){return '<a href="#'+k+(j+1)+'" class="'+(isDone(k,j)?'done':'')+(j===i?' on':'')+'" aria-label="工程'+(j+1)+' '+y.t+'">'+(isDone(k,j)?'✓':j+1)+'</a>';}).join('')+'</div>'+
 '<span class="stepno">第'+x.g+'段 工程'+(i+1)+' / '+n+'</span><h2 class="st">'+s.t+'</h2>'+
 '<div class="fig">'+(s.fig==='bot'?bot(S.spec.color).replace('<svg ','<svg style="max-width:200px" ')+ACTS:s.fig)+'</div>'+
 '<div class="use"><b>使うもの：</b>'+s.use+'</div>';
 if(s.warn)h+='<div class="warn"><h3>⚠ 安全のために</h3><ul>'+s.warn.map(function(w){return '<li>'+w+'</li>';}).join('')+'</ul></div>';
 if(/data-cmd="\{(py|sim)/.test(s.how.join('')))h+='<div class="os">パソコン：<button data-os="win" class="'+(S.os==='win'?'on':'')+'">Windows</button><button data-os="mac" class="'+(S.os==='mac'?'on':'')+'">Mac</button></div>';
 h+='<h2>作り方</h2><ol class="how">'+s.how.map(function(w){return '<li>'+w+'</li>';}).join('')+'</ol>';
 if(s.link)h+='<a class="go sub" href="'+s.link[0]+'">'+s.link[1]+'</a>';
 h+='<div class="chk"><h3>できたか確かめる</h3>'+s.ok.map(function(o,j){return '<label><input type="checkbox" data-c="'+j+'"'+(c[j]?' checked':'')+'><span>'+o+'</span></label>';}).join('')+'</div>';
 if(s.ng.length)h+='<details><summary>うまくいかないとき</summary><dl>'+s.ng.map(function(g){return '<dt>'+g[0]+'</dt><dd>'+g[1]+'</dd>';}).join('')+'</dl></details>';
 h+=(s.birth?'<button class="go" id="birth">🎂 今日を誕生日にする</button><p class="mini" id="bday"></p>':'')+'<div id="end"></div><div class="nav2"><a class="go sub" href="#'+(i?k+i:'make')+'">'+(i?'◀ 前の工程':'一覧へ')+'</a>'+
 (i<n-1?'<a class="go" href="#'+k+(i+2)+'">次の工程 ▶</a>':'<a class="go" href="#'+(nx?nx+'1':'make')+'">'+(nx?'第'+K[nx].g+'段へ ▶':'軌跡を見る ▶')+'</a>')+'</div>';
 P.innerHTML=h;
 all('.cmd').forEach(function(d){var t=cmd(d.dataset.cmd);d.textContent=t;var b=document.createElement('button');b.type='button';b.textContent='コピー';b.onclick=function(){copy(t,b);};d.appendChild(b);});
 function fin(){$('#end').innerHTML=isDone(k,i)?'<div class="chk"><h3>'+(s.end||'✓ この工程は完了です')+'</h3>'+(s.end?'<p>'+x.why+'</p>':'')+'</div>':'';var d=$('.dots .on');d.classList.toggle('done',isDone(k,i));d.textContent=isDone(k,i)?'✓':i+1;}
 all('[data-c]').forEach(function(b){b.onchange=function(){c[+b.dataset.c]=b.checked;S.chk[k+i]=c;save();fin();};});
 all('[data-os]').forEach(function(b){b.onclick=function(){S.os=b.dataset.os;save();var y=P.scrollTop;vStep(k,i);after();P.scrollTop=y;};});
 if(s.birth){var bd=function(){$('#bday').textContent=S.birth?S.spec.name+' ・ '+S.birth+' 生まれ':'';};$('#birth').onclick=function(){var d=new Date();S.birth=d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日';save();bd();play('ばんざい');};bd();}
 fin();
}
function copy(t,b){
 var ok=function(){b.textContent='できた';setTimeout(function(){b.textContent='コピー';},1500);};
 var ng=function(){var r=document.createRange();r.selectNodeContents(b.parentNode.firstChild);var g=getSelection();g.removeAllRanges();g.addRange(r);b.textContent='長おしで';};
 if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).then(ok,ng);else ng();
}

/* ===== 仕様書 ===== */
function vSpec(){
 var s=S.spec,opt=function(a,v){return a.map(function(o){var x=Array.isArray(o)?o:[o,o];return '<option value="'+E(x[0])+'"'+(x[0]===v?' selected':'')+'>'+E(x[1])+'</option>';}).join('');};
 P.innerHTML='<h2>自分のアンドロイドを決める</h2><div class="hero">'+bot(s.color)+ACTS+'</div>'+
 '<label class="fld" for="f-name">名前</label><input type="text" id="f-name" data-f="name" maxlength="12" value="'+E(s.name)+'">'+
 '<label class="fld" for="f-role">役目</label><select id="f-role" data-f="role">'+opt(ROLES,s.role)+'</select>'+
 '<label class="fld" for="f-tone">話し方</label><select id="f-tone" data-f="tone">'+opt(TONES,s.tone)+'</select>'+
 '<label class="fld" for="f-greet">はじめのあいさつ</label><input type="text" id="f-greet" data-f="greeting" maxlength="60" value="'+E(s.greeting)+'">'+
 '<label class="fld" for="f-model">会話AI</label><select id="f-model" data-f="model">'+opt(MODELS,s.model)+'</select><p class="mini" id="pull"></p>'+
 '<span class="fld">体の色</span><div class="cols">'+COLORS.map(function(c,i){return '<button type="button" data-col="'+c+'" class="'+(c===s.color?'on':'')+'" style="background:'+c+'" aria-label="色'+(i+1)+'"></button>';}).join('')+'</div>'+
 '<button class="go" id="dl">💾 設定ファイル(settei.json)を保存</button><p class="mini">android.py と同じフォルダに入れると、この名前と性格で動きます。実在の人の名前や、住所・電話番号は書かないでください。</p>'+
 '<h2>体の仕様</h2><table>'+
 [['大きさ','第2段：高さ約25cm・はば約15cm(うでをふくむ)・奥行き約9cm<br>第1段も同じ形'],['関節','4つ。首の左右(±60度)、首の上下(上20度・下25度)、左うで・右うで(0〜150度)'],['目','LED 2つ。第4段からは、パソコンのカメラで人の動きを見る(映像は保存しない)'],['はだ','第5段から。頭の感圧センサーで、ふれた長さが分かる'],['口・耳','パソコンのスピーカーとマイク'],['頭脳','パソコンの中の会話AI。用意ができれば、ネットなしで動く'],['電源','サーボは5V 4AのACアダプター。電池は使わない'],['通信','USB。無線は使わないので、技適は関係しない'],['記録','会話は kioku.json、教えたことは oboe.json。どちらもパソコンの中だけに残る'],['できないこと','歩く、物を持つ、火や刃物をあつかう、見守りの通報']].map(function(r){return '<tr><th>'+r[0]+'</th><td>'+r[1]+'</td></tr>';}).join('')+'</table>'+
 '<h2>しくみ</h2><p>「頭脳」と「体」は別の部品です。頭脳が「うなずく」と決めると、「つなぎ目」が関節の角度に直して体へ送ります。体を取りかえても、頭脳と会話の記録はそのまま使えます。</p>'+
 '<h2>うごき</h2><p>うなずく・くびをふる・手をふる・ばんざい・考える・左を見る・右を見る、の7つ。android.py の「うごき表」に書き足せば、ふやせます。</p>'+
 '<h2>変えるときの決まり</h2><ul><li>うごきを足したら、まず第1段の画面で試し、そのあと第2段に入れる。</li><li>サーボは4個まで。ふやすときは、電源と線を太い物に変える設計が必要。</li><li>実在の人の顔や声をまねるときは、本人の許可をとる。</li></ul>';
 function pull(){$('#pull').textContent='第1段の工程4では「ollama pull '+s.model+'」と打ちます。';}
 all('[data-f]').forEach(function(f){f.oninput=function(){s[f.dataset.f]=f.value.trim()||DEF[f.dataset.f];save();pull();draw();};});
 all('[data-col]').forEach(function(b){b.onclick=function(){s.color=b.dataset.col;save();var y=P.scrollTop;vSpec();after();P.scrollTop=y;};});
 $('#dl').onclick=function(){
  var o={};['name','role','tone','greeting','model'].forEach(function(k){o[k]=s[k];});
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:'application/json'}));a.download='settei.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},5000);
 };
 pull();
}

/* ===== 部品 ===== */
function vParts(){
 var h='<h2>第2段の部品表</h2><p>持っている物にチェックを入れると、残りの金額が出ます。第1・3・4段に部品はいりません。</p>';
 DATA.parts.forEach(function(p){
  h+='<div class="pt" data-p="'+E(p.no)+'"><input type="checkbox" id="p'+E(p.no)+'" aria-label="'+E(p.name)+'を持っている"><span class="n">'+E(p.no)+'</span><label class="t" for="p'+E(p.no)+'"><b>'+E(p.name)+'</b><small>'+E(p.use)+(p.note?'。'+E(p.note):'')+'</small>'+(p.url?'<small>'+link(p.url,p.shop+'で見る')+'</small>':'')+'</label><span class="y">'+(p.qty>1?'×'+p.qty+'<br>':'')+(p.yen?yen(p.yen*p.qty):'要確認')+'</span></div>';});
 h+='<div class="sum" id="sum"></div><p class="mini">値段は'+E(DATA.updatedAt.replace(/-0?/,'年').replace(/-0?/,'月'))+'日までに各店で見た税込みの値です。送料は入っていません。店がちがっても、名前と仕様が合えば使えます。買う前に、店の今の値段をご確認ください。</p>'+
 '<h2>あとの段で使う部品</h2>'+DATA.later.map(function(p){return '<div class="pt"><span class="n">'+E(p.no)+'</span><span class="t"><b>'+E(p.name)+'</b><small>'+E(p.use)+(p.note?'。'+E(p.note):'')+'</small>'+(p.url?'<small>'+link(p.url,p.shop+'で見る')+'</small>':'')+'</span><span class="y">'+(p.yen?yen(p.yen):'要確認')+'</span></div>';}).join('')+'<h2>道具</h2><ul><li>カッター、はさみ、定規、カッターマット</li><li>木工用接着剤、両面テープ、セロハンテープ</li><li>小さなプラスドライバー</li><li>パソコン(Windows か Mac)、A4を印刷できるプリンター(コンビニの印刷でもよい)</li></ul><p>第5段までは、はんだごてと3Dプリンターを使いません。</p><a class="go sub" href="kousaku-kata.html">✂️ 型紙を開く</a><a class="go" href="#b1">第2段を作る ▶</a>';
 P.innerHTML=h;
 function sum(){var t=0,u=0;DATA.parts.forEach(function(p){var o=!!S.have[p.no];$('[data-p="'+p.no+'"]').classList.toggle('have',o);$('#p'+p.no).checked=o;if(!o){if(p.yen)t+=p.yen*p.qty;else u++;}});
  $('#sum').innerHTML='あと <b>'+yen(t)+'</b>'+(u?' ＋ 値段が要確認の部品 '+u+'種類':'');}
 all('.pt input').forEach(function(b){b.onchange=function(){S.have[b.id.slice(1)]=b.checked;save();sum();};});sum();
}

/* ===== 世の中 ===== */
function vWorld(){
 var L=[['past','#4f8a4a','もうできる'],['now','#c65f12','動きはじめている'],['fut','#2f6b8f','これから']],G={yes:'自分で動かせる',no:'自作プログラムは不可',ask:'店に確認'};
 var NEW=DATA.news.map(function(n){return '<div class="rb"><b>'+E(n.date)+'</b><br>'+E(n.text)+link(n.url,n.src)+'</div>';});
 var h='<h2>世界の新しい動き</h2>'+NEW.slice(0,5).join('')+(NEW.length>5?'<details><summary>もっと見る</summary>'+NEW.slice(5,20).join('')+'</details>':'')+
 '<h2>これからの予定と予測</h2><table>'+DATA.plan.map(function(p){return '<tr><th>'+E(p.date)+'</th><td>'+E(p.text)+'<br>'+link(p.url,p.src)+'</td></tr>';}).join('')+'</table><p class="mini">会社の計画や、調べた会社の予測です。おくれたり、変わったりすることがあります。</p><h2>アンドロイド作りの今</h2>';
 L.forEach(function(l){h+='<div class="lane" style="--c:'+l[1]+'"><h3>'+l[2]+'</h3><ul>'+DATA.status.filter(function(s){return s.when===l[0];}).map(function(s){return '<li><b>'+E(s.text)+'</b><small>'+E(s.sub)+'</small></li>';}).join('')+'</ul></div>';});
 h+='<h2>人に近づいたアンドロイド</h2><p>肌、表情、会話は、人にとても近くなりました。一方で、多くは歩かず、家の仕事もまだできません。</p>'+DATA.life.map(function(r){return '<div class="rb"><b class="nm">'+E(r.name)+'</b><br><span class="p">'+E(r.price)+'</span> <small>'+E(r.sub)+'</small><br>'+E(r.text)+'。'+link(r.url,'出どころ')+'</div>';}).join('')+
 '<h2>予算でできること</h2><table>'+DATA.budget.map(function(b){return '<tr><th>'+E(b[0])+'</th><td>'+E(b[1])+'</td></tr>';}).join('')+'</table><p class="mini">1ドル150円、1元21円で計算した目安です。送料・税・関税・修理は別です。</p><h2>買える人型ロボ</h2><p>安いモデルの多くは、自作のプログラムでは動かせません。頭脳をつなぎたい人は、開発用モデルをえらびます。</p>'+
 DATA.robots.map(function(r){return '<div class="rb"><b class="nm">'+E(r.name)+'</b> <span class="tag '+E(r.program)+'">'+G[r.program]+'</span><br><span class="p">'+E(r.price)+'</span> <small>'+E(r.sub)+'</small><br>'+E(r.text)+'。'+link(r.url,'出どころ')+'</div>';}).join('')+
 '<a class="go sub" href="#c2">買う前に確かめること ▶</a>'+
 '<h2>設計が公開されている自作ロボ</h2>'+DATA.diy.map(function(r){return '<div class="rb"><b class="nm">'+E(r.name)+'</b><br><span class="p">'+E(r.price)+'</span> <small>'+E(r.size)+'・'+E(r.lic)+'</small><br>'+E(r.text)+'。'+link(r.url,'くわしく')+'</div>';}).join('')+
 '<p class="mini">値段は、作った人やサイトの見積もりです。日本で部品を集めると、変わることがあります。</p>'+
 
 '<h2>出どころ</h2><ul>'+DATA.sources.map(function(s){return '<li>'+link(s.url,s.name)+'</li>';}).join('')+'</ul><p class="mini">最終更新：'+E(DATA.updatedAt.replace(/-0?/,'年').replace(/-0?/,'月'))+'日</p>';
 P.innerHTML=h;
}

/* ===== 切りかえ ===== */
function after(){
 all('[data-m]').forEach(function(b){b.onclick=function(){play(b.dataset.m);};});
 all('[data-talk]').forEach(function(b){b.onclick=talk;});
 draw();
}
function show(){
 var h=location.hash.slice(1)||'make',m=/^([a-z])(\d)$/.exec(h),tab=m?'make':h;
 if('speechSynthesis' in window)speechSynthesis.cancel();
 cancelAnimationFrame(raf);now=Object.assign({},HOME);
 if(m&&K[m[1]]&&K[m[1]].steps[m[2]-1])vStep(m[1],m[2]-1);
 else if(h==='spec')vSpec();
 else if(h==='parts'||h==='world'){if(DATA)(h==='parts'?vParts:vWorld)();else P.innerHTML='<p class="empty">読みこめませんでした。電波のよい所で、開き直してください。</p>';}
 else{tab='make';vMake();}
 Array.prototype.forEach.call(document.querySelectorAll('#tabs a'),function(a){var on=a.getAttribute('href')==='#'+tab;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 document.getElementById('back').href=m?'#make':'kousaku.html';
 P.scrollTop=0;after();
}
window.addEventListener('hashchange',show);
show();
fetch('data/android.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){DATA=d;if(!/^#(spec|[a-z]\d)$/.test(location.hash))show();}).catch(function(){});
})();
