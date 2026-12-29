# せりふの 一覧。 名前: (だれ, せりふ, はやさ)。ここを かえて gen.py を うごかすと 声が かわる
import os, re
METAN, ZUNDA = 2, 3
L = {}
SUF = {'県': 'けん', '都': 'と', '府': 'ふ', '道': ''}
rows = [l for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data.js')) if re.search(r'\|\d\|', l)]
for i, l in enumerate(rows):                      # 県の 名前
    name = re.sub('^const PREFS = `', '', l).split('|')[0]
    L[f'p{i}'] = (METAN, name + '！', 1.15)
for i, a in enumerate(['北海道', '東北', '関東', '中部', '近畿', '中国', '四国', '九州、沖縄']): L[f'a{i}'] = (METAN, a + ('' if i == 0 else '地方') + '！', 1.15)
for i, t in enumerate(['せいかい！', 'すごーい！', 'やるねえ！', 'ピンポーン！', 'かっこいい！', 'ものしり！', 'ばっちり！', 'てんさい！']): L[f'good{i}'] = (ZUNDA, t, 1.2)
L['go'] = (ZUNDA, 'しゅっぱーつ！', 1.2)
L['all5'] = (ZUNDA, 'ぜんぶ正解！パーフェクト！', 1.15)
L['lvup'] = (ZUNDA, 'レベルクリア！', 1.15)
L['done'] = (ZUNDA, 'かんせーい！', 1.15)
L['japan'] = (ZUNDA, '全国制覇！すごーい！', 1.1)
