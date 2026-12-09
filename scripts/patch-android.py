"""Post-`cap add android` patches: permissions, native sensor plugin, version numbers, optional release signing."""
import os, pathlib, re, shutil

root = pathlib.Path('android/app')
man = root / 'src/main/AndroidManifest.xml'
s = man.read_text()
for n in ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS', 'android.permission.VIBRATE', 'android.permission.POST_NOTIFICATIONS']:
    if n not in s:
        s = s.replace('</manifest>', f'    <uses-permission android:name="{n}" />\n</manifest>')
if 'android.hardware.camera"' not in s:
    s = s.replace('</manifest>', '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n</manifest>')
if 'android.speech.RecognitionService' not in s:
    s = s.replace('</manifest>', '    <queries>\n        <intent><action android:name="android.speech.RecognitionService" /></intent>\n    </queries>\n</manifest>')
man.write_text(s)

java = root / 'src/main/java/app/benegesserit/trainer'
java.mkdir(parents=True, exist_ok=True)
for f in ['DeviceSensorsPlugin.java', 'MainActivity.java']:
    shutil.copy(pathlib.Path('native/android') / f, java / f)

g = root / 'build.gradle'
b = g.read_text()
code = os.environ.get('VERSION_CODE', '1')
name = os.environ.get('VERSION_NAME', '1.0.0')
b = re.sub(r'versionCode\s+\d+', f'versionCode {code}', b)
b = re.sub(r'versionName\s+"[^"]*"', f'versionName "{name}"', b)
if os.environ.get('KEYSTORE_FILE') and 'signingConfigs' not in b:
    b = b.replace('    buildTypes {', '''    signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_FILE"))
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    buildTypes {''', 1)
    b = re.sub(r'(release\s*\{\s*\n\s*minifyEnabled)', r'release {\n            signingConfig signingConfigs.release\n            minifyEnabled', b, count=1)
g.write_text(b)
print('android patched: version', name, '(', code, ')', 'signed release' if os.environ.get('KEYSTORE_FILE') else 'debug')
