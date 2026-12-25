/* パンラッシュ(本家・秋・冬)で使うお店のデータ。
   以前は外のサーバーから取っていたが、2026年12月に止まっていたため、
   ぷらっとパンと同じ確認済みのデータ(data/aichi-*.json)から作る。 */
(function(){
  'use strict';
  var DAYS='月火水木金土日';
  // 市役所・役場のおよその場所。町どうしの距離の目安にだけ使う(お店の場所ではない)
  var CENTER={'豊田市':[35.0826,137.1561],'岡崎市':[34.9548,137.1744],'安城市':[34.9587,137.0803],'刈谷市':[34.9892,137.0021],'西尾市':[34.8622,137.0617],'碧南市':[34.8847,136.9934],'知立市':[35.0014,137.0503],'高浜市':[34.9276,136.9877],'みよし市':[35.0896,137.0749],'幸田町':[34.8645,137.1656],'豊橋市':[34.7692,137.3914],'豊川市':[34.8268,137.3759],'蒲郡市':[34.8263,137.2197],'新城市':[34.8993,137.4984],'田原市':[34.6688,137.2807],'名古屋市':[35.1815,136.9066],'一宮市':[35.3040,136.8031],'春日井市':[35.2474,136.9722],'長久手市':[35.1839,137.0487],'日進市':[35.1320,137.0394],'半田市':[34.8919,136.9381],'常滑市':[34.8866,136.8323],'大府市':[35.0118,136.9638]};
  var catalog=null;

  // 「月〜水・金」「平日」「土日祝」などを、月=0 … 日=6 の番号に直す。読めなければ null
  function parseDays(t){
    var s=t.replace(/曜日|曜/g,'').replace(/[\s:：]/g,'').replace(/平日/g,'月〜金').replace(/毎日/g,'月〜日').replace(/祝日?/g,'').replace(/[〜~–—-]/g,'〜');
    var out={},m,parts=s.split(/[・,、\/／]/);
    for(var i=0;i<parts.length;i++){
      var p=parts[i];if(!p)continue;
      if((m=p.match(/^([月火水木金土日])〜([月火水木金土日])$/))){
        var a=DAYS.indexOf(m[1]),b=DAYS.indexOf(m[2]);
        for(var k=a;;k=(k+1)%7){out[k]=1;if(k===b)break}
      }else if(/^[月火水木金土日]+$/.test(p)){p.split('').forEach(function(c){out[DAYS.indexOf(c)]=1})}
      else return null;
    }
    var r=Object.keys(out).map(Number);return r.length?r:null;
  }
  // 営業時間の文 → 曜日ごとの[開く分,閉まる分]。はっきり読めないお店は null(「営業時間は要確認」と出す)
  function parseHours(lines){
    var all=null,byDay={},closed={};
    for(var i=0;i<(lines||[]).length;i++){
      var raw=String(lines[i]).replace(/[（(][^）)]*[）)]/g,'').split('。')[0].trim();
      if(/^(モーニング|ランチ|カフェ|イートイン|食パン)|以降/.test(raw))continue;
      if(/頃開店|(営業日|定休日|休業日)は/.test(lines[i])&&!/定休日なし|変動する/.test(lines[i]))return null;
      var only=raw.match(/^営業日\s*(.+)$/);if(only){var od=parseDays(only[1]);if(od)for(var x=0;x<7;x++)if(od.indexOf(x)<0)closed[x]=1;continue}
      var times=raw.match(/\d{1,2}[:：]\d{2}\s*[〜~–—-]\s*翌?\d{1,2}[:：]\d{2}/g);
      if(times){
        var head=raw.slice(0,raw.indexOf(times[0])).replace(/^(ベーカリー|店舗|店頭)/,'').trim();
        if(/毎月|第|冬|夏|頃|から/.test(head))return null;
        var win=times.map(function(x){
          var m=x.match(/(\d{1,2})[:：](\d{2})\s*[〜~–—-]\s*(翌?)(\d{1,2})[:：](\d{2})/),a=+m[1]*60+ +m[2],b=+m[4]*60+ +m[5];
          if(m[3]||b<=a)b+=1440;return [a,b];
        });
        if(!head)all=(all||[]).concat(win);
        else{var ds=parseDays(head);if(!ds)return null;ds.forEach(function(d){byDay[d]=(byDay[d]||[]).concat(win)})}
      }else if(/\d{1,2}[:：]\d{2}/.test(raw)||/売り切れ|完売/.test(raw)&&/\d/.test(raw)){return null} // 終わりの時刻がはっきりしない
      else if(/定休|休み?$/.test(raw)&&!/無休/.test(raw)){
        var c=raw.split(/、/)[0].replace(/第[^・]*?[月火水木金土日]曜?日?/g,'').replace(/その他|ほか|不定休?|定休日?|休み?|年末年始|なし|は/g,'');
        var cd=parseDays(c);if(cd)cd.forEach(function(d){closed[d]=1});
      }
    }
    if(!all&&!Object.keys(byDay).length)return null;
    var out=[];
    for(var d=0;d<7;d++)out[d]=closed[d]?[]:(byDay[d]||(all||[]));
    return out;
  }
  function two(n){return String(n).padStart(2,'0')}
  function clock(m){m%=1440;return two(Math.floor(m/60))+':'+two(m%60)}
  function descriptions(week){return week.map(function(w,d){return DAYS[d]+'曜日: '+(w.length?w.map(function(x){return clock(x[0])+' – '+clock(x[1])}).join(', '):'定休日')})}
  function openNow(week,now){
    var d=(now.getDay()+6)%7,m=now.getHours()*60+now.getMinutes();
    return week[d].some(function(w){return m>=w[0]&&m<w[1]})||week[(d+6)%7].some(function(w){return m+1440>=w[0]&&m+1440<w[1]});
  }
  function getJson(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json()})}

  window.RushData={
    parseHours:parseHours,
    city:function(city){
      catalog=catalog||getJson('./data/static-catalog.json').catch(function(e){catalog=null;throw e});
      return catalog.then(function(c){
        var e=(c.municipalities||[]).find(function(v){return v.prefecture==='愛知県'&&v.city===city});
        if(!e||e.status!=='ready'||!e.file)return [];
        return getJson('./'+e.file).then(function(d){
          var now=new Date();
          return (d.shops||[]).map(function(s,i){
            var week=parseHours(s.openingHours),p={id:s.placeId||city+'|'+s.name,displayName:{text:s.name},formattedAddress:s.address,_city:city,_order:i,_area:s.area||s.landmark||'',_catch:s.catchphrase||''};
            if(week)p.currentOpeningHours={openNow:openNow(week,now),weekdayDescriptions:descriptions(week)};
            if(CENTER[city])p.location={latitude:CENTER[city][0],longitude:CENTER[city][1]};
            return p;
          });
        });
      });
    },
    // 1つの町にかたよらないよう、町ごとに順番に1店ずつ並べる
    mix:function(list,openFirst){
      var rank=function(p){var v=p.currentOpeningHours?p.currentOpeningHours.openNow:null;return openFirst?(v===true?0:v===null?1:2):0};
      var seen={};
      list.slice().sort(function(a,b){return rank(a)-rank(b)||a._order-b._order}).forEach(function(p){seen[p._city]=(seen[p._city]||0)+1;p._turn=seen[p._city]});
      return list.slice().sort(function(a,b){return rank(a)-rank(b)||a._turn-b._turn});
    }
  };
})();
