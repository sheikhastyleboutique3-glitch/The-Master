<div align="center">

<img src="docs/banner.svg" alt="BENE GESSERIT: Autonomous Intelligence System" width="100%"/>

<br/>

![version](https://img.shields.io/badge/version-1.0.0-c9a24b?style=for-the-badge&labelColor=07070a)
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

### All 15 screens

| | | | |
|---|---|---|---|
| ✦ Welcome | ◈ Command Center | ⌬ Academy | ◉ Camera Lab |
| ♪ Voice Lab | ◎ Observation Lab | ✧ Cognitive | ♞ Strategy |
| ⌕ Research | ∞ Evolution | ▥ Analytics | ⌁ Device Diagnostics |
| ⇄ Network & AI | ⛨ Security | ⚙ Settings | |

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
| Exercises and scoring | ✅ Working | Formulas shown before and after each run |
| Voice analysis | ✅ Working | Pace and fillers need browser speech recognition or typed text |
| Master voice (ar/en/fr) | ✅ Working | Quality depends on installed Android voices |
| Research with sources | ✅ Working | Results are leads, never verified facts |
| Evolution Engine | ✅ Working | **Changes configuration only. It does not rewrite its own source code** |
| Camera: steadiness, framing | ✅ Working | Face position needs `FaceDetector` (often disabled in Chrome) |
| Camera: gaze, landmarks | ⛔ Not implemented | Roadmap #1 |
| Proximity, ambient light | ⚠️ Browser-limited | Detected and reported honestly; native wrapper unlocks more |
| Master conversation | ⚠️ Local rules by default | Add an AI provider for full conversation |
| Encrypted storage | ⚠️ Partial | API keys encrypted. History and memory are not yet |
| Android package | ⏳ Not prebuilt | Build steps above |

---

## ✦ Roadmap

Ranked by `0.35 usefulness + 0.25 feasibility + 0.25 safety + 0.15 performance`. The full table with hardware, APIs, models, cost, privacy impact and test plan is inside the app (Evolution Engine screen).

1. **Native Android wrapper** (Capacitor): APK, sensors, haptics
2. **Spaced-repetition scheduling** (FSRS)
3. **Full encrypted vault**
4. **On-device face landmarks and gaze** (MediaPipe)
5. **On-device speech recognition** (Whisper / Android recogniser)
6. **Accessibility, haptic breathing, reduced motion**
7. **Richer vocal metrics**
8. **Offline Master** (small on-device language model)

---

## ✦ Quality

```bash
node tests/core.test.js                                   # 13 logic and i18n checks
NODE_PATH=<dir with jsdom> node tests/smoke.jsdom.js      # 41 headless UI checks
```

Covers: all screens in three languages, exercise completion, saved progress, level unlocking, research labelling, key encryption, consent gates, microphone shutdown on navigation, sandbox isolation, rollback, and audit logging.
**Not yet covered:** real camera and microphone on the HONOR 400, text-to-speech voice quality, and visual review on device.

---

## ✦ Design

Obsidian `#07070a` · Antique gold `#c9a24b` · Bronze `#8c6d2c` · Ivory `#f2ead8`.
Tokens for Figma (Tokens Studio format) are in [`design/tokens.json`](design/tokens.json) and mirror the CSS variables in `css/app.css`.

```
bene-gesserit/
├── index.html · sw.js · manifest.webmanifest
├── css/app.css
├── js/        i18n · core · data · ui · exercises · labs · screens · main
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
- المعلّم لا يدّعي قراءة الأفكار أو كشف الكذب من الوجه أو الصوت. هو يدرّبك على **الملاحظة ثم السؤال**.
- لا تغيير على التطبيق دون موافقتك، ويمكنك التراجع عن أي إصدار.

**التثبيت:** استضف المجلد على رابط HTTPS، افتحه في Chrome على الهاتف، ثم اختر «تثبيت التطبيق».

---

<div align="center">

<sub>Scores are training indicators, not medical diagnoses or personality measures.</sub>

</div>
