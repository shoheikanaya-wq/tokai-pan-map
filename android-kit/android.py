# -*- coding: utf-8 -*-
"""ぷらっと工作 アンドロイド  頭脳のプログラム  2.0
使い方(パソコンの黒い画面で):
  python android.py sim          画面の中の体
  python android.py arduino      机の上の体(Arduino)
  python android.py none         体なし(文字だけ)
  python android.py r1 --port enp2s0   市販の人型(Unitree R1 / G1 の開発用モデルだけ。手をふるだけ)
うしろに付けられるもの:
  --test   会話はせず、うごきを順番に試す(試運転)
  --mute   声を出さない
  --ear    マイクで聞く(vosk と sounddevice が必要)
  --mane   カメラで見て、人の動きをまねる(mediapipe と pose_landmarker_lite.task が必要)
  --touch  さわられたら反応する(Arduino の A0 に感圧センサー)
  --muscle 筋肉の合図で右うでを動かす(Arduino の A1 に筋電センサー)
           ※ センサーを体にはる間は、コンセントにつながった機器を全部外すこと
  --port COM3   Arduino のつなぎ口(人型ロボの時は、有線LANの名前)を自分で決める
ライセンス: CC BY 4.0(ぷらっと東海 ぷらっと工作)
"""
import argparse, json, math, os, re, sys, threading, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SETTEI = os.path.join(HERE, "settei.json")   # 仕様(名前・性格など)
KIOKU = os.path.join(HERE, "kioku.json")     # 会話の記録(このパソコンの中だけ)
OBOE = os.path.join(HERE, "oboe.json")       # 「おぼえて」と言われたこと(同じく中だけ)
POSE_MODEL = os.path.join(HERE, "pose_landmarker_lite.task")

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

    def pose(self, j, eye):
        self._send("P %d %d %d %d %d\n" % (round(j["pan"]), round(j["tilt"]), round(j["left"]), round(j["right"]), eye))

    def sensors(self):
        """センサーの値(さわる, 筋肉)。0〜1023"""
        with self.lock:
            self.s.reset_input_buffer()
            self.s.write(b"A\n")
            w = self.s.readline().split()
        return (int(w[1]), int(w[2])) if len(w) == 3 and w[0] == b"A" else None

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
        self.lock, self.stopped = threading.RLock(), False
        body.pose(self.now, 1)

    def play(self, name, wait=False):
        if name not in MOVES:
            return
        if hasattr(self.body, "gesture"):   # 自分のうごきを持っている体
            self.body.gesture(name)
            return
        with self.lock:
            self.cancel()
            self.halt.clear()
            self.stopped = False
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

    def follow(self, target, speed=8):
        """まねる・筋肉の合図: 目標へ少しずつ近づける(1回に speed 度まで)"""
        with self.lock:
            if self.stopped or (self.thread and self.thread.is_alive()):
                return
            for k, v in target.items():
                lo, hi = LIMIT[k]
                d = min(hi, max(lo, v)) - self.now[k]
                self.now[k] += max(-speed, min(speed, d))
            self.body.pose(self.now, 1)

    def cancel(self):
        if self.thread and self.thread.is_alive():
            self.halt.set()
            self.thread.join(1)

    def stop(self):
        with self.lock:
            self.stopped = True
            self.cancel()
            self.body.stop()

# ===== 4. 頭脳 =====
class Brain:
    def __init__(self, spec):
        self.spec, self.log, self.warned = spec, load_json(KIOKU, []), False
        self.facts = load_json(OBOE, [])
        self.system = (
            "あなたは「%(name)s」という名前のロボットです。役目は%(role)s。話し方は%(tone)s。"
            "日本語で、2文までで短く答えます。絵文字や記号は使いません。"
            "人間のふりはしません。知らないことは「分かりません」と言います。"
            "病気・法律・お金の大事な判断は、専門の人に聞くようにすすめます。"
            "返事のいちばん前に、合ううごきを1つだけ [ ] で書きます。使えるうごき: " % spec
            + "、".join(MOVES) + "。例: [うなずく]はい、分かりました。")

    def think(self, text):
        system = self.system
        if self.facts:
            system += "おぼえていること: " + " / ".join(self.facts) + "。関係があるときだけ使います。"
        msgs = [{"role": "system", "content": system}] + self.log[-12:] + [{"role": "user", "content": text}]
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

    def remember(self, text):
        self.facts = (self.facts + [text[:100]])[-50:]
        with open(OBOE, "w", encoding="utf-8") as f:
            json.dump(self.facts, f, ensure_ascii=False, indent=1)

    def forget(self, everything=False):
        self.log = []
        if everything:
            self.facts = []
        for p in [KIOKU] + ([OBOE] if everything else []):
            if os.path.exists(p):
                os.remove(p)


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

# ===== 6. 目とはだ(まねる・さわる・筋肉) =====
def pose_to_joints(p):
    """カメラに写った人の点から、ロボットの角度を決める。鏡のように、向かい合って同じ側が動く"""
    out = {}
    for shoulder, wrist, joint in ((11, 15, "right"), (12, 16, "left")):   # 人の左うで→ロボットの右うで
        a, b = p[shoulder], p[wrist]
        if min(a.visibility, b.visibility) > 0.5:
            out[joint] = math.degrees(math.atan2(abs(b.x - a.x), b.y - a.y))   # 真下が0、真上が180
    if min(p[0].visibility, p[7].visibility, p[8].visibility) > 0.5:
        half = abs(p[7].x - p[8].x) / 2
        if half > 0.005:
            out["pan"] = -45 * max(-1, min(1, (p[0].x - (p[7].x + p[8].x) / 2) / half))
    return out


def start_mane(player):
    if not os.path.exists(POSE_MODEL):
        sys.exit("pose_landmarker_lite.task が、android.py と同じフォルダにありません。")
    import cv2
    import mediapipe as mp
    from mediapipe.tasks import python as tasks
    from mediapipe.tasks.python import vision
    with open(POSE_MODEL, "rb") as f:
        opt = vision.PoseLandmarkerOptions(base_options=tasks.BaseOptions(model_asset_buffer=f.read()),
                                           running_mode=vision.RunningMode.VIDEO)
    cam = cv2.VideoCapture(int(os.environ.get("CAMERA", "0")))
    if not cam.isOpened():
        sys.exit("カメラが開けません。ほかのアプリがカメラを使っていないか、許可がオンか見てください。")
    print("カメラで見ています(映像は保存しません)")

    def loop():
        t0, seen = time.time(), time.time()
        with vision.PoseLandmarker.create_from_options(opt) as lm:
            while True:
                ok, img = cam.read()
                if not ok:
                    time.sleep(0.05)
                    continue
                img = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
                r = lm.detect_for_video(img, int((time.time() - t0) * 1000))
                j = pose_to_joints(r.pose_landmarks[0]) if r.pose_landmarks else {}
                if j:
                    seen = time.time()
                    player.follow(j)
                elif time.time() - seen > 1:      # 人がいなくなったら、もとの姿勢へ
                    player.follow(HOME, 3)
    threading.Thread(target=loop, daemon=True).start()


def read_idle(board, ch):
    """何もしていない時の値をはかり、反応する境目を決める"""
    vals = []
    end = time.time() + 3
    while time.time() < end:
        v = board.sensors()
        if v:
            vals.append(v[ch])
        time.sleep(0.02)
    if not vals:
        sys.exit("センサーの値が読めません。body.ino の新しい版を書きこんでください。")
    line = max(vals) + 80
    if line > 1000:
        sys.exit("センサーの値が高すぎます。線がぬけていないか見てください。")
    return line


def start_sensor(board, player, touch, muscle, show):
    lines = {}
    if touch:
        print("さわらずに、3秒待ってください…")
        lines[0] = read_idle(board, 0)
    if muscle:
        print("うでの力をぬいて、3秒待ってください…")
        lines[1] = read_idle(board, 1)
    print("準備ができました。")

    def loop():
        since, n = None, 0
        while True:
            try:
                v = board.sensors()
            except Exception as e:
                print("\n※ センサーとの通信が切れました: %s" % e)
                return
            if v and touch:
                if v[0] > lines[0]:
                    since = since or time.time()
                elif since:                       # はなした時に反応する。長くさわると、ばんざい
                    player.play("ばんざい" if time.time() - since > 1 else "うなずく")
                    since = None
            if v and muscle:
                player.follow({"right": 90 if v[1] > lines[1] else 0}, 6)
            n += 1
            if v and show and n % 25 == 0:
                print("さわる %4d(境目 %s) 筋肉 %4d(境目 %s)" % (v[0], lines.get(0, "-"), v[1], lines.get(1, "-")))
            time.sleep(0.02)
    threading.Thread(target=loop, daemon=True).start()

# ===== 7. 動かす =====
def main():
    ap = argparse.ArgumentParser(description="ぷらっと工作 アンドロイド")
    ap.add_argument("body", nargs="?", default="sim", choices=["sim", "arduino", "none", "r1", "g1"])
    ap.add_argument("--test", action="store_true")
    ap.add_argument("--mute", action="store_true")
    ap.add_argument("--ear", action="store_true")
    ap.add_argument("--mane", action="store_true")
    ap.add_argument("--touch", action="store_true")
    ap.add_argument("--muscle", action="store_true")
    ap.add_argument("--port")
    a = ap.parse_args()
    senses = a.mane or a.touch or a.muscle
    if senses and a.body in ("r1", "g1", "none"):
        ap.error("--mane --touch --muscle は、sim か arduino の体で使います")
    if a.mane and a.muscle:
        ap.error("--mane と --muscle は、いっしょに使えません")
    if a.muscle:
        print("⚠ 筋電センサーを使います。パソコンの充電器、ACアダプター、モニターなど、コンセントにつながる線を全部外してください。")
        if input("全部外したら「はい」と入れてください> ").strip() != "はい":
            sys.exit("やめました。")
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

    if a.touch or a.muscle:
        start_sensor(body if a.body == "arduino" else ArduinoBody(a.port), player, a.touch, a.muscle, a.test)
    if a.mane:
        start_mane(player)

    try:
        if a.test and senses:
            print("試しています。終わるときは Ctrl と C をいっしょにおします。")
            while True:
                time.sleep(1)
        if a.test:
            for name in ["手をふる"] if hasattr(body, "gesture") else MOVES:
                print("試運転:", name)
                player.play(name, wait=True)
                time.sleep(0.5)
            print("試運転が終わりました。")
            return
        brain = Brain(spec)
        act("手をふる", spec["greeting"])
        print("(「とまれ」で体を止める /「おぼえて〇〇」で覚える /「わすれて」で会話の記録、「ぜんぶわすれて」で全部を消す /「おわり」で終わる)")
        while True:
            text = (ear.listen() if ear else input("あなた> ")).strip()
            if not text:
                continue
            if text in ("おわり", "終わり"):
                break
            if text in ("とまれ", "止まれ", "ストップ"):
                player.stop()
                print("体を止めました。")
            elif text in ("うごいて", "動いて"):
                player.stopped = False
                act("うなずく", "はい、動きます。")
            elif re.match(r"(おぼえて|覚えて)[、。:：\s]*\S", text):
                brain.remember(re.sub(r"^(おぼえて|覚えて)[、。:：\s]*", "", text))
                act("うなずく", "はい、おぼえました。")
            elif text in ("ぜんぶわすれて", "全部忘れて"):
                brain.forget(True)
                act("うなずく", "おぼえたことも、全部消しました。")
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
