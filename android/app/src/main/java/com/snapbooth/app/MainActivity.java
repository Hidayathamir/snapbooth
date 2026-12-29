package com.snapbooth.app;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // The page cancels this event if it used Back to close something.
    private static final String BACK =
        "document.dispatchEvent(new Event('appback', { bubbles: true, cancelable: true }))";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FilesPlugin.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        if (getBridge() == null) {
                            moveTaskToBack(true);
                            return;
                        }
                        // Go to the background instead of closing, because closing loses unsaved photos.
                        getBridge()
                            .getWebView()
                            .evaluateJavascript(BACK, (proceed) -> {
                                if (!"false".equals(proceed)) moveTaskToBack(true);
                            });
                    }
                }
            );
    }
}
