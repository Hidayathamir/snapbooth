import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";

async function load() {
  const files = await FilesetResolver.forVisionTasks(
    new URL("./vision", document.baseURI).href,
  );
  return ImageSegmenter.createFromOptions(files, {
    baseOptions: {
      modelAssetPath: new URL("./selfie.tflite", document.baseURI).href,
    },
    runningMode: "IMAGE",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}
let pending: ReturnType<typeof load> | undefined;
const cache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export async function personMask(source: HTMLCanvasElement) {
  const saved = cache.get(source);
  if (saved) return saved;
  pending ??= load().catch((error) => {
    pending = undefined;
    throw error;
  });
  const model = await pending;
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 640 / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const result = model.segment(canvas);
  try {
    const mask = result.confidenceMasks![0];
    const values = mask.getAsFloat32Array();
    const pixels = ctx.createImageData(mask.width, mask.height);
    let detected = 0;
    for (let i = 0; i < values.length; i++) {
      const v = Math.min(1, Math.max(0, (values[i] - 0.25) * 2));
      pixels.data[4 * i + 3] = 255 * v * v * (3 - 2 * v);
      if (v > 0.5) detected++;
    }
    if (detected < values.length * 0.002) throw Error("No person detected");
    canvas.width = mask.width;
    canvas.height = mask.height;
    ctx.putImageData(pixels, 0, 0);
    cache.set(source, canvas);
    return canvas;
  } finally {
    result.close();
  }
}
