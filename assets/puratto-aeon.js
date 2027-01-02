/* ぷらっとイオン
   公式の案内(data/aeon.json)+自分で書くカルテ(この端末の中だけ)+ぷらっと東海のほかの項目とのつながり */
(function(){
  var PREFS=['愛知県','岐阜県','三重県','静岡県'],KEY='puratto-aeon-v1',MAX=3;
  var KINDS=[['all','すべて'],['bike','バイクOK'],['roof','☂ 屋根'],['fav','♡ 気になる']];
  var q=new URLSearchParams(location.search);
  var pref=PREFS.indexOf(q.get('pref'))>=0?q.get('pref'):PREFS[0],kind='all';
  var all=[],view=[],cur=-1,top0=0,note='',mine={},came=false,stops=[],near=[],cache={};
  var $=function(i){return document.getElementById(i)};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function safe(u){return /^https:\/\//.test(u||'')?u:''}
  function load(u){return cache[u]||(cache[u]=fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){return d.shops||[]}).catch(function(){delete cache[u];return []}))}
  function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}

  var TT='<a class="tt" href="toyokawa-toyohashi.html"><b>🦊 豊川・豊橋めぐり</b><small>名物・見どころ・パン・ラーメンをまとめて見る ▶</small></a>';

  /* ---- カルテ(決まった項目だけを受け取る) ---- */
  var ITEMS=[['roof','駐輪場の屋根',['あり','なし']],['bike','バイクの停めやすさ',['◎','○','△','不可']],['car','車の停めやすさ',['◎','○','△']],['crowd','混みぐあい',['空き','ふつう','混む']],['power','電源のある席',['あり','なし']],['rest','静かな休けい所',['あり','なし']]];
  function clean(o){
    var r={};if(!o||typeof o!=='object')return r;
    all.forEach(function(x){
      var a=Object.prototype.hasOwnProperty.call(o,x.placeId)?o[x.placeId]:null,b={};if(!a||typeof a!=='object')return;
      ITEMS.forEach(function(t){if(t[2].indexOf(a[t[0]])>=0)b[t[0]]=a[t[0]]});
      if(a.fav===true)b.fav=true;
      if(typeof a.memo==='string'&&a.memo)b.memo=a.memo.slice(0,500);
      if(Array.isArray(a.visits)){var v=a.visits.filter(function(d){return /^\d{4}-\d\d-\d\d$/.test(d)}).slice(-200);if(v.length)b.visits=v}
      if(Object.keys(b).length)r[x.placeId]=b;
    });return r;
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(mine));return true}catch(e){return false}}
  function k(x){return mine[x.placeId]||(mine[x.placeId]={})}
  function g(x){return mine[x.placeId]||{}}

  Promise.all([load('data/aeon.json')]).then(function(r){
    all=r[0];
    try{mine=clean(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){mine={}}
    if(!all.length){$('panel').innerHTML='<p class="empty">データを読みこめませんでした。<br>少し時間をおいて、もう一度開いてください。</p>';return}
    render();
    /* パン・ラーメンのページから来たとき: その館をすぐ開く。「もどる」で元のページへ帰る */
    var id=q.get('id'),n=-1;view.forEach(function(x,i){if(x.placeId===id)n=i});
    if(n>=0){show(n);if(history.length>1&&document.referrer.indexOf(location.origin+'/')===0){came=true;$('back').textContent='← もどる'}}
  });

  /* バイクOK: 自分が停められた館+公式にバイクの案内がある館。自分で「不可」と記録した館は外す */
  function moto(x){var b=g(x).bike;return b==='不可'?'':b?'停めた '+b:(x.moto||'')}
  function list(){return all.filter(function(x){return x.pref===pref&&(kind==='all'||(kind==='bike'?!!moto(x):kind==='roof'?g(x).roof==='あり':!!g(x).fav))})}
  function render(){
    $('prefs').innerHTML=PREFS.map(function(p){return '<button data-p="'+p+'"'+(p===pref?' class="on" aria-pressed="true"':'')+'>'+p.replace('県','')+' <small>'+all.filter(function(x){return x.pref===p}).length+'</small></button>'}).join('');
    $('kinds').innerHTML=KINDS.map(function(t){return '<button data-k="'+t[0]+'"'+(t[0]===kind?' class="on" aria-pressed="true"':'')+'>'+t[1]+'</button>'}).join('');
    try{history.replaceState(null,'','?pref='+encodeURIComponent(pref))}catch(e){}
    $('prefs').hidden=$('kinds').hidden=false;$('prefs').style.display=$('kinds').style.display='';
    view=list();cur=-1;$('pager').hidden=true;$('back').textContent='← もどる';
    var h=view.map(function(x,i){var m=g(x),n=(m.visits||[]).length;
      return '<button class="row" data-i="'+i+'"><span class="nm">'+esc(x.name.replace('イオンモール','').trim())+'</span><small>'+(kind==='bike'?'🛵'+esc(moto(x))+' ':'')+(m.fav?'♥ ':'')+(m.roof==='あり'?'☂ ':'')+(n?'🏅'+n+' ':'')+esc(x.area+(x.ward||''))+'</small></button>'}).join('');
    if(h&&kind==='bike')h='<p class="note">公式にバイクの案内がある館と、カルテで「停めた」と記録した館です。ほかの館が停められないという意味ではありません。</p>'+h;
    if(pref==='愛知県'&&kind==='all')h=TT+h;
    if(!h)h='<p class="empty">'+(kind==='roof'?'屋根ありと記録したモールは、この県にまだありません。<br>くわしい画面のカルテで「あり」を押すと、ここに集まります。':kind==='fav'?'この県で「気になる」はまだありません。':kind==='bike'?'公式にバイクの案内があるモールは、この県にまだ見つかっていません。<br>停められたら、カルテの「バイクの停めやすさ」を押すと、ここに集まります。':'モールの情報は準備中です。')+'</p>';
    h+='<details class="bk"><summary>カルテの控え(機種変更のとき)</summary><p class="note">カルテはこの端末の中だけに保存されます。下の文をコピーして取っておくと、別の端末でもどせます。</p><textarea id="bk" aria-label="カルテの控え"></textarea><div class="two"><button type="button" data-b="out">控えを出す</button><button type="button" data-b="in">控えからもどす</button></div><p class="note" id="bkm" role="status"></p></details>';
    $('panel').innerHTML=h;$('panel').scrollTop=top0;top0=0;
  }
  function fact(t,v,no){return v?'<p class="fact"><b>'+t+'</b>'+esc(v)+'</p>':no?'<p class="fact no"><b>'+t+'</b>'+no+'</p>':''}
  function show(i){
    var x=view[i];if(!x)return;if(cur<0)top0=$('panel').scrollTop;cur=i;stops=[];near=[];
    $('prefs').style.display=$('kinds').style.display='none';
    var map='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.name+' '+x.address);
    $('panel').innerHTML='<div class="card"><h2>'+esc(x.name)+'</h2><div class="addr">📍 '+esc(x.address)+'</div>'+
      '<h3 class="sec">とめる・入る(公式の案内より)</h3>'+fact('🛵 バイク・自転車',x.bike,'要確認')+fact('🚗 車',x.car,'要確認')+fact('💡 ひとこと',x.tip)+
      '<h3 class="sec">自分のカルテ</h3><div id="karte"></div>'+
      '<h3 class="sec">ついでにぷらっと</h3>'+(x.area==='豊川市'?TT:'')+'<div id="near"><p class="note">読みこみ中…</p></div><div id="course"></div>'+
      '<div class="btns"><a href="'+map+'" target="_blank" rel="noopener noreferrer">🗺 地図で見る</a>'+(safe(x.website)?'<a class="sub" href="'+esc(x.website)+'" target="_blank" rel="noopener noreferrer">公式の案内</a>':'')+'</div>'+
      '<div class="srcs"><span>確かめた日 '+esc(x.checkedAt)+'</span>'+(x.sources||[]).filter(safe).map(function(u,n){return '<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">出どころ'+(n+1)+'</a>'}).join('')+'</div>'+
      '<p class="note">イオンの公式アプリではありません。台数や場所は変わるため、お出かけ前に公式の案内でご確認ください。</p></div>';
    $('panel').scrollTop=0;karte(x);course(x);nearby(x);
    $('pager').hidden=false;$('pos').textContent=(i+1)+'/'+view.length;$('prev').disabled=i===0;$('next').disabled=i===view.length-1;$('back').textContent='← 一覧';
  }
  function karte(x){
    var m=g(x),v=m.visits||[],done=v.indexOf(today())>=0;
    $('karte').innerHTML='<div class="two"><button type="button" class="big'+(m.fav?' on':'')+'" data-a="fav" aria-pressed="'+!!m.fav+'">'+(m.fav?'♥ 気になる':'♡ 気になる')+'</button><button type="button" class="big'+(done?' on':'')+'" data-a="visit" aria-pressed="'+done+'">🏅 '+(done?'今日行った':'今日行ったら押す')+'</button></div>'+
      (v.length?'<p class="note">これまで '+v.length+'回・最後は '+esc(v[v.length-1])+'</p>':'')+
      ITEMS.map(function(t){return '<div class="q"><span>'+t[1]+'</span>'+t[2].map(function(o){return '<button type="button" data-q="'+t[0]+'" data-v="'+o+'"'+(m[t[0]]===o?' class="on"':'')+' aria-pressed="'+(m[t[0]]===o)+'">'+o+'</button>'}).join('')+'</div>'}).join('')+
      '<textarea id="memo" maxlength="500" aria-label="メモ" placeholder="メモ(入りやすい入口、休けいの穴場など)">'+esc(m.memo||'')+'</textarea><p class="note" id="sv" role="status">この端末の中だけに保存されます。</p>';
  }
  function saved(ok){var s=$('sv');if(s)s.textContent=ok?'保存しました(この端末の中だけ)。':'この端末では保存できませんでした。'}

  /* ---- ぷらっと東海のほかの項目とのつながり ---- */
  function norm(s){return String(s||'').replace(/[\uFF10-\uFF19]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-65248)}).replace(/[\uFF0D\u2010\u2212\u2013]/g,'-')}
  function nearby(x){
    var src=[['🍞 パン',x.pan],['🍜 ラーメン',x.ramen],['♨ 温泉','spots-onsen.json'],['🚗 道の駅','spots-michi.json'],['🛣 SA・PA','data/sapa.json'],['📷 絶景','spots-meisho.json'],['🦊 名物・見どころ','data/toyokawa-toyohashi.json']];
    Promise.all(src.map(function(s){return s[1]?load(s[1]):[]})).then(function(res){
      if(view[cur]!==x)return;
      var h='',inn='';near=[];
      function row(s,label,inside,noStop){
        var n=near.push(s)-1;
        return '<div class="shop">'+(inside?'<span class="in">館内</span>':'')+'<div>'+esc(s.name)+'<small>'+esc((label?label+'・':'')+(s.landmark||s.catchphrase||''))+(s.checkedAt?' 確認 '+esc(s.checkedAt.slice(5).replace('-','/')):'')+'</small></div>'+(inside||noStop?'':'<button type="button" data-s="'+n+'" aria-pressed="false">+ 寄る</button>')+'</div>';
      }
      res.forEach(function(a,i){
        var t=src[i][0],out=[];
        a.forEach(function(s){
          var ad=norm(s.address);
          if(i<2&&x.match.some(function(m){return ad.indexOf(m)>=0})){inn+=row(s,t,true);return}
          if(ad.indexOf(x.pref)!==0||ad.indexOf(x.area)<0)return;
          if(x.ward&&i<2&&ad.indexOf(x.area+x.ward)<0)return; // 「東区」が「名東区」に当たらないよう市名から比べる
          out.push(s);
        });
        if(out.length)h+='<details><summary>'+t+'('+esc(i<2&&x.ward?x.ward:x.area)+' '+out.length+'件)</summary>'+out.map(function(s){return row(s,'',false,i===4)}).join('')+'</details>';
      });
      $('near').innerHTML=(inn||'')+(h||'')||'<p class="note">つながる場所は準備中です。</p>';
    });
  }
  function course(x){
    if(!stops.length){$('course').innerHTML='<p class="note">「+ 寄る」を押すと、モールまでのコースを地図で開けます('+MAX+'か所まで)。</p>';return}
    var url='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(x.name+' '+x.address)+'&waypoints='+encodeURIComponent(stops.map(function(n){return near[n].name+' '+near[n].address}).join('|'));
    $('course').innerHTML='<div class="course"><b>今日のコース</b><br>今いる場所 → '+stops.map(function(n){return esc(near[n].name)}).join(' → ')+' → '+esc(x.name)+'<div class="btns"><a href="'+esc(url+'&avoid=highways%2Ctolls')+'" target="_blank" rel="noopener noreferrer">🛵 下道で開く</a><a class="sub" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">🚗 高速も使う</a></div><p class="note">「下道」は高速道路と有料道路をさけた車の道順です。125cc以下のバイクが通れないバイパスなどが混じることがあるので、道路の標識にしたがってください。</p></div>';
  }

  $('prefs').addEventListener('click',function(e){var b=e.target.closest('button');if(b){pref=b.dataset.p;render()}});
  $('kinds').addEventListener('click',function(e){var b=e.target.closest('button');if(b){kind=b.dataset.k;render()}});
  $('panel').addEventListener('input',function(e){if(e.target.id==='memo'&&cur>=0){var x=view[cur];k(x).memo=e.target.value;saved(save())}});
  $('panel').addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;var d=b.dataset;
    if(d.i!=null)return show(+d.i);
    if(d.b)return backup(d.b);
    if(cur<0)return;var x=view[cur],m;
    if(d.a){m=k(x);if(d.a==='fav')m.fav=!m.fav;else{var t=today(),v=m.visits||(m.visits=[]),p=v.indexOf(t);if(p>=0)v.splice(p,1);else v.push(t)}var ok=save();karte(x);saved(ok)}
    else if(d.q){m=k(x);if(m[d.q]===d.v)delete m[d.q];else m[d.q]=d.v;var ok2=save();karte(x);saved(ok2)}
    else if(d.s!=null){var n=+d.s,i=stops.indexOf(n);if(i>=0)stops.splice(i,1);else if(stops.length<MAX)stops.push(n);else return;var on=i<0;b.className=on?'on':'';b.textContent=on?'✓ 寄る':'+ 寄る';b.setAttribute('aria-pressed',on);course(x)}
  });
  function backup(w){
    var t=$('bk'),s=$('bkm');
    if(w==='out'){t.value=JSON.stringify(mine);t.select();s.textContent='この文をコピーして、メモ帳などに取っておいてください。';return}
    try{var o=JSON.parse(t.value),c=clean(o);if(!Object.keys(c).length)throw 0;
      Object.keys(c).forEach(function(i){mine[i]=c[i]});var ok=save();render();$('bkm').parentNode.open=true;$('bkm').textContent=ok?Object.keys(c).length+'館のカルテをもどしました。':'この端末では保存できませんでした。'}
    catch(e){s.textContent='読みこめませんでした。控えの文をそのまま貼ってください。'}
  }
  $('prev').onclick=function(){came=false;show(cur-1)};$('next').onclick=function(){came=false;show(cur+1)};
  $('back').addEventListener('click',function(e){if(cur<0)return;e.preventDefault();if(came){came=false;history.back()}else render()});
})();
