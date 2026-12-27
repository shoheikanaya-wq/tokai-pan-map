// ぷらっと工作 アンドロイド  体のプログラム  2.0
// 対象: Arduino Uno R4 Minima(5V で動く Uno 型)
// パソコンの android.py から角度を受け取り、サーボ4個と目のLEDを動かします。
#include <Servo.h>

// ===== 自分の体に合わせて直すところ =====
// 順番: 首の左右, 首の上下, 左腕, 右腕
const int PIN[4]    = {3, 5, 6, 9};
int CENTER[4]       = {90, 90, 165, 15};  // 「0度」のときのサーボの角度(まっすぐにならない時に直す)
const int DIR[4]    = {1, 1, -1, 1};      // 逆に動く時は 1 と -1 を入れかえる
const int LOW_[4]   = {-60, -20, 0, 0};   // 動いてよいはんい(小さい方)
const int HIGH_[4]  = {60, 25, 150, 150}; // 動いてよいはんい(大きい方)
const int EYE[2]    = {10, 11};           // 目のLED

const float STEP_DEG = 6.0;          // 1回(20ミリ秒)に動く角度の上限 = 1秒に300度まで
const unsigned long REST_MS = 3000;  // 3秒命令がなければ、力をぬいて休む

Servo servo[4];
float nowDeg[4]  = {0, 0, 0, 0};
float goalDeg[4] = {0, 0, 0, 0};
bool working = false;
unsigned long lastCmd = 0, lastTick = 0;
char line[40];
byte len = 0;

int toServo(int i) {
  return constrain((int)round(CENTER[i] + DIR[i] * nowDeg[i]), 0, 180);
}

void wake() {
  if (working) return;
  for (int i = 0; i < 4; i++) {
    servo[i].write(toServo(i));   // 角度を決めてから力を入れる(急に動かないように)
    servo[i].attach(PIN[i], 500, 2400);
    servo[i].write(toServo(i));
  }
  working = true;
}

void rest() {
  if (!working) return;
  for (int i = 0; i < 4; i++) servo[i].detach();
  working = false;
}

void handle() {
  if (line[0] == '?') {
    Serial.println("ANDROID 2");
  } else if (line[0] == 'A') {      // センサーの値を返す(A0=さわる, A1=筋肉)
    char out[24];
    snprintf(out, sizeof(out), "A %d %d", analogRead(A0), analogRead(A1));
    Serial.println(out);
  } else if (line[0] == 'S') {
    for (int i = 0; i < 4; i++) goalDeg[i] = nowDeg[i];
    rest();
  } else if (line[0] == 'P') {
    int v[5];
    if (sscanf(line + 1, "%d %d %d %d %d", &v[0], &v[1], &v[2], &v[3], &v[4]) != 5) return;
    for (int i = 0; i < 4; i++) goalDeg[i] = constrain(v[i], LOW_[i], HIGH_[i]);
    for (int i = 0; i < 2; i++) digitalWrite(EYE[i], v[4] ? HIGH : LOW);
    lastCmd = millis();
    wake();
  }
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 2; i++) {
    pinMode(EYE[i], OUTPUT);
    digitalWrite(EYE[i], HIGH);   // 目が光ったら、書き込みは成功
  }
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') {
      line[len] = 0;
      if (len) handle();
      len = 0;
    } else if (c != '\r') {
      if (len < sizeof(line) - 1) line[len++] = c;
      else len = 0;
    }
  }
  if (working && millis() - lastTick >= 20) {
    lastTick = millis();
    for (int i = 0; i < 4; i++) {
      nowDeg[i] += constrain(goalDeg[i] - nowDeg[i], -STEP_DEG, STEP_DEG);
      servo[i].write(toServo(i));
    }
    if (millis() - lastCmd > REST_MS) rest();
  }
}
