// Run with a debug APK already open on an Android emulator.
import { _android as android } from "playwright";
import assert from "node:assert/strict";

const devices = await android.devices();
try {
  const emulator = devices.find((device) =>
    device.serial().startsWith("emulator-"),
  );
  assert(emulator, "Start an Android emulator first");
  const webview = await emulator.webView({
    pkg: "com.snapbooth.app",
    timeout: 15000,
  });
  const page = await webview.page();
  page.setDefaultTimeout(10000);
  await page.getByText("Start camera", { exact: true }).waitFor();
  const state = await page.evaluate(async () => {
    const assets = await Promise.all(
      [
        "camera.svg",
        "selfie.tflite",
        "beach.jpg",
        "vision/vision_wasm_internal.wasm",
      ].map(async (path) => {
        const response = await fetch(path);
        return response.ok && (await response.blob()).size > 0;
      }),
    );
    return {
      origin: location.origin,
      secure: isSecureContext,
      media: !!navigator.mediaDevices,
      assets,
    };
  });
  assert.equal(state.origin, "https://localhost");
  assert(state.secure && state.media && state.assets.every(Boolean));
  console.log("Android: bundled assets, secure origin and media API verified");
} finally {
  await Promise.all(devices.map((device) => device.close()));
}
