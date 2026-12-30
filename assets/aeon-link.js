/* パン・ラーメンの市町村ページから、近くのイオンモール(ぷらっとイオン)へ行くボタン
   市内にイオンがあればその館、なければとなりの市町の館を出す。どちらもなければ何も出さない */
(function(){
  var NEAR={
    '愛知県':{'豊田市':['okazaki','nagakute'],'日進市':['nagakute'],'瀬戸市':['nagakute'],'尾張旭市':['nagakute'],'安城市':['okazaki'],'幸田町':['okazaki'],'西尾市':['okazaki'],'蒲郡市':['toyokawa'],'新城市':['toyokawa'],'豊橋市':['toyokawa'],'刈谷市':['higashiura'],'大府市':['higashiura','odaka'],'半田市':['higashiura','tokoname'],'阿久比町':['higashiura','tokoname'],'知多市':['tokoname'],'武豊町':['tokoname'],'美浜町':['tokoname'],'東海市':['odaka'],'豊明市':['odaka'],'稲沢市':['kisogawa'],'江南市':['fuso','kisogawa'],'犬山市':['fuso'],'大口町':['fuso'],'清須市':['noritake'],'飛島村':['chaya']},
    '岐阜県':{'多治見市':['toki'],'可児市':['toki'],'瑞浪市':['toki'],'岐阜市':['kakamigahara'],'岐南町':['kakamigahara'],'笠松町':['kakamigahara'],'関市':['kakamigahara'],'坂祝町':['kakamigahara'],'安八町':['ogaki'],'神戸町':['ogaki'],'垂井町':['ogaki'],'養老町':['ogaki'],'輪之内町':['ogaki'],'瑞穂市':['ogaki'],'池田町':['ogaki']},
    '三重県':{'川越町':['yokkaichikita'],'朝日町':['yokkaichikita','kuwana'],'菰野町':['yokkaichikita'],'いなべ市':['toin'],'亀山市':['suzuka','tsuminami'],'松阪市':['meiwa','tsuminami'],'玉城町':['meiwa'],'伊勢市':['meiwa'],'多気町':['meiwa']}
  };
  var PILL='display:inline-flex;align-items:center;min-height:40px;padding:0 13px;border:2px solid #a0308c;border-radius:999px;background:#fff;color:#7d1f6c;font-size:14px;font-weight:800;text-decoration:none';
  var data=null;
  function load(){return data||(data=fetch('data/aeon.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){return d.shops||[]}).catch(function(){data=null;return []}))}
  /* box: ボタンを入れる空の要素 */
  window.purattoAeon=function(box,pref,city){
    if(!box)return;var key=pref+city;box.dataset.key=key;box.textContent='';
    load().then(function(all){
      if(box.dataset.key!==key)return;
      var hit=all.filter(function(x){return x.pref===pref&&x.area===city}),own=hit.length>0;
      if(!own){var ids=(NEAR[pref]||{})[city]||[];hit=all.filter(function(x){return ids.indexOf(x.placeId.replace('aeon-',''))>=0})}
      box.textContent='';if(!hit.length)return;
      box.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0';
      var many=hit.length>2,t=document.createElement(many?'button':'b');
      if(many){ // 名古屋市のように館が多い町は、1つのボタンにまとめて、押したら館を出す
        t.type='button';t.textContent='🛒 近くのイオン '+hit.length+'館 ▼';t.style.cssText=PILL+';cursor:pointer';t.setAttribute('aria-expanded','false');
        t.onclick=function(){var open=t.getAttribute('aria-expanded')!=='true';t.setAttribute('aria-expanded',String(open));t.textContent='🛒 近くのイオン '+hit.length+'館 '+(open?'▲':'▼');box.querySelectorAll('a').forEach(function(a){a.style.display=open?'inline-flex':'none'})};
      }else{t.textContent='🛒 近くのイオン';t.style.cssText='font-size:13px;color:#5d3a1a'}
      box.appendChild(t);
      hit.forEach(function(x){
        var a=document.createElement('a');a.href='aeon.html?pref='+encodeURIComponent(x.pref)+'&id='+encodeURIComponent(x.placeId);
        a.textContent=x.name.replace('イオンモール','').replace('Nagoya Noritake Garden','ノリタケ').trim()+(own||x.area.indexOf(x.name.replace('イオンモール','').trim())===0?'':'('+x.area+')')+' ▶';
        a.style.cssText=PILL;if(many)a.style.display='none';
        box.appendChild(a);
      });
    });
  };
})();
