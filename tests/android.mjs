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
  await click("Full screen");
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(await page.locator(".viewfinder.expanded").count(), 1);
  const back = () => shell("input keyevent BACK");
  await back();
  await page.locator(".viewfinder:not(.expanded)").waitFor();
  assert.equal(await page.locator("video").count(), 1);
  // Back during the countdown closes the camera and takes no photo.
  await click("Take photo");
  await back();
  await page.locator("video").waitFor({ state: "detached" });
  await new Promise((resolve) => setTimeout(resolve, 4000));
  assert.equal(await page.locator(".paper canvas").count(), 0);
  await click("Start camera");
  await live();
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

  // The emulator scene has no person. This message proves the model ran offline.
  await page.locator("summary", { hasText: "Photo background" }).dispatchEvent("click");
  await click("Blur");
  await page.getByText(/No person found/).waitFor({ timeout: 60000 });
  console.log("Android: full screen and offline background model verified");

  await click("Customize");
  const exported = async (button, folder, pattern, magic) => {
    await click(button);
    await page
      .getByRole("status")
      .filter({ hasText: `Saved to ${folder}/Snapbooth.` })
      .waitFor({ timeout: 30000 });
    const path = `/sdcard/${folder}/Snapbooth`;
    const name = (await shell(`ls -t ${path}`)).split("\n")[0].trim();
    assert.match(name, pattern);
    const file = await emulator.shell(`cat ${path}/${name}`);
    assert.equal(file.toString("latin1", 0, magic.length), magic);
    await shell(`rm ${path}/${name}`);
    return file;
  };
  const png = await exported("Download PNG", "Pictures", /^snapbooth-.*\.png$/, "\x89PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 3480]);
  await exported("Download GIF", "Pictures", /^snapbooth-.*\.gif$/, "GIF89a");
  await page.locator(".print-panel summary").dispatchEvent("click");
  await exported("Download PDF", "Download", /^snapbooth-4R-\d+\.pdf$/, "%PDF-");
  console.log("Android: PNG, GIF and PDF saved to shared folders");

  // Drag a sticker with a real touch on the screen.
  await click("Comic Book");
  await click("Add Hearts");
  await new Promise((resolve) => setTimeout(resolve, 500));
  await shell("uiautomator dump /sdcard/snapbooth-ui.xml");
  const view = (await shell("cat /sdcard/snapbooth-ui.xml")).match(
    /android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]/,
  );
  assert(view, "WebView not found on the screen");
  const centers = () =>
    page.evaluate(() =>
      [".sticker", ".stage"].map((name) => {
        const box = document.querySelector(name).getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      }),
    );
  const ratio = await page.evaluate(() => devicePixelRatio);
  const [from, to] = await centers();
  const onScreen = ([x, y]) =>
    [x * ratio + Number(view[1]), y * ratio + Number(view[2])].map(Math.round);
  await shell(
    `input swipe ${[...onScreen(from), ...onScreen(to), 700].join(" ")}`,
  );
  await new Promise((resolve) => setTimeout(resolve, 500));
  const [moved, middle] = await centers();
  assert(
    Math.hypot(moved[0] - middle[0], moved[1] - middle[1]) < 12,
    `Sticker did not follow the finger: ${[from, to, moved, middle]}`,
  );
  await shell("screencap -p /sdcard/snapbooth-sticker.png");
  console.log("Android: sticker moved by touch");

  await click("Share via WhatsApp");
  let chooser = false;
  for (let i = 0; i < 20 && !chooser; i++) {
    chooser = /mCurrentFocus=.*(Chooser|Resolver)/.test(await shell("dumpsys window"));
    if (!chooser) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert(chooser, "Share menu did not open");
  await shell("screencap -p /sdcard/snapbooth-share.png");
  await shell("input keyevent BACK");
  assert.equal(await page.getByText(/File sharing is unavailable/).count(), 0);
  console.log("Android: share menu opened with the PNG");

  const focused = async (pattern) => {
    for (let i = 0; i < 20; i++) {
      const window = await shell("dumpsys window");
      if (pattern.test(window.match(/mCurrentFocus=.*/)?.[0])) return;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    assert.fail(`Window not focused: ${pattern}`);
  };
  await focused(/com\.snapbooth\.app/);
  await back();
  await page.locator(".booth").waitFor({ state: "attached" });
  assert.equal(await page.locator(".paper canvas").count(), 4);
  await focused(/com\.snapbooth\.app/);
  await back();
  await focused(/launcher/i);
  await shell("am start -W -n com.snapbooth.app/.MainActivity");
  await focused(/com\.snapbooth\.app/);
  assert.equal(await page.locator(".paper canvas").count(), 4);
  console.log("Android: Back steps out of each screen and keeps the photos");
} finally {
  await Promise.all(devices.map((device) => device.close()));
}
