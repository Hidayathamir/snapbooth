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
    // Opens the Customize tab that contains the control.
    const reveal = async (control) => {
      const tab = await control
        .first()
        .evaluate((e) =>
          e.closest("[role=tabpanel][hidden]")?.getAttribute("aria-labelledby"),
        );
      if (tab) await page.locator(`#${tab}`).click();
      return control;
    };
    const click = async (name) => {
      const options = { name, exact: true };
      await reveal(
        page.getByRole("button", { ...options, includeHidden: true }),
      );
      await page.getByRole("button", options).click();
    };
    const field = (name) => reveal(page.getByLabel(name, { exact: true }));
    const { version } = JSON.parse(await readFile("package.json", "utf8"));
    await page.getByText(`v${version}`).waitFor();
    await page.context().grantPermissions([]);
    await click("Start camera");
    await page.getByRole("alert").waitFor();
    await page.context().grantPermissions(["camera"]);
    await click("Full screen");
    await page.locator(".viewfinder.expanded").waitFor();
    await click("Exit full screen");
    await page.waitForFunction(() => !document.fullscreenElement);
    await click("Start camera");
    await click("Full screen");
    await page.locator(".viewfinder.expanded").waitFor();
    const finder = await page.locator(".finder").boundingBox();
    assert(Math.abs(finder.width / finder.height - 4 / 3) < 0.01);
    const timer = page.getByLabel("Camera timer");
    for (const duration of ["5", "10"]) {
      await timer.selectOption(duration);
      await click("Take all (4)");
      await page
        .locator(".finder strong")
        .filter({ hasText: duration })
        .waitFor();
      assert(await timer.isDisabled());
      await click("Cancel");
    }
    await timer.selectOption("3");
    const flash = page.getByRole("button", { name: "Screen flash" });
    assert.equal(await flash.getAttribute("aria-pressed"), "false");
    await flash.click();
    await click("Take photo");
    await click("Cancel");
    await click("Take photo");
    await page.locator(".screen-flash").waitFor();
    await page.locator(".paper canvas").waitFor();
    assert.equal(await page.locator(".screen-flash").count(), 0);
    if (width === 375) {
      const clip = page.getByRole("button", { name: "Video clip" });
      assert.equal(await clip.getAttribute("aria-pressed"), "false");
      await clip.click();
      await page.screenshot({ path: "/tmp/opencode/cam-375.png" });
      await click("Take all (3)");
      await page.locator(".paper canvas").nth(1).waitFor();
      await click("Cancel");
      assert.equal(await page.locator(".paper canvas").count(), 2);
      await click("Take all (2)");
      await page.locator(".paper canvas").nth(3).waitFor({ timeout: 9500 });
      await page.locator("video").waitFor({ state: "detached" });
      // The first photo has no clip, and the other three have one.
      assert.equal(await page.locator(".clip-mark").count(), 3);
      await click("Customize");
      const inspect = async (path) => {
        const data = await readFile(path);
        assert.equal(data.toString("ascii", 4, 8), "ftyp");
        return page.evaluate(async (base64) => {
          const video = document.createElement("video");
          video.muted = true;
          video.src = `data:video/mp4;base64,${base64}`;
          await new Promise((resolve, reject) => {
            video.onloadeddata = resolve;
            video.onerror = () => reject(Error("The video does not play"));
          });
          const c = document.createElement("canvas");
          c.width = video.videoWidth;
          c.height = video.videoHeight;
          const x = c.getContext("2d");
          const at = async (time) => {
            video.currentTime = time;
            await new Promise((resolve) => (video.onseeked = resolve));
            x.drawImage(video, 0, 0);
            // The pixels of each quarter of the strip.
            return [0, 1, 2, 3].map((i) => {
              const h = Math.floor(c.height / 4);
              const { data } = x.getImageData(0, i * h, c.width, h);
              return data;
            });
          };
          const a = await at(0.3);
          const others = [await at(0.7), await at(1.2), await at(1.9)];
          const changed = a.map((part, i) => {
            const sums = others.map((b) => {
              let sum = 0;
              for (let j = 0; j < part.length; j += 40)
                sum += Math.abs(part[j] - b[i][j]) > 40;
              return sum;
            });
            return Math.max(...sums);
          });
          return { size: [c.width, c.height], time: video.duration, changed };
        }, data.toString("base64"));
      };
      const videoEvent = page.waitForEvent("download", { timeout: 60000 });
      const began = Date.now();
      await click("Download video");
      const film = await videoEvent;
      console.log("video made in", Date.now() - began, "ms");
      assert.match(film.suggestedFilename(), /^snapbooth-\d+\.mp4$/);
      const info = await inspect(await film.path());
      assert.deepEqual(info.size, [656, 1920]);
      assert(Math.abs(info.time - 4.5) < 0.1);
      // Only the photos with a clip move.
      assert(info.changed[0] < 20, String(info.changed));
      assert(
        info.changed.slice(1).every((n) => n > 50),
        String(info.changed),
      );
      await film.saveAs("/tmp/opencode/strip.mp4");
      // A draft keeps the clips.
      page.once("dialog", (dialog) => dialog.accept());
      await click("Save draft");
      await click("Drafts (1)");
      await page.reload();
      await click("Drafts (1)");
      await page.getByRole("button", { name: /^Open / }).click();
      await click("Back to photos");
      assert.equal(await page.locator(".clip-mark").count(), 3);
      await click("Drafts (1)");
      page.once("dialog", (dialog) => dialog.accept());
      await page.getByRole("button", { name: /^Delete / }).click();
      await page.locator(".drafts").waitFor({ state: "detached" });
      await click("Reset");
      await click("Start camera");
    }
    await page.waitForFunction(
      () => document.querySelector("video")?.srcObject?.active,
    );
    await page.evaluate(
      () =>
        (window.track = document
          .querySelector("video")
          .srcObject.getTracks()[0]),
    );
    await click("Close camera");
    await page.waitForFunction(() => window.track.readyState === "ended");
    await page.waitForFunction(
      () =>
        !document.fullscreenElement &&
        !document.querySelector(".viewfinder.expanded"),
    );
    await click("Reset");
    assert(await page.getByText("Customize").isDisabled());
    const upload = async (...colors) => {
      const files = colors.map((color) => {
        const buffer = Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="120" height="90" fill="${color}"/></svg>`,
        );
        return { name: `${color}.svg`, mimeType: "image/svg+xml", buffer };
      });
      await page.locator(".actions input[type=file]").setInputFiles(files);
      await page.waitForFunction(
        () => !document.querySelector(".actions button").disabled,
      );
    };
    await page.locator("input[type=file]").setInputFiles({
      name: "portrait.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="240"><rect width="120" height="240" fill="blue"/><rect width="120" height="60" fill="red"/></svg>`,
      ),
    });
    await click("Photo 1, replace");
    const preview = page.locator(".finder canvas");
    const sample = () =>
      preview.evaluate((c) =>
        Array.from(c.getContext("2d").getImageData(50, 50, 1, 1).data),
      );
    assert.deepEqual(await sample(), [0, 0, 255, 255]);
    await click("Fit");
    assert.deepEqual(await sample(), [255, 255, 255, 255]);
    await click("Fill");
    const box = await preview.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.9);
    await page.mouse.up();
    assert.deepEqual(await sample(), [255, 0, 0, 255]);
    await page.getByRole("slider").press("End");
    assert.equal(await page.getByRole("slider").inputValue(), "3");
    await click("Reset");
    await upload("red", "yellow", "blue", "purple");
    await click("Photo 2, replace");
    await upload("green");
    await page
      .locator(".paper button")
      .nth(0)
      .dragTo(page.locator(".paper button").nth(1));
    assert.equal(
      await page.locator(".paper button").nth(1).getAttribute("aria-pressed"),
      "true",
    );
    await click("Move earlier");
    await page.getByText("Photo adjustments").click();
    await page.getByLabel("Brightness").fill("0");
    assert.deepEqual(await sample(), [0, 0, 0, 255]);
    await click("Reset adjustments");
    assert.deepEqual(await sample(), [255, 0, 0, 255]);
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
      await click("Mint");
      assert.deepEqual(await pixel(0), [151, 230, 200, 255]);
      await page.locator("input[type=color]").fill("#123456");
      assert.deepEqual(await pixel(0), [18, 52, 86, 255]);
      // The border color shows at the corners of round photos.
      const corner = () =>
        page
          .locator("canvas")
          .evaluate((c) =>
            Array.from(c.getContext("2d").getImageData(62, 62, 1, 1).data),
          );
      assert.deepEqual(await corner(), [255, 0, 0, 255]);
      await click("Extra round");
      assert.deepEqual(await corner(), [18, 52, 86, 255]);
      assert.deepEqual(await pixel(100), [255, 0, 0, 255]);
      await click("Square");
      await click("Theater Ticket");
      assert.deepEqual(await pixel(0), [248, 237, 226, 255]);
      assert.equal(
        await page.locator("canvas").getAttribute("height"),
        String(1040 + 762 * count),
      );
      for (const name of [
        "Family Album",
        "Sunny Days",
        "Birthday",
        "Love Letter",
        "Anniversary",
        "Flower Garden",
        "Eid",
        "Christmas",
        "Autumn",
        "Valentine",
        "Date Night",
        "Wedding",
        "New Baby",
        "Mother's Day",
        "Father's Day",
        "Engagement",
        "Our Story",
        "Graduation",
        "Ramadan",
        "Retro Film",
        "Comic Book",
        "Newspaper",
        "Travel Postcard",
        "Minimal",
      ]) {
        await click(name);
        assert.equal(
          await page.locator("canvas").getAttribute("height"),
          String(532 + 800 * count),
        );
        assert.deepEqual(await pixel(600), [255, 0, 0, 255]);
        assert.deepEqual(await pixel(1400), [0, 128, 0, 255]);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      // Tabs also work with the arrow keys.
      await page.locator("#tab-Template").press("ArrowLeft");
      assert.equal(
        await page.locator("[role=tabpanel]:visible").getAttribute("id"),
        "panel-Export",
      );
      for (const name of ["Text", "Photo", "Stickers", "Export"]) {
        await page.locator(`#tab-${name}`).click();
        assert.equal(await page.locator("[role=tabpanel]:visible").count(), 1);
        if (count === 3)
          await page.screenshot({
            path: `/tmp/opencode/tab-${width}-${name}.png`,
          });
      }
      await click("Classic");
      const names = () =>
        page.locator(".template-grid button").allTextContents();
      const all = await names();
      assert.equal(all.length, 26);
      const grouped = [];
      for (const group of ["Family", "Couple", "Celebration", "Fun & simple"]) {
        await click(group);
        grouped.push(...(await names()));
      }
      // Each template is in exactly one group.
      assert.deepEqual(grouped.sort(), all.sort());
      await click("All");
      for (const layout of ["Grid", "Polaroid", "Horizontal"]) {
        await click(layout);
        assert.equal(
          await page.locator("canvas").getAttribute("width"),
          String(layout === "Horizontal" ? count * 1120 + 80 : 2320),
        );
      }
      await click("Strip");
      await (await field("Caption")).fill("Our day");
      await click("Add Hearts");
      const gifEvent = page.waitForEvent("download");
      await click("Download GIF");
      const gifData = await readFile(await (await gifEvent).path());
      assert.equal(gifData.toString("ascii", 0, 6), "GIF89a");
      assert.equal(gifData.readUInt16LE(6), 600);
      assert.equal(gifData.readUInt16LE(8), 545);
      assert.equal(gifData.toString("hex").split("21f904").length - 1, count);
      // Another tab deselects the sticker, and a tap selects it again.
      await click("Move Hearts 1");
      await click("Remove sticker");
      await (await field("Caption")).fill("");
      assert.deepEqual(await pixel(100), [255, 0, 0, 255]);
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
      const download = await event;
      assert.match(
        download.suggestedFilename(),
        /^snapbooth-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.png$/,
      );
      const data = await readFile(await download.path());
      assert.equal(data.readUInt32BE(16), 1200);
      assert.equal(data.readUInt32BE(20), count === 3 ? 2630 : 3480);
      await page.evaluate(() => {
        delete window.shared;
        navigator.canShare = () => false;
        navigator.share = async ({ files }) => {
          const [file] = files;
          const bitmap = await createImageBitmap(file);
          window.shared = [
            files.length,
            file.type,
            bitmap.width,
            bitmap.height,
          ];
          bitmap.close();
        };
      });
      await click("Share via WhatsApp");
      await page.getByText(/File sharing is unavailable/).waitFor();
      assert.equal(await page.evaluate(() => window.shared), undefined);
      await page.evaluate(() => {
        navigator.canShare = () => true;
      });
      await click("Share via WhatsApp");
      await page.waitForFunction(() => !!window.shared);
      assert.deepEqual(await page.evaluate(() => window.shared), [
        1,
        "image/png",
        1200,
        count === 3 ? 2630 : 3480,
      ]);
      await page.evaluate(() => {
        navigator.share = async () => {
          throw new DOMException("Cancelled", "AbortError");
        };
      });
      await click("Share via WhatsApp");
      await page.waitForFunction(
        () => !document.querySelector(".editor button").disabled,
      );
      assert.equal(
        await page.getByText(/File sharing is unavailable/).count(),
        0,
      );
      await (
        await reveal(page.getByText("Print layout", { exact: true }))
      ).click();
      await page
        .getByLabel("Paper size")
        .selectOption(count === 3 ? "A4" : "4 × 6 in (4R)");
      await page
        .getByLabel("Copies per page")
        .selectOption(String(count === 3 ? 4 : 2));
      const pdfEvent = page.waitForEvent("download");
      await click("Download PDF");
      const pdf = await pdfEvent;
      assert.match(pdf.suggestedFilename(), /^snapbooth-(A4|4R)-\d+\.pdf$/);
      const body = (await readFile(await pdf.path())).toString("latin1");
      assert(body.startsWith("%PDF-"));
      assert.equal(body.match(/\/I0 Do/g)?.length, count === 3 ? 4 : 2);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await click("Back to photos");
    }
    await click("Customize");
    await click("Love Letter");
    const image = () =>
      page.locator(".print-preview canvas").evaluate((c) => c.toDataURL());
    const changes = async (action) => {
      const before = await image();
      await action();
      await page.waitForTimeout(100);
      assert.notEqual(await image(), before);
    };
    for (const name of ["Title", "Subtitle"]) {
      const original = await image();
      await changes(async () =>
        (await field(name)).fill("Hidayat & family, 2026"),
      );
      await (await field(name)).fill("");
      await page.waitForTimeout(100);
      assert.equal(await image(), original);
    }
    const plain = await image();
    await changes(async () =>
      (await field("Template background color")).fill("#102030"),
    );
    await changes(async () =>
      (await field("Template text color")).fill("#f0e0d0"),
    );
    await click("Reset colors");
    await page.waitForTimeout(100);
    assert.equal(await image(), plain);
    await (await field("Template background color")).fill("#102030");
    await click("Birthday");
    await click("Love Letter");
    await page.waitForTimeout(100);
    assert.equal(await image(), plain);
    await (await field("Title")).fill("Our own title");
    await (await field("Caption")).fill("Family day");
    await click("Undo");
    assert.equal(
      await page.getByLabel("Caption", { exact: true }).inputValue(),
      "",
    );
    await click("Redo");
    assert.equal(
      await page.getByLabel("Caption", { exact: true }).inputValue(),
      "Family day",
    );
    for (const font of ["Handwriting", "Elegant", "Comic", "Modern"])
      await changes(() => click(font));
    await changes(async () =>
      (await field("Caption background color")).fill("#203040"),
    );
    await changes(async () =>
      (await field("Caption text color")).fill("#fff0aa"),
    );
    for (const name of ["Cool", "Vintage", "Soft", "Film"])
      await changes(() => click(name));
    await click("Original");
    for (const name of ["Rounded", "Extra round"])
      await changes(() => click(name));
    for (const layout of ["Grid", "Polaroid", "Horizontal"]) {
      await click(layout);
      await changes(() => click("Square"));
      await changes(() => click("Rounded"));
    }
    await click("Strip");
    const bare = await image();
    await changes(() => click("Add Hearts"));
    await changes(() => click("Add Stars"));
    const handle = page.getByRole("button", { name: "Move Stars 2" });
    await handle.scrollIntoViewIfNeeded();
    const from = await handle.boundingBox();
    const stage = await page.locator(".stage").boundingBox();
    const middle = [stage.x + stage.width / 2, stage.y + stage.height / 2];
    await changes(async () => {
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(...middle, { steps: 5 });
      await page.mouse.up();
    });
    const to = await handle.boundingBox();
    assert(Math.abs(to.x + to.width / 2 - middle[0]) < 3);
    assert(Math.abs(to.y + to.height / 2 - middle[1]) < 3);
    await changes(() => handle.press("ArrowLeft"));
    await changes(async () => (await field("Sticker size")).fill("2"));
    await changes(async () => (await field("Sticker rotation")).fill("90"));
    // Rotation, size, and the whole move are one undo step each.
    for (let i = 0; i < 3; i++) await click("Undo");
    const undone = await handle.boundingBox();
    assert(Math.abs(undone.x - from.x) < 3);
    for (let i = 0; i < 3; i++) await click("Redo");
    await handle.click();
    await click("Remove sticker");
    await page.screenshot({ path: `/tmp/opencode/ed-${width}.png` });
    await click("Move Hearts 1");
    const withHeart = await image();
    await changes(() => click("Remove sticker"));
    assert.equal(await image(), bare);
    await click("Undo");
    page.on("dialog", (dialog) =>
      dialog.type() === "prompt"
        ? dialog.accept("Family album")
        : dialog.accept(),
    );
    const told = (text) =>
      page.getByRole("status").filter({ hasText: text }).waitFor();
    // An emoji and a half transparent picture, both kept in the draft.
    await changes(() => click("Add Party face"));
    await click("Undo");
    await page.getByLabel("Sticker picture").setInputFiles({
      name: "sticker.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="100" height="100" fill="lime"/></svg>`,
      ),
    });
    const picture = page.getByRole("button", { name: "Move Picture 2" });
    await picture.waitFor();
    await page.waitForTimeout(100);
    const [covered, clear] = await page
      .locator(".print-preview canvas")
      .evaluate((c) => {
        const at = (x) =>
          Array.from(c.getContext("2d").getImageData(x, 110, 1, 1).data);
        return [at(1100 - 90), at(1100 + 90)];
      });
    assert.deepEqual(covered, [0, 255, 0, 255]);
    assert.notDeepEqual(clear, [0, 255, 0, 255]);
    const decorated = await image();
    await page.getByLabel("Sticker picture").setInputFiles({
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("not a picture"),
    });
    await page.getByText(/Could not read the picture/).waitFor();
    await page.screenshot({ path: `/tmp/opencode/stk-${width}.png` });
    await click("Save draft");
    await told("Saved “Our own title”.");
    // A second save changes the same draft.
    await click("Save draft");
    await told("Saved changes to “Our own title”.");
    await click("Drafts (1)");
    await click("Rename Our own title");
    await told("Renamed to “Family album”.");
    await (await field("Title")).fill("Second");
    await click("Save as new");
    await told("Saved “Second”.");
    assert.equal(await page.locator(".drafts li").count(), 2);
    assert.equal(await page.locator(".drafts img").count(), 2);
    await page.screenshot({ path: `/tmp/opencode/dr-${width}.png` });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.reload();
    await click("Drafts (2)");
    await click("Open Second");
    await told("Opened “Second”");
    assert.equal(
      await page.getByLabel("Title", { exact: true }).inputValue(),
      "Second",
    );
    await click("Drafts (2)");
    await click("Open Family album");
    await told("Opened “Family album”");
    assert.equal(
      await page.getByLabel("Caption", { exact: true }).inputValue(),
      "Family day",
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Love Letter" })
        .getAttribute("aria-pressed"),
      "true",
    );
    await page.waitForTimeout(100);
    assert.notEqual(decorated, withHeart);
    assert.equal(await image(), decorated);
    assert.equal(
      await page.getByLabel("Title", { exact: true }).inputValue(),
      "Our own title",
    );
    // A draft from an older version has only sticker names.
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open("snapbooth", 1);
          open.onerror = reject;
          open.onsuccess = () => {
            const tx = open.result.transaction("drafts", "readwrite");
            const table = tx.objectStore("drafts");
            table.openCursor().onsuccess = ({ target }) => {
              const old = target.result.value;
              delete old.name;
              delete old.savedAt;
              delete old.thumb;
              table.clear();
              old.options.stickers = ["Hearts", "Stars"];
              table.put(old, "current");
            };
            tx.oncomplete = () => {
              open.result.close();
              resolve();
            };
          };
        }),
    );
    await page.reload();
    await click("Drafts (1)");
    await click("Open Saved draft");
    await page.getByRole("button", { name: "Move Stars 2" }).waitFor();
    await click("Drafts (1)");
    await click("Delete Saved draft");
    await told("Deleted “Saved draft”.");
    assert.equal(await page.locator(".drafts").count(), 0);
    await click("Back to photos");
    await click("Photo 1, replace");
    await page.getByText("Photo adjustments").click();
    await page.getByLabel("Brightness").fill("0");
    await click("Undo");
    assert.deepEqual(await sample(), [255, 0, 0, 255]);
    await click("Redo");
    assert.deepEqual(await sample(), [0, 0, 0, 255]);
    await click("Reset adjustments");
    assert(await page.getByRole("button", { name: "Redo" }).isDisabled());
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
