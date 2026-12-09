package app.benegesserit.trainer;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashMap;
import java.util.Map;

/**
 * Exposes Android hardware sensors (proximity, light, gyroscope, magnetometer, barometer...) to the web app.
 * Sensors only run while the app is in the foreground: listeners are removed on pause and restored on resume.
 */
@CapacitorPlugin(name = "DeviceSensors")
public class DeviceSensorsPlugin extends Plugin implements SensorEventListener {
    private SensorManager sm;
    private final Map<Integer, Sensor> active = new HashMap<>();

    @Override
    public void load() {
        sm = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray arr = new JSArray();
        if (sm != null) {
            for (Sensor s : sm.getSensorList(Sensor.TYPE_ALL)) {
                JSObject o = new JSObject();
                o.put("type", s.getType());
                o.put("stringType", s.getStringType());
                o.put("name", s.getName());
                o.put("vendor", s.getVendor());
                o.put("resolution", (double) s.getResolution());
                o.put("maxRange", (double) s.getMaximumRange());
                o.put("power", (double) s.getPower());
                arr.put(o);
            }
        }
        JSObject r = new JSObject();
        r.put("sensors", arr);
        call.resolve(r);
    }

    @PluginMethod
    public void start(PluginCall call) {
        Integer type = call.getInt("type");
        if (type == null || sm == null) { call.reject("type required"); return; }
        Sensor s = sm.getDefaultSensor(type);
        if (s == null) { call.reject("unavailable"); return; }
        sm.registerListener(this, s, SensorManager.SENSOR_DELAY_UI);
        active.put(type, s);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Integer type = call.getInt("type");
        if (sm != null) {
            if (type != null) {
                Sensor s = active.remove(type);
                if (s != null) sm.unregisterListener(this, s);
            } else {
                sm.unregisterListener(this);
                active.clear();
            }
        }
        call.resolve();
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        JSObject o = new JSObject();
        o.put("type", e.sensor.getType());
        JSArray v = new JSArray();
        for (float f : e.values) v.put(Double.valueOf(f));
        o.put("values", v);
        o.put("accuracy", e.accuracy);
        notifyListeners("reading", o);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    @Override
    protected void handleOnPause() {
        if (sm != null) sm.unregisterListener(this);
    }

    @Override
    protected void handleOnResume() {
        if (sm != null) for (Sensor s : active.values()) sm.registerListener(this, s, SensorManager.SENSOR_DELAY_UI);
    }
}
