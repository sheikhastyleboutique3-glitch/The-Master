#!/usr/bin/env bash
# Bundles MediaPipe vision runtime + models into www/vendor so the APK works offline with no third-party requests.
set -euo pipefail
VER=1.3.0
D=www/vendor/mediapipe
mkdir -p "$D/wasm" "$D/models"
B="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@$VER"
curl -fsSL "$B/vision_bundle.mjs" -o "$D/vision_bundle.js"
curl -fsSL "$B/wasm/vision_wasm_internal.js" -o "$D/wasm/vision_wasm_internal.js"
curl -fsSL "$B/wasm/vision_wasm_internal.wasm" -o "$D/wasm/vision_wasm_internal.wasm"
curl -fsSL "$B/LICENSE" -o "$D/LICENSE"
curl -fsSL https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -o "$D/models/face.task"
curl -fsSL https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task -o "$D/models/pose.task"
du -sh "$D"
