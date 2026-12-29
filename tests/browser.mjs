import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-fake-device-for-media-stream"],
});
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(6500);
    const unexpected = [];
    page.on("request", (r) => {
      if (
        r.method() !== "GET" ||
        (/^https?:/.test(r.url()) &&
          !r.url().startsWith("http://localhost:4173/"))
      )
        unexpected.push(r.url());
    });
    page.on("pageerror", (e) => unexpected.push(e.message));
    await page.goto("http://localhost:4173");
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.context().grantPermissions([]);
    await click("Start camera");
    await page.getByRole("alert").waitFor();
    await page.context().grantPermissions(["camera"]);
    await click("Start camera");
    await click("Take photo");
    await click("Cancel");
    await click("Take photo");
    await page.locator(".paper canvas").waitFor();
    await page.evaluate(
      () =>
        (window.track = document
          .querySelector("video")
          .srcObject.getTracks()[0]),
    );
    await click("Close camera");
    await page.waitForFunction(() => window.track.readyState === "ended");
    await click("Reset");
    assert(await page.getByText("Customize").isDisabled());
    const upload = async (color) => {
      const buffer = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="120" height="90" fill="${color}"/></svg>`,
      );
      await page
        .locator("input")
        .setInputFiles({ name: "test.svg", mimeType: "image/svg+xml", buffer });
      await page.waitForFunction(
        () => !document.querySelector(".actions button").disabled,
      );
    };
    for (const color of ["red", "yellow", "blue", "purple"])
      await upload(color);
    await click("Photo 2, replace");
    await upload("green");
    for (const count of [3, 4]) {
      await click(`${count} photos`);
      await click("Customize");
      const pixel = (y) =>
        page
          .locator("canvas")
          .evaluate(
            (c, y) =>
              Array.from(c.getContext("2d").getImageData(100, y, 1, 1).data),
            y,
          );
      assert.deepEqual(await pixel(100), [255, 0, 0, 255]);
      assert.deepEqual(await pixel(1000), [0, 128, 0, 255]);
      assert.deepEqual(await pixel(1800), [0, 0, 255, 255]);
      await click("Monochrome");
      assert.equal((await pixel(100))[1], 54);
      await click("Warm");
      assert.equal((await pixel(1000))[0], 15);
      await click("Original");
      await click("Black");
      assert.equal((await pixel(0))[0], 0);
      await page.evaluate(() => {
        const c = document.querySelector("canvas");
        c.toBlob = (cb) => {
          delete c.toBlob;
          cb(null);
        };
      });
      await click("Download PNG");
      const event = page.waitForEvent("download");
      await click("Retry");
      const data = await readFile(await (await event).path());
      assert.equal(data.readUInt32BE(16), 1200);
      assert.equal(data.readUInt32BE(20), count === 3 ? 2630 : 3480);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await click("Back to photos");
    }
    await page.reload();
    await page.locator(".finder").waitFor();
    assert.equal(await page.locator("canvas").count(), 0);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(unexpected, []);
    console.log(width, "passed");
  }
} finally {
  await browser.close();
}
