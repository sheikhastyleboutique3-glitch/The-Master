<div align="center">

<img src="docs/banner.svg" alt="BENE GESSERIT: Autonomous Intelligence System" width="100%"/>

<br/>

![version](https://img.shields.io/badge/version-1.3.0-c9a24b?style=for-the-badge&labelColor=07070a)
![platform](https://img.shields.io/badge/Android-PWA-c9a24b?style=for-the-badge&logo=android&logoColor=c9a24b&labelColor=07070a)
![languages](https://img.shields.io/badge/ar%20·%20en%20·%20fr-RTL%20ready-c9a24b?style=for-the-badge&labelColor=07070a)
![build](https://img.shields.io/badge/build%20step-none-c9a24b?style=for-the-badge&labelColor=07070a)
![deps](https://img.shields.io/badge/runtime%20deps-0-c9a24b?style=for-the-badge&labelColor=07070a)

**A personal training platform for attention, memory, voice, observation and strategic judgement.**
Designed for the **HONOR 400**. Private by default. Disciplined by design.

[Install](#-install) · [Features](#-features) · [Architecture](#-architecture) · [Honest limits](#-what-is-real-and-what-is-not) · [Roadmap](#-roadmap) · [العربية](#-بالعربية)

</div>

---

## ✦ Why this exists

Most "brain training" apps are games with a score. This one is a curriculum with a coach.
**The Master** sets a mission, measures you with published formulas, shows its arithmetic, adapts the difficulty, and tells you what to fix next. It never claims to read minds.

> **Principle:** observation is not interpretation. Facial expressions, gaze, voice and posture never prove lying, intent or personality. The app teaches you to *notice, then ask*.

---

## ✦ Features

### New in 1.3: a learning Brain and the Seven Kingdoms

**🧠 The Brain**: a learning model on your phone with **7 kingdoms of the mind** (Mind, Memory, Voice, Sight, Strategy, Calm, Mastery). Each kingdom is a small neural network (11 inputs, 8 neurons) trained by gradient descent on every session you finish. Before each session it forecasts your score; afterwards it compares and learns, so its forecast error is an honest out-of-sample measure. It learns your best difficulty (the level forecast to give ~75 % success), your best training hour, and plans what to train next. You can let it set your exercise difficulty (versioned, rollback-able). Agents and the Live Master can read it.
In tests on a simulated learner, its forecast error fell from about 10 points to 3 as it learned, and it found the learner's true best hour.

**♛ Seven Kingdoms (alpha)**: a turn-based strategy game. You rule one of six kingdoms around the Sun Throne; 21 lands, 40 turns, win with 11 lands. Raise troops, fortify, move, attack, and make alliances. The six AI rulers share one mind trained by **reinforcement learning** (linear Q-learning): they pre-train on 400 practice games, keep learning from every game against you, and remember whether you keep your alliances. Three levels: Novice, Adept, Master. Results count toward your Kingdom of Strategy.
In tests, training cut a rule-based opponent's wins at Adept from 12 to 4 out of 90 games, while Novice stays beatable.

### New in 1.2: the Live Master 🎧

A voice-first tutor that **talks to you directly**, listens, answers, and teaches like a live coach. Open **🎧 Live Master** in the bottom bar and press Start.

| Engine (chosen automatically) | What you get |
|---|---|
| **Gemini Live** | Natural speech in both directions like a phone call, its own voice, live camera frames, and app tools (lessons, progress, scoring, goals). |
| **OpenAI Realtime** | Natural speech over WebRTC; you can interrupt by speaking; "Let it see" sends a photo. |
| **Any chat model + phone voice** | Streamed answers spoken sentence by sentence, phone speech recognition, tool calls. |
| **Offline teacher** (no internet) | Explains lessons aloud, asks true/false questions, runs spoken drills (memory, attention, reasoning, observation, Stroop, negotiation, breathing), scores you. |

Session types: **Teach me**, **free coaching**, **spoken drills**, **language practice** (Arabic, English, French). Say "repeat", "slower" or "stop" at any time. Transcripts are saved to Conversations. Sessions stop automatically after 15 minutes to cap API costs.
**Setup for real-time voice:** Network → tap **Gemini Live** or **OpenAI Realtime** → paste your API key → choose a passphrase → Save.

### New in 1.1

| | |
|---|---|
| ✉ **Conversations & agents** | Chat with the Master and 6 specialist agents, or build your own. Attach files and photos, keep conversation history. Agents can **act in the app** (open screens and lessons, search sources, save goals and notes) using tool calls, the same way Kiro uses tools. |
| 🎧 **Speaks and listens** | Hands-free voice conversation: it listens, answers aloud in Arabic, English or French, then listens again until you stop. |
| 👁 **Sees** | With your permission it takes one camera snapshot, measures it on-device (MediaPipe) and, if you connected one, asks your vision model. |
| 🤖 **Companion robot** | A small animated robot on every screen with 8 expressions (idle, happy, concerned, thinking, speaking, listening, alert, sleeping). It reacts to your results even when hidden, and in the APK sends a daily reminder while the app is closed. |
| ◉ **Real face & posture analysis** | 478-point face landmarks, iris-based gaze, head pose, blink rate and shoulder tilt with MediaPipe, bundled offline in the APK. |
| 🔐 **Encrypted vault** | Optional AES-GCM encryption of all training data with a lock screen. |
| ⇄ **Integrations** | Webhooks to Zapier, Make, n8n, IFTTT, Home Assistant or Google Sheets; Android share-sheet in and out. |
| 📱 **Native Android** | Native speech recognition, proximity / light / gyroscope / barometer through a custom sensor bridge, haptics, notifications. |

<table>
<tr>
<td width="50%" valign="top">

### 🎓 Training Academy
4 levels, 16 lessons: **Foundation → Advanced → Elite → Master**.
Each lesson shows the objective, the science, the exercise, the scoring formula, a mistake analysis, recommendations and the next challenge.

### 🧠 Cognitive Training
Schulte grid · digit span · Stroop · pattern completion (with time pressure) · n-back · paced breathing · self-assessment calibration.

### ♟ Strategic Simulation
Negotiation decision tree where each choice changes the next situation, ending in a path review and risk rating.

</td>
<td width="50%" valign="top">

### 🎙 Voice Laboratory
Volume, pitch, pauses, pace and filler words in Arabic, English and French. Six situations from confidence to public speaking. Audio is analysed on the device and never stored.

### 🗣 Voice Learning
The Master speaks through Android text-to-speech. You repeat, and a similarity score tells you how close you were.

### 👁 Observation & Camera Labs
Quiz: *observation or interpretation?* plus clarifying-question scenarios. Camera lab measures steadiness and framing.

</td>
</tr>
<tr>
<td valign="top">

### 🔬 Research Intelligence
Live queries to **OpenAlex**, **Wikipedia** and **Hugging Face**. Every result carries its source, its class (scholarly, encyclopedia, community), an *unverified* badge and an *outdated* flag. Reports are saved with source links.

### ∞ Evolution Engine
Self-audit → discovery → sandbox test → **your approval** → versioned release → rollback.

</td>
<td valign="top">

### 🔐 Security & Privacy
Consent before any capture, a visible recording indicator, streams stop when you leave a screen, HTTPS-only gateway with daily limits and logs, encrypted API keys, permission audit, retention control.

### 📊 Analytics
Daily and weekly performance, per-skill scores with trends, consistency, milestones, weakness detection. Scoring rules are shown, not hidden.

</td>
</tr>
</table>

### All 19 screens

| | | | | |
|---|---|---|---|---|
| ✦ Welcome | ◈ Command Center | 🎧 Live Master | ✉ Conversations | ⌬ Academy |
| ◉ Camera Lab | ♪ Voice Lab | ◎ Observation Lab | ✧ Cognitive | ♞ Strategy |
| ⌕ Research | ∞ Evolution | ▥ Analytics | ⌁ Device Diagnostics | ⇄ Network & AI |
| ⛨ Security | ⚙ Settings | 🧠 The Brain | ♛ Seven Kingdoms | |

---

## ✦ Install

> Camera, microphone and encryption require **HTTPS** (or `localhost`).

**1. Host it** (any static host, no build):

| Host | Steps |
|---|---|
| GitHub Pages | Settings → Pages → deploy from branch, root folder |
| Netlify Drop | Drag the folder onto [app.netlify.com/drop](https://app.netlify.com/drop) |
| Cloudflare Pages | Connect the repo, build command empty, output `/` |

**2. Install on the phone:** open the URL in Chrome → ⋮ → **Install app**.

**Android APK:** every push to `main` builds a debug-signed APK in GitHub Actions and publishes it under **[Releases](../../releases)**. Download it on the phone, allow "Install unknown apps" for your browser, and open the file. Voice dictation through browser speech recognition is not available inside the Android WebView, so use the typed-text fallback or the PWA in Chrome for that feature.

<details>
<summary><b>Build the APK yourself</b></summary>

```bash
npm install && node scripts/prepare-www.js
npx cap add android && python3 scripts/patch-android.py && npx cap sync android
cd android && ./gradlew assembleDebug      # app/build/outputs/apk/debug/app-debug.apk
```

</details>

<details>
<summary><b>Run locally</b></summary>

```bash
python3 -m http.server 8080      # then open http://localhost:8080
```

</details>

---

## ✦ Architecture

```mermaid
flowchart LR
  subgraph Device["📱 On the phone (everything private)"]
    UI["15 screens<br/>ui.js · screens.js"]
    EX["Exercises & labs<br/>exercises.js · labs.js"]
    CORE["Pure logic<br/>core.js<br/>scoring · difficulty · sandbox · vault"]
    ST[("localStorage<br/>profile · history · versions")]
    UI --> EX --> CORE
    UI --> ST
    HW["Camera · Mic · Sensors<br/>consent + indicator"] --> EX
  end
  GW{{"HTTPS gateway<br/>allow-list · limits · log"}}
  UI --> GW
  GW -. optional .-> R["OpenAlex · Wikipedia · Hugging Face"]
  GW -. optional, your key .-> AI["Your AI provider<br/>(OpenAI-compatible)"]
```

### The Evolution Engine

```mermaid
flowchart LR
  A["Self-audit<br/>of your history"] --> P["Proposal"]
  D["Online discovery"] --> P
  P --> S["Sandbox test<br/>on a cloned state"]
  S -->|fails| X["Rejected"]
  S -->|passes| H{"Your approval"}
  H -->|no| X
  H -->|yes| V["New version + audit log"]
  V --> R["Rollback any time"]
```

Proposals can only toggle training-behaviour flags. They cannot touch permissions, network settings, keys or security policy. A test suite enforces this.

### Agents

| Agent | Where it lives in v1.0 |
|---|---|
| **Master Coach** | Mission selection, adaptive difficulty, recommendations, long-term profile |
| **Neuro Intelligence** | Cognitive exercises and Academy levels 1 to 3 |
| **Human Observation** | Observation quiz, camera lab, strict no-labelling rules |
| **Voice Master** | Voice lab, shadowing, speech report |
| **Strategic Intelligence** | Negotiation tree, calibration, risk rating |
| **Research Intelligence** | Connectors, source labelling, reports |
| **System Evolution** | Self-audit, sandbox, approval, versions, rollback |

---

## ✦ What is real and what is not

| Area | Status | Notes |
|---|---|---|
| Exercises, scoring, spaced review | ✅ Working | Formulas shown before and after each run |
| Voice analysis (YIN pitch, pace, fillers, pauses) | ✅ Working | Transcription: browser, Android native, or your AI speech model |
| Learning Brain (7 kingdoms) | ✅ Working | Small personal model; reliable forecasts after ~10 sessions per kingdom |
| Seven Kingdoms game (alpha) | ✅ Playable | Balance is early: Adept and Master are hard |
| Live Master (real-time voice tutor) | ✅ Working | Gemini Live / OpenAI Realtime need your API key; the offline teacher needs nothing |
| Master voice and live voice conversation | ✅ Working | Quality depends on installed Android voices |
| Conversations, agents, tool use, attachments | ✅ Working | Full understanding of files and images needs an AI provider you add |
| Face landmarks, gaze, head pose, posture | ✅ Working | Gaze is approximate (±10–15°); presence measurements only |
| Native sensors in the APK | ✅ Working | Proximity, light, gyroscope, magnetometer, barometer; foreground only |
| Companion robot + daily reminder | ✅ Working | Reminder needs the APK; nothing else runs in the background |
| Encrypted vault | ✅ Working | Lost passphrase = data cannot be recovered |
| Evolution Engine | ✅ Working | **Changes configuration only. It does not rewrite its own source code** |
| Offline language model | ⏳ Planned | The Master is rule-based offline; an AI provider gives full conversation |
| Signed release APK | ⚙️ Ready | Add the 4 keystore secrets below; otherwise a debug APK is built |
| On-device verification | ⚠️ Pending | Tested headlessly and in CI, not yet on a physical HONOR 400 |

<details>
<summary><b>Signed release builds (optional)</b></summary>

Debug APKs from different builds have different signatures, so updating may require uninstalling first. Export your data (Settings → Export) before reinstalling, then Import it.
For updates without reinstalling, add these repository secrets (Settings → Secrets and variables → Actions):
`ANDROID_KEYSTORE_B64` (base64 of your `.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
Create a keystore once with: `keytool -genkeypair -v -keystore release.jks -alias bene -keyalg RSA -keysize 2048 -validity 10000`

</details>

## ✦ Roadmap

Ranked by `0.35 usefulness + 0.25 feasibility + 0.25 safety + 0.15 performance`. The full table with hardware, APIs, models, cost, privacy impact and test plan is inside the app (Evolution Engine screen).

1. ✅ **Native Android wrapper**: APK, native sensors, haptics, notifications
2. ✅ **Spaced-repetition scheduling** (SM-2 style intervals)
3. ✅ **Full encrypted vault**
4. ✅ **On-device face landmarks, gaze and posture** (MediaPipe)
5. ◐ **Speech recognition**: Android native + AI provider done; fully offline Whisper planned
6. ◐ **Accessibility**: haptic breathing, live regions, reduced motion; full TalkBack audit planned
7. ✅ **Richer vocal metrics** (YIN pitch, range, speaking time)
8. ⏳ **Offline Master** (small on-device language model)

---

## ✦ Quality

```bash
node tests/core.test.js                                   # 26 logic and i18n checks
npm i --no-save jsdom@25.0.1 && node tests/smoke.jsdom.js # 87 headless UI checks (also run in CI)
```

Covers: all 19 screens, the Brain's learning and the Seven Kingdoms AI's measured improvement, the four Live Master engines (mocked WebSocket / WebRTC / streaming), in three languages, the companion robot, agent tool calls, attachments, webhooks, vault lock/unlock, native-plugin paths, exercise completion, saved progress, level unlocking, research labelling, key encryption, consent gates, microphone shutdown on navigation, sandbox isolation, rollback, and audit logging.
**Not yet covered:** real camera and microphone on the HONOR 400, text-to-speech voice quality, and visual review on device.

---

## ✦ Design

Obsidian `#07070a` · Antique gold `#c9a24b` · Bronze `#8c6d2c` · Ivory `#f2ead8`.
Tokens for Figma (Tokens Studio format) are in [`design/tokens.json`](design/tokens.json) and mirror the CSS variables in `css/app.css`.

```
bene-gesserit/
├── index.html · sw.js · manifest.webmanifest
├── css/app.css
├── js/        i18n · core · brain · kingdoms · data · ui · exercises · labs · vision · screens · agents · companion · voicedata · tutor · realms · main
├── native/    Android sensor plugin (Java)
├── scripts/   build helpers (www, MediaPipe bundling, Android patch)
├── design/    tokens.json
├── docs/      banner.svg
├── icons/
└── tests/
```

---

## ✦ بالعربية

**بين جيسريت** منصة تدريب شخصية على الانتباه والذاكرة والصوت والملاحظة والحكم الاستراتيجي، مصمّمة لهاتف HONOR 400.

- واجهة عربية (من اليمين إلى اليسار) وإنجليزية وفرنسية.
- أكاديمية من 4 مستويات و16 درسًا، وكل درس يعرض هدفه وتفسيره العلمي ومعادلة تقييمه.
- مختبر صوت يقيس السرعة والوقفات وكلمات الحشو، ولا يخزّن أي تسجيل.
- **الدماغ 🧠**: نموذج يتعلم منك على الهاتف بسبع ممالك للعقل، يتوقع درجتك ويختار الصعوبة والساعة الأنسب ويخطط تدريبك.
- **الممالك السبع ♛**: لعبة استراتيجية (نسخة ألفا) فيها ستة حكّام آليين يتعلمون من كل لعبة ويتذكرون وفاءك بالتحالفات.
- **المعلّم الحي 🎧**: يتحدث معك مباشرة بصوته ويسمعك ويعلّمك كمدرّب حي (Gemini Live أو OpenAI Realtime)، ويعمل أيضًا دون إنترنت بدروس وتمارين صوتية.
- محادثات مع المعلّم و6 وكلاء متخصصين أو وكلاء تنشئهم بنفسك، مع إرفاق الملفات والصور، ومحادثة صوتية دون استخدام اليدين، ورؤية عبر الكاميرا بإذنك.
- روبوت صغير متحرك في كل الشاشات بتعابير مختلفة، يتفاعل مع نتائجك ويذكّرك يوميًا في تطبيق أندرويد.
- المعلّم لا يدّعي قراءة الأفكار أو كشف الكذب من الوجه أو الصوت. هو يدرّبك على **الملاحظة ثم السؤال**.
- لا تغيير على التطبيق دون موافقتك، ويمكنك التراجع عن أي إصدار.

**التثبيت:** استضف المجلد على رابط HTTPS، افتحه في Chrome على الهاتف، ثم اختر «تثبيت التطبيق».

---

<div align="center">

<sub>Scores are training indicators, not medical diagnoses or personality measures.</sub>

</div>
