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

  // Playwright can report a zero-size WebView, so send the click to the element.
  const click = (name) =>
    page
      .getByRole("button", { name, exact: true, disabled: false })
      .dispatchEvent("click");
  const shell = async (command) => (await emulator.shell(command)).toString();
  // Start from a fresh page and a fresh permission so the system prompt appears.
  await page.reload();
  await click("Start camera");
  if (
    !(await shell("dumpsys package com.snapbooth.app")).includes(
      "android.permission.CAMERA: granted=true",
    )
  ) {
    let allow;
    for (let i = 0; i < 10 && !allow; i++) {
      await shell("uiautomator dump /sdcard/snapbooth-ui.xml");
      const ui = await shell("cat /sdcard/snapbooth-ui.xml");
      allow = ui.match(
        /permission_allow_foreground_only_button"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/,
      );
    }
    assert(allow, "Camera permission prompt did not appear");
    const [x1, y1, x2, y2] = allow.slice(1).map(Number);
    await shell(`input tap ${(x1 + x2) / 2} ${(y1 + y2) / 2}`);
    console.log("Android: camera permission prompt accepted");
  }
  const facing = () =>
    page.evaluate(
      () =>
        document
          .querySelector("video")
          ?.srcObject?.getVideoTracks()[0]
          ?.getSettings().facingMode,
    );
  const live = () =>
    page.waitForFunction(
      () => document.querySelector("video")?.videoWidth > 0,
      null,
      { timeout: 20000 },
    );
  await live();
  assert.equal(await facing(), "user");
  await click("Take photo");
  await page.locator(".paper canvas").first().waitFor();
  await click("Use back");
  await live();
  assert.equal(await facing(), "environment");
  await click("Take all (3)");
  await page.locator(".paper canvas").nth(3).waitFor({ timeout: 30000 });
  // A blank frame would have a single colour.
  const colours = await page.locator(".paper canvas").evaluateAll((all) =>
    all.map((c) => {
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 4004)
        seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      return seen.size;
    }),
  );
  assert(
    colours.every((n) => n > 5),
    `Blank photos: ${colours}`,
  );
  console.log("Android: front and back camera capture verified");
} finally {
  await Promise.all(devices.map((device) => device.close()));
}
