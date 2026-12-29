// Regenerate the launcher and splash bitmaps from Snapbooth's own camera art.
import { chromium } from "playwright";
import { readFile, writeFile, readdir } from "node:fs/promises";
const root = "android/app/src/main/res";
const art =
  "data:image/svg+xml;base64," +
  (await readFile("public/camera.svg")).toString("base64");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const path of await readdir(root, { recursive: true })) {
    if (!/(ic_launcher(_round|_foreground)?|splash)\.png$/.test(path)) continue;
    const file = `${root}/${path}`;
    const data = await readFile(file);
    const output = await page.evaluate(
      async ({ art, path, w, h }) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const foreground = path.includes("foreground");
        if (!foreground) {
          ctx.fillStyle = "#481312";
          if (path.includes("round")) {
            ctx.beginPath();
            ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
            ctx.fill();
          } else ctx.fillRect(0, 0, w, h);
        }
        const img = new Image();
        img.src = art;
        await img.decode();
        const size =
          Math.min(w, h) *
          (foreground ? 0.72 : path.includes("splash") ? 0.36 : 1);
        ctx.drawImage(
          img,
          (w - size) / 2,
          (h - (size * 145) / 210) / 2,
          size,
          (size * 145) / 210,
        );
        return canvas.toDataURL().split(",")[1];
      },
      { art, path, w: data.readUInt32BE(16), h: data.readUInt32BE(20) },
    );
    await writeFile(file, Buffer.from(output, "base64"));
  }
} finally {
  await browser.close();
}
