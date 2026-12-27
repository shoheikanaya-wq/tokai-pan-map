# -*- coding: utf-8 -*-
"""ぷらっと工作 アンドロイド  頭脳のプログラム  1.0
使い方(パソコンの黒い画面で):
  python android.py sim          画面の中の体
  python android.py arduino      机の上の体(Arduino)
  python android.py none         体なし(文字だけ)
  python android.py r1 --port enp2s0   市販の人型(Unitree R1 / G1 の開発用モデルだけ。手をふるだけ)
うしろに付けられるもの:
  --test   会話はせず、うごきを順番に試す(試運転)
  --mute   声を出さない
  --ear    マイクで聞く(vosk と sounddevice が必要)
  --port COM3   Arduino のつなぎ口(人型ロボの時は、有線LANの名前)を自分で決める
ライセンス: CC BY 4.0(ぷらっと東海 ぷらっと工作)
"""
import argparse, json, os, re, sys, threading, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SETTEI = os.path.join(HERE, "settei.json")   # 仕様(名前・性格など)
KIOKU = os.path.join(HERE, "kioku.json")     # 会話の記録(このパソコンの中だけ)

# ===== 1. 仕様 =====
SPEC = {
    "name": "ロボ",
    "role": "話し相手",
    "tone": "やさしく、ていねいに",
    "greeting": "こんにちは。準備ができました。",
    "model": "gemma3:4b",
}

def load_json(path, default):
    try:
        with open(path, encoding="utf-8-sig") as f:
            return json.load(f)
    except FileNotFoundError:
        return default
    except ValueError:
        print("※ %s の書き方がこわれています。はじめの設定で動かします。" % os.path.basename(path))
        return default

# ===== 2. うごき表 =====
# pan  首の左右(+が本人の左)   tilt 首の上下(+が下)
# left / right 腕(0が下、90が前、150が上)   数字は角度、先頭は秒
HOME = {"pan": 0, "tilt": 0, "left": 0, "right": 0}
LIMIT = {"pan": (-60, 60), "tilt": (-20, 25), "left": (0, 150), "right": (0, 150)}
MOVES = {
    "うなずく": [(0.3, {"tilt": 20}), (0.3, {"tilt": 0}), (0.3, {"tilt": 20}), (0.3, {"tilt": 0})],
    "くびをふる": [(0.3, {"pan": 25}), (0.5, {"pan": -25}), (0.5, {"pan": 25}), (0.3, {"pan": 0})],
    "手をふる": [(0.8, {"right": 140}), (0.3, {"right": 110}), (0.3, {"right": 140}),
                 (0.3, {"right": 110}), (0.3, {"right": 140}), (0.8, {"right": 0})],
    "ばんざい": [(1.0, {"left": 150, "right": 150}), (0.6, {}), (1.0, {"left": 0, "right": 0})],
    "考える": [(0.6, {"pan": 25, "tilt": -15, "right": 60}), (1.0, {}), (0.6, {"pan": 0, "tilt": 0, "right": 0})],
    "左を見る": [(0.6, {"pan": 45}), (0.8, {}), (0.6, {"pan": 0})],
    "右を見る": [(0.6, {"pan": -45}), (0.8, {}), (0.6, {"pan": 0})],
}

# ===== 3. 体(つなぎ目) =====
# 新しい体を足すときは、pose(角度) と stop() と close() を持つ class を1つ書くだけ。

class NoBody:
    """体なし"""
    def pose(self, j, eye): pass
    def stop(self): pass
    def close(self): pass


SIM_XML = """
<mujoco model="puratto-android">
  <option timestep="0.005" integrator="implicitfast"/>
  <visual><global offwidth="960" offheight="960"/><headlight ambient=".45 .45 .45" diffuse=".5 .5 .5"/></visual>
  <asset>
    <texture type="skybox" builtin="gradient" rgb1="1 .96 .87" rgb2=".9 .8 .65" width="64" height="64"/>
    <texture name="g" type="2d" builtin="checker" rgb1=".80 .66 .48" rgb2=".76 .62 .44" width="128" height="128"/>
    <material name="desk" texture="g" texrepeat="8 8"/>
  </asset>
  <default><geom contype="0" conaffinity="0" density="150"/>
    <joint damping="0.02" armature="0.001"/><position kp="1.5" dampratio="1"/></default>
  <worldbody>
    <light pos=".3 -.3 1" dir="-.2 .2 -1"/>
    <geom type="plane" size=".5 .5 .01" material="desk"/>
    <camera name="front" pos="0.62 0.22 0.33" xyaxes="-0.334 0.943 0 -0.24 -0.085 0.967"/>
    <geom name="body" type="box" size=".04 .06 .065" pos="0 0 .065" rgba=".98 .97 .93 1"/>
    <geom type="box" size=".001 .03 .018" pos=".041 0 .08" rgba=".48 .29 .13 1"/>
    <body pos="0 0 .13"><joint name="pan" axis="0 0 1" range="-60 60"/>
      <geom type="cylinder" size=".013 .018" pos="0 0 .018" rgba=".35 .35 .38 1"/>
      <body pos="0 0 .04"><joint name="tilt" axis="0 1 0" range="-20 25"/>
        <geom type="box" size=".035 .045 .04" pos="0 0 .04" rgba=".98 .97 .93 1"/>
        <geom type="box" size=".001 .038 .024" pos=".036 0 .045" rgba=".16 .13 .11 1"/>
        <geom name="eyeL" type="sphere" size=".008" pos=".037 .02 .048" rgba=".4 .9 1 1"/>
        <geom name="eyeR" type="sphere" size=".008" pos=".037 -.02 .048" rgba=".4 .9 1 1"/>
      </body></body>
    <body pos="0 .066 .108"><joint name="left" axis="0 -1 0" range="0 150"/>
      <geom type="box" size=".0125 .003 .045" pos="0 0 -.035" rgba=".85 .44 .12 1"/></body>
    <body pos="0 -.066 .108"><joint name="right" axis="0 -1 0" range="0 150"/>
      <geom type="box" size=".0125 .003 .045" pos="0 0 -.035" rgba=".85 .44 .12 1"/></body>
  </worldbody>
  <actuator>
    <position name="pan" joint="pan"/><position name="tilt" joint="tilt"/>
    <position name="left" joint="left"/><position name="right" joint="right"/>
  </actuator>
</mujoco>
"""

class SimBody:
    """画面の中の体(MuJoCo)"""
    def __init__(self, window=True):
        import math
        import mujoco
        self.mj, self.rad = mujoco, math.radians
        self.m = mujoco.MjModel.from_xml_string(SIM_XML)
        self.d = mujoco.MjData(self.m)
        self.eye_ids = [self.m.geom(n).id for n in ("eyeL", "eyeR")]
        self.lock, self.alive, self.view = threading.Lock(), True, None
        if window:
            import mujoco.viewer
            self.view = mujoco.viewer.launch_passive(self.m, self.d, show_left_ui=False, show_right_ui=False)
            c = self.view.cam
            c.lookat[:] = [0, 0, 0.12]
            c.distance, c.azimuth, c.elevation = 0.65, 200, -12
            self.t = threading.Thread(target=self._loop, daemon=True)
            self.t.start()

    def _loop(self):
        while self.alive and self.view.is_running():
            t0 = time.time()
            with self.lock, self.view.lock():
                for _ in range(4):
                    self.mj.mj_step(self.m, self.d)
            self.view.sync()
            time.sleep(max(0, 0.02 - (time.time() - t0)))

    def pose(self, j, eye):
        with self.lock:
            for k in HOME:
                self.d.actuator(k).ctrl[0] = self.rad(j[k])
            for g in self.eye_ids:
                self.m.geom_rgba[g] = [.4, .9, 1, 1] if eye else [.1, .2, .25, 1]

    def stop(self): pass

    def close(self):
        self.alive = False
        if self.view:
            self.t.join(1)
            self.view.close()
            time.sleep(0.5)   # 窓が閉じるのを待つ


class ArduinoBody:
    """机の上の体(USBでつないだArduino)"""
    def __init__(self, port=None):
        import serial
        from serial.tools import list_ports
        ports = [port] if port else [p.device for p in list_ports.comports() if p.vid]
        if not ports:
            sys.exit("Arduino が見つかりません。USBケーブルをさしなおしてください(充電専用のケーブルでは動きません)。")
        self.s, self.lock = None, threading.Lock()
        for p in ports:
            try:
                s = serial.Serial(p, 115200, timeout=0.5, write_timeout=2)
            except (serial.SerialException, OSError):
                continue
            end = time.time() + 6
            while time.time() < end:
                s.write(b"?\n")
                if b"ANDROID" in s.readline():
                    self.s = s
                    break
            if self.s:
                print("体につながりました(%s)" % p)
                break
            s.close()
        if not self.s:
            sys.exit("体のプログラム(body.ino)から返事がありません。Arduino IDE のシリアルモニターを閉じて、もう一度書き込んでください。")

    def _send(self, text):
        with self.lock:
            self.s.write(text.encode("ascii"))
            self.s.reset_input_buffer()

    def pose(self, j, eye):
        self._send("P %d %d %d %d %d\n" % (round(j["pan"]), round(j["tilt"]), round(j["left"]), round(j["right"]), eye))

    def stop(self): self._send("S\n")

    def close(self):
        self.stop()
        self.s.close()


class UnitreeBody:
    """市販の人型(Unitree の開発用モデル)。公式の unitree_sdk2py を使う。
    安全のため、歩く・立つ・力をぬく命令は入れていない。使うのは、公式の「手をふる」だけ。"""
    def __init__(self, kind, port):
        if not port:
            sys.exit("--port で、ロボットとつないだ有線LANの名前を書いてください(例: --port enp2s0)")
        from importlib import import_module
        from unitree_sdk2py.core.channel import ChannelFactoryInitialize
        print("人型ロボを動かします。まわり2メートルに人・物がなく、停止係がリモコンを持っていることを確かめてください。")
        if input("よければ「はい」と入れてください> ").strip() != "はい":
            sys.exit("やめました。")
        ChannelFactoryInitialize(0, port)
        self.c = import_module("unitree_sdk2py.%s.loco.%s_loco_client" % (kind, kind)).LocoClient()
        self.c.SetTimeout(10.0)
        self.c.Init()

    def gesture(self, name):
        if name == "手をふる":
            self.c.WaveHand()

    def pose(self, j, eye): pass
    def stop(self): self.c.StopMove()
    def close(self): pass


class Player:
    """うごき表をなめらかに再生する"""
    def __init__(self, body):
        self.body, self.now, self.thread, self.halt = body, dict(HOME), None, threading.Event()
        body.pose(self.now, 1)

    def play(self, name, wait=False):
        if name not in MOVES:
            return
        if hasattr(self.body, "gesture"):   # 自分のうごきを持っている体
            self.body.gesture(name)
            return
        self.cancel()
        self.halt.clear()
        self.thread = threading.Thread(target=self._run, args=(MOVES[name],), daemon=True)
        self.thread.start()
        if wait:
            self.thread.join()

    def _run(self, steps):
        try:
            for sec, target in steps:
                start, n = dict(self.now), max(1, int(sec / 0.02))
                goal = dict(start)
                for k, v in target.items():
                    lo, hi = LIMIT[k]
                    goal[k] = min(hi, max(lo, v))
                for i in range(1, n + 1):
                    if self.halt.is_set():
                        return
                    r = i / n
                    r = r * r * (3 - 2 * r)
                    self.now = {k: start[k] + (goal[k] - start[k]) * r for k in start}
                    self.body.pose(self.now, 1)
                    time.sleep(0.02)
        except Exception as e:
            print("\n※ 体との通信が切れました: %s" % e)

    def cancel(self):
        if self.thread and self.thread.is_alive():
            self.halt.set()
            self.thread.join(1)

    def stop(self):
        self.cancel()
        self.body.stop()

# ===== 4. 頭脳 =====
class Brain:
    def __init__(self, spec):
        self.spec, self.log, self.warned = spec, load_json(KIOKU, []), False
        self.system = (
            "あなたは「%(name)s」という名前のロボットです。役目は%(role)s。話し方は%(tone)s。"
            "日本語で、2文までで短く答えます。絵文字や記号は使いません。"
            "人間のふりはしません。知らないことは「分かりません」と言います。"
            "病気・法律・お金の大事な判断は、専門の人に聞くようにすすめます。"
            "返事のいちばん前に、合ううごきを1つだけ [ ] で書きます。使えるうごき: " % spec
            + "、".join(MOVES) + "。例: [うなずく]はい、分かりました。")

    def think(self, text):
        msgs = [{"role": "system", "content": self.system}] + self.log[-12:] + [{"role": "user", "content": text}]
        data = json.dumps({"model": self.spec["model"], "messages": msgs, "stream": False}).encode()
        url = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434") + "/api/chat"
        try:
            req = urllib.request.Request(url, data, {"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=180) as r:
                raw = json.load(r)["message"]["content"]
        except Exception as e:
            if not self.warned:
                self.warned = True
                print("※ 会話AI(Ollama)につながらないので、練習用の返事で動きます。(%s)" % e)
            return self.practice(text)
        move, say = split_move(raw)
        self.log += [{"role": "user", "content": text}, {"role": "assistant", "content": "[%s]%s" % (move, say)}]
        self.log = self.log[-200:]
        with open(KIOKU, "w", encoding="utf-8") as f:
            json.dump(self.log, f, ensure_ascii=False, indent=1)
        return move, say

    def practice(self, text):
        for words, move, say in (
            (("こんにちは", "おはよう", "こんばんは", "ばいばい", "さようなら"), "手をふる", "こんにちは。%sです。" % self.spec["name"]),
            (("やった", "できた", "うれしい"), "ばんざい", "やりましたね。"),
            (("いや", "だめ", "ちがう"), "くびをふる", "ちがうのですね。"),
            (("？", "?", "なに", "どう", "なぜ"), "考える", "うーん。会話AIをつなぐと、答えられるようになります。"),
        ):
            if any(w in text for w in words):
                return move, say
        return "うなずく", "はい。「%s」ですね。" % text

    def forget(self):
        self.log = []
        if os.path.exists(KIOKU):
            os.remove(KIOKU)


def split_move(raw):
    """AIの返事を「うごき」と「せりふ」に分ける"""
    raw = re.sub(r"<think>.*?</think>", "", raw, flags=re.S)
    move = "うなずく"
    for tag in re.findall(r"[\[［【](.*?)[\]］】]", raw):
        if tag.strip() in MOVES:
            move = tag.strip()
            break
    say = re.sub(r"[\[［【].*?[\]］】]|[*#_`]", "", raw).strip()
    return move, say or "はい。"

# ===== 5. 口と耳 =====
def speak(text):
    try:
        import pyttsx3
        e = pyttsx3.init()
        for v in e.getProperty("voices"):
            tag = ("%s %s %s" % (v.id, v.name, v.languages)).lower()
            if re.search(r"ja[-_]jp|japanese|haruka|ayumi|kyoko|日本", tag):
                e.setProperty("voice", v.id)
                break
        e.say(text)
        e.runAndWait()
        e.stop()
    except Exception as err:
        print("※ 声が出せません: %s" % err)
        return False
    return True


class Ear:
    def __init__(self):
        import queue
        import sounddevice
        import vosk
        vosk.SetLogLevel(-1)
        print("耳を準備しています(はじめての時は、日本語の聞き取りデータを取りこみます)")
        self.sd, self.q = sounddevice, queue.Queue()
        self.rec = vosk.KaldiRecognizer(vosk.Model(lang="ja"), 16000)

    def listen(self):
        while not self.q.empty():
            self.q.get()
        self.rec.Reset()
        print("あなた(話してください)> ", end="", flush=True)
        with self.sd.RawInputStream(samplerate=16000, blocksize=4000, dtype="int16", channels=1,
                                    callback=lambda b, *a: self.q.put(bytes(b))):
            while True:
                if self.rec.AcceptWaveform(self.q.get()):
                    text = json.loads(self.rec.Result())["text"].replace(" ", "")
                    if text:
                        print(text)
                        return text

# ===== 6. 動かす =====
def main():
    ap = argparse.ArgumentParser(description="ぷらっと工作 アンドロイド")
    ap.add_argument("body", nargs="?", default="sim", choices=["sim", "arduino", "none", "r1", "g1"])
    ap.add_argument("--test", action="store_true")
    ap.add_argument("--mute", action="store_true")
    ap.add_argument("--ear", action="store_true")
    ap.add_argument("--port")
    a = ap.parse_args()
    spec = dict(SPEC)
    spec.update({k: str(v) for k, v in load_json(SETTEI, {}).items() if k in SPEC and v})
    ear = Ear() if a.ear else None
    if a.body == "arduino":
        body = ArduinoBody(a.port)
    elif a.body in ("r1", "g1"):
        body = UnitreeBody(a.body, a.port)
    else:
        body = SimBody() if a.body == "sim" else NoBody()
    player = Player(body)
    voice = not a.mute

    def act(move, say):
        nonlocal voice
        print("%s [%s]> %s" % (spec["name"], move, say))
        player.play(move)
        if voice:
            voice = speak(say)

    try:
        if a.test:
            for name in ["手をふる"] if hasattr(body, "gesture") else MOVES:
                print("試運転:", name)
                player.play(name, wait=True)
                time.sleep(0.5)
            print("試運転が終わりました。")
            return
        brain = Brain(spec)
        act("手をふる", spec["greeting"])
        print("(「とまれ」で体を止める /「わすれて」で記録を消す /「おわり」で終わる)")
        while True:
            text = (ear.listen() if ear else input("あなた> ")).strip()
            if not text:
                continue
            if text in ("おわり", "終わり"):
                break
            if text in ("とまれ", "止まれ", "ストップ"):
                player.stop()
                print("体を止めました。")
            elif text in ("わすれて", "忘れて"):
                brain.forget()
                act("うなずく", "会話の記録を消しました。")
            else:
                act(*brain.think(text))
    except (KeyboardInterrupt, EOFError):
        print()
    finally:
        player.stop()
        body.close()


if __name__ == "__main__":
    main()
