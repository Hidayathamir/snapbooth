import { mkdir, cp } from "node:fs/promises";
await mkdir("public/vision", { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/vision", {
  recursive: true,
  filter: (path) => !path.includes("mask_tracker"),
});
