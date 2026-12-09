package app.benegesserit.trainer;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeviceSensorsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
