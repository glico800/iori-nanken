# 何県かな？

何県か当てるクイズと、日本地図のパズルで、47都道府県をぜんぶ集めるゲームです。

https://glico800.github.io/iori-nanken/

## 遊び方

- **クイズ**（10レベル）: 1回5問。4問正解でクリア。光った県、有名なもの、形などを見て答える
- **パズル**（10レベル）: 県の形のピースを、地図の正しい場所へ動かす。まよっていると、置く場所が光る
- 正解した県や、はめた県は「集めた県」の地図に色がつく。さわると、有名なものと豆知識が見られる
- どのレベルからでも遊べる

## ファイル

素の HTML / CSS / JavaScript だけで、ビルドは不要です。`index.html` をブラウザで開けば動きます。

| ファイル | 役割 |
| --- | --- |
| `index.html` / `style.css` | 画面の骨組みと見た目 |
| `main.js` | ゲーム本体（数字の調整とレベルの中身は、先頭の「ここを かえると あそびかたが かわる」） |
| `data.js` | 県の名前、有名なもの、豆知識 |
| `map.js` | 日本地図の形（`koe/build_map.py` で作成） |
| `voice.js` | 声（base64 の MP3。`koe/gen.py` で作成） |
| `icon.png` / `ogp.png` | アイコンと、シェアしたときの画像 |

遊びやすいように、遠くの小さい島は地図から省いています。沖縄県は九州の近くに、1.5倍の大きさで置いています。

集めた県は、ブラウザの localStorage にだけ保存します。外には送りません。

## クレジット

- 声: [VOICEVOX](https://voicevox.hiroshiba.jp/)（VOICEVOX:四国めたん、VOICEVOX:ずんだもん）
- 地図: 地球地図日本（国土地理院）を加工。データは [dataofjapan/land](https://github.com/dataofjapan/land) から。びわ湖は [Natural Earth](https://www.naturalearthdata.com/)（パブリックドメイン）
- ほかの音は、プログラムでその場で合成しています
