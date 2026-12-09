"""Adds the runtime permissions the web app needs to the generated Android manifest."""
import re, pathlib
p = pathlib.Path('android/app/src/main/AndroidManifest.xml'); s = p.read_text()
need = ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS']
add = ''.join(f'    <uses-permission android:name="{n}" />\n' for n in need if n not in s)
feat = '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n'
s = s.replace('</manifest>', add + feat + '</manifest>') if 'uses-feature android:name="android.hardware.camera"' not in s else s.replace('</manifest>', add + '</manifest>')
p.write_text(s); print('manifest patched')
