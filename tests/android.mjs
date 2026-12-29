// Run with a debug APK already open on an Android emulator.
import { _android as android } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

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
  let page = await webview.page();
  page.setDefaultTimeout(10000);
  await page.getByText("Take photos", { exact: true }).waitFor();
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  await page.getByText(`v${version}`).waitFor({ state: "attached" });
  const installed = (
    await emulator.shell("dumpsys package com.snapbooth.app")
  ).toString();
  assert(installed.includes(`versionName=${version}\n`));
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
      .getByRole("button", {
        name,
        exact: true,
        disabled: false,
        includeHidden: true,
      })
      .dispatchEvent("click");
  const way = (name) =>
    page
      .getByRole("button", {
        name: new RegExp(`^${name}`),
        disabled: false,
        includeHidden: true,
      })
      .dispatchEvent("click");
  const step = (name) =>
    page.locator(`[data-step=${name}]`).waitFor({ state: "attached" });
  const shell = async (command) => (await emulator.shell(command)).toString();
  // Start from a fresh page and a fresh permission so the system prompt appears.
  await page.reload();
  await click("Take photos");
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
  const back = () => shell("input keyevent BACK");
  // Back during the countdown closes the camera and takes no photo.
  await click("Take 4 photos");
  await back();
  await step("home");
  await new Promise((resolve) => setTimeout(resolve, 4000));
  assert.equal(await page.locator("canvas").count(), 0);
  await click("Take photos");
  await live();
  await click("Take all photos with one tap");
  await click("Take photo");
  await page.locator(".progress canvas").first().waitFor();
  await click("Use back camera");
  for (let i = 0; i < 40 && (await facing()) !== "environment"; i++)
    await page.waitForTimeout(250);
  assert.equal(await facing(), "environment");
  await live();
  await page.locator(".shutter:enabled").waitFor({ state: "attached" });
  await click("Video clip");
  await click("Take all photos with one tap");
  await shell("screencap -p /sdcard/snapbooth-camera.png");
  await click("Take 3 photos");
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
  await click("Background");
  await click("Blur");
  await page.getByText(/No person found/).waitFor({ timeout: 60000 });
  console.log("Android: offline background model verified");

  await click("Decorate");
  await click("Save & share");
  await step("save");
  const exported = async (button, folder, pattern, magic) => {
    await way(button);
    await page
      .getByRole("status")
      .filter({ hasText: `Saved to ${folder}/Snapbooth.` })
      .waitFor({ timeout: 30000 });
    const path = `/sdcard/${folder}/Snapbooth`;
    const name = (await shell(`ls -1t ${path}`)).split("\n")[0].trim();
    assert.match(name, pattern);
    const file = await emulator.shell(`cat ${path}/${name}`);
    assert.equal(file.toString("latin1", 0, magic.length), magic);
    await shell(`rm ${path}/${name}`);
    // The next file shows the same message.
    await page.locator(".toast p").waitFor({ state: "detached" });
    return file;
  };
  const png = await exported(
    "Save photo",
    "Pictures",
    /^snapbooth-.*\.png$/,
    "\x89PNG",
  );
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 3480]);
  await exported("Save GIF", "Pictures", /^snapbooth-.*\.gif$/, "GIF89a");
  await page.locator(".print-panel summary").dispatchEvent("click");
  await exported("Save PDF", "Download", /^snapbooth-4R-\d+\.pdf$/, "%PDF-");
  console.log("Android: PNG, GIF and PDF saved to shared folders");

  // Drag a sticker with a real touch on the screen.
  await click("Back");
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

  assert.equal(await page.locator(".sticker").count(), 1);
  await click("Save & share");
  await step("save");
  const began = Date.now();
  await click("Save video");
  await page
    .getByRole("status")
    .filter({ hasText: "Saved to Movies/Snapbooth." })
    .waitFor({ timeout: 120000 });
  const movie = (await shell("ls -1t /sdcard/Movies/Snapbooth"))
    .split("\n")[0]
    .trim();
  assert.match(movie, /^snapbooth-\d+\.mp4$/);
  const film = await emulator.shell(`cat /sdcard/Movies/Snapbooth/${movie}`);
  assert.equal(film.toString("latin1", 4, 8), "ftyp");
  console.log(`Android: video strip saved (${Date.now() - began} ms)`);

  await click("Share");
  let chooser = false;
  for (let i = 0; i < 20 && !chooser; i++) {
    chooser = /mCurrentFocus=.*(Chooser|Resolver)/.test(
      await shell("dumpsys window"),
    );
    if (!chooser) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert(chooser, "Share menu did not open");
  await shell("screencap -p /sdcard/snapbooth-share.png");
  await shell("input keyevent BACK");
  assert.equal(
    await page.getByText(/File sharing is not available/).count(),
    0,
  );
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
  for (const name of ["decorate", "check", "home"]) {
    await back();
    await step(name);
    await focused(/com\.snapbooth\.app/);
  }
  assert.equal(await page.locator(".continue canvas").count(), 4);
  await back();
  await focused(/launcher/i);
  await shell("am start -W -n com.snapbooth.app/.MainActivity");
  await focused(/com\.snapbooth\.app/);
  assert.equal(await page.locator(".continue canvas").count(), 4);
  console.log("Android: Back steps out of each screen and keeps the photos");

  // Many drafts. Tap OK on the real Android dialog. An answer from the
  // debugger leaves that dialog open, and it then takes the Back press.
  page.on("dialog", () => {});
  const accept = async () => {
    let ok;
    for (let i = 0; i < 10 && !ok; i++) {
      await shell("uiautomator dump /sdcard/snapbooth-ui.xml");
      ok = (await shell("cat /sdcard/snapbooth-ui.xml")).match(
        /android:id\/button1"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/,
      );
    }
    assert(ok, "The question did not appear");
    const [left, top, right, bottom] = ok.slice(1).map(Number);
    await shell(`input tap ${(left + right) / 2} ${(top + bottom) / 2}`);
  };
  await click("Continue");
  await click("Decorate");
  await click("Save & share");
  const saving = way("Save draft");
  await accept();
  await saving;
  await page.getByText(/^Saved draft “/).waitFor({ timeout: 60000 });
  await way("Save as new draft");
  await page.waitForTimeout(3000);
  for (const name of ["decorate", "check", "home"]) {
    await back();
    await step(name);
  }
  await page.locator(".drafts li").nth(1).waitFor();
  await page
    .locator(".drafts li")
    .first()
    .getByRole("button", { name: /^Open / })
    .dispatchEvent("click");
  await page.getByText(/^Opened “/).waitFor({ timeout: 60000 });
  await step("decorate");
  await click("Back");
  assert.equal(await page.locator(".paper canvas").count(), 4);
  assert.equal(await page.locator(".clip-mark").count(), 3);
  console.log("Android: drafts saved, listed and opened with clips");

  // The system closes the app, and the last session comes back.
  await click("Decorate");
  await page.locator("#tab-Text").dispatchEvent("click");
  await page.getByLabel("Caption", { exact: true }).fill("Auto-saved");
  const pixels = () =>
    page
      .locator(".stage canvas")
      .evaluate((c) => c.toDataURL("image/jpeg", 0.5).length);
  await new Promise((resolve) => setTimeout(resolve, 8000));
  const before = await pixels();
  await shell("am force-stop com.snapbooth.app");
  await shell("am start -W -n com.snapbooth.app/.MainActivity");
  const reopened = async () => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const view = await emulator.webView({
      pkg: "com.snapbooth.app",
      timeout: 15000,
    });
    const fresh = await view.page();
    fresh.setDefaultTimeout(20000);
    return fresh;
  };
  page = await reopened();
  await click("Continue");
  await step("decorate");
  assert.equal(
    await page.getByLabel("Caption", { exact: true }).inputValue(),
    "Auto-saved",
  );
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(await pixels(), before);
  await click("Back");
  assert.equal(await page.locator(".clip-mark").count(), 3);
  await click("Back");
  await step("home");
  // This removes the auto-saved photos, but not the drafts.
  const question = page.waitForEvent("dialog");
  const removing = click("Delete last strip");
  await question;
  await accept();
  await removing;
  await page.locator(".continue").waitFor({ state: "detached" });
  await new Promise((resolve) => setTimeout(resolve, 2500));
  await shell("am force-stop com.snapbooth.app");
  await shell("am start -W -n com.snapbooth.app/.MainActivity");
  page = await reopened();
  await page.locator(".drafts li").nth(1).waitFor({ state: "attached" });
  assert.equal(await page.locator(".continue").count(), 0);
  const keys = await page.evaluate(
    () =>
      new Promise((resolve) => {
        indexedDB.open("snapbooth", 1).onsuccess = ({ target }) => {
          target.result
            .transaction("drafts")
            .objectStore("drafts")
            .getAllKeys().onsuccess = (e) => resolve(e.target.result);
        };
      }),
  );
  assert.equal(keys.filter((key) => key.startsWith("auto")).length, 0);
  console.log("Android: session restored after a stop, and removed by Delete");
} finally {
  await Promise.all(devices.map((device) => device.close()));
}
