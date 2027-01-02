/* ぷらっと東海 メイン共通の画面(SA・PA 道の駅/温泉/ドライブ/絶景/不動産)
   各ページは window.PURATTO に設定を書いてから、このファイルを読み込む。 */
(function(){
  var C=window.PURATTO||{};
  var PREFS=C.prefs||['愛知県','岐阜県','三重県','静岡県']; // ページごとにタブを変えられる(例: 港)
  var KINDS=C.kinds||null; // [['all','すべて'],['SA','SA'],...] または null
  var q=new URLSearchParams(location.search);
  var pref=PREFS.indexOf(q.get('pref'))>=0?q.get('pref'):PREFS[0];
  var kindKeys=KINDS?KINDS.map(function(k){return k[0]}):['all'];
  var kind=kindKeys.indexOf(q.get('kind'))>=0?q.get('kind'):'all';
  var all=[],view=[],cur=-1,listTop=0;
  var $=function(id){return document.getElementById(id)};
  /* 「気になる保存」と「行ってきたスタンプ」(C.mine を書いたページだけ。端末の中にだけ保存する) */
  var M=C.mine||null,mine={fav:{},stamp:{}};
  function mload(){try{var o=JSON.parse(localStorage.getItem('puratto-mine-'+M.key)||'{}');mine.fav=o.fav||{};mine.stamp=o.stamp||{}}catch(e){}}
  function msave(){try{localStorage.setItem('puratto-mine-'+M.key,JSON.stringify(mine))}catch(e){}}
  if(M)mload();
  function isFav(x){return !!(M&&x.placeId&&mine.fav[x.placeId])}
  function isDone(x){return !!(M&&x.placeId&&mine.stamp[x.placeId])}
  function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
  function progress(){
    if(!M)return '';
    var n=all.filter(isDone).length,here=all.filter(function(x){return x.pref===pref}),k=here.filter(isDone).length;
    return '<p class="prog">🏅 スタンプ '+n+' / '+all.length+'(この県 '+k+' / '+here.length+')</p>';
  }
  function mineBtns(x){
    if(!M||!x.placeId)return '';
    return '<div class="mine"><button type="button" class="mb" data-m="fav"></button><button type="button" class="mb" data-m="stamp"></button></div>';
  }
  function paintMine(x){
    var f=document.querySelector('.mb[data-m="fav"]'),t=document.querySelector('.mb[data-m="stamp"]');
    if(f){f.textContent=isFav(x)?'♥ 保存ずみ':'♡ 気になる';f.setAttribute('aria-pressed',isFav(x))}
    if(t){t.textContent=isDone(x)?'🏅 行ってきた':'🏅 行ってきたら押す';t.setAttribute('aria-pressed',isDone(x))}
  }
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function safeUrl(u){return /^https:\/\//.test(u||'')?u:''}
  function kcls(x){return C.kindClass?C.kindClass(x):'tag'}
  function facts(x){if(!C.facts)return '';var h='';C.facts.forEach(function(f){var v=x[f[0]];if(v)h+='<dt>'+esc(f[1])+'</dt><dd>'+esc(v)+'</dd>'});return h?'<dl class="facts">'+h+'</dl>':''}
  function srcs(x){var a=(x.sources||[]).map(safeUrl).filter(Boolean);if(!a.length&&!x.checkedAt)return '';return '<div class="srcs">'+(x.checkedAt?'<span>確かめた日 '+esc(x.checkedAt)+'</span>':'')+a.map(function(u,i){return '<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">出どころ'+(i+1)+'</a>'}).join('')+'</div>'}
  function caution(){return C.caution?'<p class="caution">'+esc(C.caution)+'</p>':''}
  function load(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){return null})}

  document.title=C.title||document.title;
  $('title').textContent=(C.emoji?C.emoji+' ':'')+(C.title||'');
  if(!KINDS)$('kinds').style.display='none';

  Promise.all((C.sources||[]).map(function(s){return load(s.url)})).then(function(res){
    res.forEach(function(d,i){
      if(!d||!d.shops)return;
      var src=C.sources[i];
      d.shops.forEach(function(x){
        var p=(x.pref&&PREFS.indexOf(x.pref)>=0)?x.pref:PREFS.filter(function(P){return (x.address||'').indexOf(P)===0})[0];
        if(!p)return;
        var y={};for(var k in x)y[k]=x[k];
        y.pref=p;y._note=d.attribution||'';
        if(src.kind)y.kind=src.kind;
        all.push(y);
      });
    });
    if(!all.length){$('panel').innerHTML='<p class="empty">データを読みこめませんでした。<br>少し時間をおいて、もう一度開いてください。</p>';return}
    render();
  });

  function setUrl(){try{history.replaceState(null,'','?pref='+encodeURIComponent(pref)+(kind!=='all'?'&kind='+kind:''))}catch(e){}}
  function tabs(){
    $('prefs').innerHTML=PREFS.map(function(p){
      var n=all.filter(function(x){return x.pref===p}).length;
      return '<button data-p="'+p+'"'+(p===pref?' class="on" aria-pressed="true"':'')+'>'+(C.prefLabel?esc(C.prefLabel(p)):p.replace('県',''))+' <small>'+n+'</small></button>'}).join('');
    if(KINDS)$('kinds').innerHTML=KINDS.map(function(k){return '<button data-k="'+k[0]+'"'+(k[0]===kind?' class="on" aria-pressed="true"':'')+'>'+k[1]+'</button>'}).join('');
  }
  function group(x){return C.group?C.group(x):(x.area||'')}
  function filtered(){
    var a=all.filter(function(x){return x.pref===pref&&(kind==='all'||(kind==='fav'?isFav(x):kind==='done'?isDone(x):kcls(x)===kind))});
    var order=C.groupOrder||function(){return 0};
    a.forEach(function(x,i){x._i=i});
    a.sort(function(x,y){return (order(x)-order(y))||(group(x)<group(y)?-1:group(x)>group(y)?1:x._i-y._i)});
    return a;
  }
  function render(){
    tabs();setUrl();view=filtered();cur=-1;$('pager').hidden=true;$('back').textContent='← もどる';
    if(!view.length&&(kind==='fav'||kind==='done')){$('panel').innerHTML=progress()+'<p class="empty">'+(kind==='fav'?'この県で、気になる保存はまだありません。<br>くわしい画面の「♡ 気になる」を押すと、ここに集まります。':'この県で、スタンプはまだありません。<br>行ってきたら、くわしい画面の「🏅 行ってきたら押す」を押してください。')+'</p>';return}
    if(!view.length){$('panel').innerHTML='<p class="empty">'+(C.prefs?'ここ':'この県')+'の'+esc(C.noun||'データ')+'は準備中です。<br>少しずつ増えていきます。</p>';return}
    var h=caution()+progress(),g=null;
    view.forEach(function(x,i){
      var grp=group(x);
      if(grp!==g){h+='<h3 class="grp">'+esc((C.groupIcon?C.groupIcon(x):'📍')+' '+grp)+'</h3>';g=grp}
      var nm=x.direction?x.name.replace(/[((][^))]*[))]$/,''):x.name;
      h+='<button class="row" data-i="'+i+'">'+(x.kind?'<span class="k '+kcls(x)+'">'+esc(x.kind)+'</span>':'')+'<span class="nm">'+esc(nm)+'</span>'+
        (x.direction?'<span class="dir">'+esc(x.direction)+'</span>':'<small>'+esc((isFav(x)?'♥ ':'')+(isDone(x)?'🏅 ':'')+(C.rowRight?C.rowRight(x):''))+'</small>')+'</button>';
    });
    $('panel').innerHTML=h;$('panel').scrollTop=listTop;listTop=0;
  }
  function show(i){
    if(cur<0)listTop=$('panel').scrollTop;
    cur=i;var x=view[i];if(!x)return;
    var map='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.name.replace(/[((].*?[))]/g,' ')+' '+(x.address||''));
    var web=safeUrl(x.website);
    var h='<div class="card">'+caution()+'<div class="meta">'+(x.kind?'<span class="k '+kcls(x)+'">'+esc(x.kind)+'</span>':'')+
      (x.direction?'<span class="dir">'+esc(x.direction)+'</span>':'')+'<span class="area">'+esc(x.area)+'</span>'+
      (x.road?'<span class="road">'+esc(x.road)+'</span>':'')+'</div>'+
      '<h2>'+esc(x.name)+'</h2><div class="cat">'+esc(x.catchphrase)+'</div>'+
      '<div class="chips">'+(x.highlights||[]).map(function(t){return '<span>'+esc(t)+'</span>'}).join('')+'</div>'+
      (x.stops&&x.stops.length?'<ol class="stops">'+x.stops.map(function(t){return '<li>'+esc(t)+'</li>'}).join('')+'</ol>':'')+
      (x.openingHours&&x.openingHours.length?'<div class="hours">🕒 '+x.openingHours.map(esc).join('<br>')+'</div>':'')+
      facts(x)+
      (x.address?'<div class="addr">📍 '+esc(x.address)+'</div>':'')+srcs(x)+'<div class="spacer"></div>'+
      mineBtns(x)+'<div class="btns">'+(x.address?'<a href="'+map+'" target="_blank" rel="noopener noreferrer">🗺 地図で見る</a>':'')+(web?'<a class="sub" href="'+esc(web)+'" target="_blank" rel="noopener noreferrer">'+esc(C.webLabel||'くわしく')+'</a>':'')+'</div>'+
      '<p class="note">'+esc(x._note)+'</p></div>';
    $('panel').innerHTML=h;$('panel').scrollTop=0;paintMine(x);
    $('pager').hidden=false;$('pos').textContent=(i+1)+'/'+view.length;
    $('prev').disabled=i===0;$('next').disabled=i===view.length-1;
    $('back').textContent='← 一覧';
  }
  $('prefs').addEventListener('click',function(e){var b=e.target.closest('button');if(b){pref=b.dataset.p;render()}});
  $('kinds').addEventListener('click',function(e){var b=e.target.closest('button');if(b){kind=b.dataset.k;render()}});
  $('panel').addEventListener('click',function(e){
    var m=e.target.closest('.mb');
    if(m&&M&&cur>=0){var x=view[cur];if(x&&x.placeId){var id=x.placeId;
      if(m.dataset.m==='fav'){if(mine.fav[id])delete mine.fav[id];else mine.fav[id]=today()}
      else{if(mine.stamp[id])delete mine.stamp[id];else mine.stamp[id]=today()}
      msave();paintMine(x)}return}
    var b=e.target.closest('.row');if(b)show(+b.dataset.i)});
  $('prev').onclick=function(){show(cur-1)};$('next').onclick=function(){show(cur+1)};
  $('back').addEventListener('click',function(e){if(cur>=0){e.preventDefault();render()}});
})();
