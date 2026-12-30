# ぷらっと豊川・豊橋(1日1回)

先に docs/auto/common.md を読む。「不動産・港・未来・ストイック・工作」の回(docs/auto/fudosan-minato-mirai.md)の**最初の作業**として進める。画面は toyokawa-toyohashi.html。画面は変えず、データだけを育てる。

## 目的(2026-12-30 章平)

豊川市と豊橋市は穴場かもしれない。お店や行くところをたくさん載せて、「行ってみたい」と思えるページにする。

## 担当ファイル

- data/toyokawa-toyohashi.json だけ
- このページは、ほかのファイルも読んで一緒に出している(パン data/aichi-toyokawa.json・data/aichi-toyohashi.json、ラーメン data/ramen/aichi-toyokawa.json・ramen-aichi-toyohashi.json、温泉・道の駅・絶景・ドライブの spots-*.json、data/sapa.json)。これらは別の作業の担当なので変えない。**パン屋・ラーメン屋は、このファイルに入れない**

## データの形

既存と同じ。新しい項目名は作らない。新しい件は shops の最後に足す。
{"placeId":"hm-英小文字","name","kind","area","address","openingHours":[],"website","catchphrase","tip","highlights":[],"sources":[],"checkedAt":"YYYY-MM-DD"}

- kind は「名物」(食べる店・おみやげ)、「見る・遊ぶ」、「ひと休み」(カフェ・足湯など)のどれか
- area は「豊川市」か「豊橋市」だけ。address は「愛知県豊川市…」のように県から書く
- website は sources の1つ目と同じ。食べログ・Retty のURLは入れない
- catchphrase は1文。tip は行く人の役に立つこと1つ(駐車場、混む時間、近くの寄り道など)。highlights は2〜4個
- 営業時間は公式で確かめたものだけ。それ以外は「○○は要確認」

## 毎回やること(ブランチ auto/toyokawa-toyohashi-YYYYMMDD)

1. **3件足す**(確かめられたのが1〜2件でも、その分だけ出す)
   - 先に progress(fudosan-minato-mirai.md)の「下調べの候補」の「豊川・豊橋」を使う。なければ探す
   - 件数の少ない市と kind から選ぶ
   - 探す言葉の例: 「豊川市 ○○ 2026」「豊橋市 ○○ 2026」。○○は、いなり寿司・和菓子・ちくわ・カレーうどん・喫茶店・公園・神社・資料館・直売所・体験・夜景 など。前回と同じ言葉は使わない
   - 読みやすかった出典: ほの国 https://honokuni.com/ (日付つき)、豊橋観光コンベンション協会 https://www.honokuni.or.jp/toyohashi/ 、豊川市観光協会 https://www.toyokawa-map.net/ 、愛知県の観光サイト https://aichinow.pref.aichi.jp/ 。日付のないページは、営業の確認には使わない
   - WebSearch の extended は、この作業では4回まで(ほかの作業の分を残す)
2. 足す前に確かめる
   - **市をまちがえない**。豊川市と豊橋市はとなりどうしで、紹介記事の市が違っていることがある(うなぎの伊勢梅は、豊川市と紹介されたが豊橋市だった)。住所を2つ以上の情報で合わせる
   - 引っこし・閉店がないか。同じ名前の別の店(支店)と混ざっていないか
   - 上の「担当ファイル」に書いた、ほかのファイルにも同じ場所がないか(名前の書き方が違うことがあるので、住所でも見る)
3. 1件も足せないときは、checkedAt がいちばん古い3件を確かめ直す(common.md の決まりのとおり)
4. 確認: スマホ幅で toyokawa-toyohashi.html?pref=愛知県豊川市 と ?pref=愛知県豊橋市 を開き、足した件が出て、エラーがないこと

## ここまで来たら切りかえる

- 終わりのない作業にしない。このファイルの件数が**豊川市40件・豊橋市40件**になったら、章平に1回知らせ、そのあとは足すのをやめて、週1回(日曜日)に checkedAt の古い5件を確かめ直すだけにする
- 同じ市で3回続けて新しい件が見つからなければ、40件に届かなくても、その市は終わりにする

## 自動で反映してよい範囲

- common.md の a〜e をすべて満たし、変わったのが data/toyokawa-toyohashi.json だけのとき
- 閉店した件を外す、内容を書きかえるときは、承認待ちのPRにする
