# 声を 作る。lines.py の せりふ → voice.js（VOICEVOX core 0.16.4、vvm 0.16.0 の 0.vvm、lameenc が 必要）
import glob,io,base64,wave,os,pickle,sys,numpy as np,lameenc
from multiprocessing import Pool
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from lines import L
def init():
    global S
    from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
    o=Onnxruntime.load_once(filename=glob.glob('/home/user/work/vv/voicevox_onnx*/lib/*.so.1.17.3')[0])
    S=Synthesizer(o,OpenJtalk(glob.glob('/home/user/work/vv/open_jtalk_dic*')[0]),cpu_num_threads=1)
    with VoiceModelFile.open('/home/user/work/dl/0.vvm') as f:S.load_voice_model(f)
def one(a):
    k,(who,t,sp)=a;q=S.create_audio_query(t,who)
    q.speed_scale=sp;q.intonation_scale=1.25;q.pre_phoneme_length=.04;q.post_phoneme_length=.08;q.output_sampling_rate=24000
    w=wave.open(io.BytesIO(S.synthesis(q,who)));x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
    x=x/max(np.abs(x).max(),1e-6)*.5;i=np.where(np.abs(x)>.01)[0];x=x[max(0,i[0]-480):i[-1]+1400]
    r=np.sqrt((x[np.abs(x)>.02]**2).mean());x=np.tanh(x*.17/r*1.1)*.95        # 声の 大きさを そろえる
    e=lameenc.Encoder();e.set_bit_rate(48);e.set_in_sample_rate(24000);e.set_channels(1);e.set_quality(2);e.silence()
    return k,base64.b64encode(bytes(e.encode((x*32767).astype('<i2').tobytes())+e.flush())).decode(),round(len(x)/24000,2),'/'.join(''.join(m.text for m in p.moras)+str(p.accent) for p in q.accent_phrases)
if __name__=='__main__':
    P='/home/user/work/nanken.pkl';C=pickle.load(open(P,'rb')) if os.path.exists(P) else {}
    todo=[a for a in L.items() if C.get(a[0],(0,))[0]!=a[1]]
    with Pool(4,init) as p:
        for a,r in zip(todo,p.map(one,todo,chunksize=4)):C[a[0]]=(a[1],r)
    pickle.dump(C,open(P,'wb'));R=[C[k][1] for k in L]
    print(len(R),'clips',sum(r[2] for r in R),'sec',' | '.join(f'{k}:{n}({d})' for k,_,d,n in R))
    open(os.path.join(H,'..','voice.js'),'w').write('// 声：VOICEVOX:四国めたん、VOICEVOX:ずんだもん\n// p＋番号＝県の 名前、a＋番号＝地方の 名前。ほかは main.js の say を 見てね\nconst VOICE = {\n'+',\n'.join(f'"{k}": "{b}"' for k,b,_,_ in R)+'\n};\n')
