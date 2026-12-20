# 進みぐあい: fudosan-minato-mirai

docs/auto/common.md の「毎回かならず前に進める」のとおりに、毎回の始めに読み、終わりに書きかえる。

## 次にやること
- ページの中身を読める手段(web-fetch エージェントを親が直接呼ぶ)で、下の「下調べの候補」を公式ページで確かめて足す。分身(fork)のエージェントはページを読めないので、読む作業は親が自分でやる
- 亀山鈴鹿線バイパス(mirai)は12/22に開通。12/22以降に done:true に直す

## 記録
- 2026-12-20: 0件(ページ本文を読む手段が許可待ちで止まり、広島港・那覇港のPDFを読めなかった。確かめられない件は足さない)
- 2026-12-19: 工作1件追加(瀬戸蔵ミュージアム)・未来は亀山鈴鹿線の日時を再確認(変更なし)/不動産・港・ストイックは0件(ページ本文を読む手段が限られ、確かめられなかった)
- 2026-12-19: このファイルを作成

## 下調べの候補
- 港: 広島港 https://www.pref.hiroshima.lg.jp/uploaded/attachment/670275.pdf 、那覇港 https://nahaport.jp/userfiles/files/20262027omote.pdf (どちらも検索で見つけただけ・未読)
- 不動産: 碧南市・豊川市・三島市・沼津市・各務原市が未掲載(未確認)
- ストイック: 大垣市総合体育館トレーニングルーム(公式URL未確認)、鈴鹿市の体育館 https://www.garden.suzuka.mie.jp/wp/wp-content/uploads/riyoukitei_taiikukan_20240401.pdf (未読)
- 工作: 関鍛冶伝承館は2027-03-31まで改装で休館中(再開後に追加)

## 使えた出典
- https://www.aichinow.pref.aichi.jp/spots/detail/19/ (愛知県の観光サイト。開館時間・料金・休みが読める)
- https://www.kankou-gifu.jp/spot/detail_1179.html (岐阜県観光連盟。休館情報が読める)
- https://www.pref.mie.lg.jp/TOPICS/m0038700145.htm (三重県の道路開通のお知らせ)

## 手順の改善メモ
- 2026-12-20は web-fetch が許可待ち(PROVENANCE_REQUIRED)で止まった。同じURLの再送はしない。許可が出る回にまとめて読む
- 検索で見つけたURLを web-fetch エージェントに渡すと読める。URLなしで頼むと探せない。fork のエージェントは読めないので使わない
