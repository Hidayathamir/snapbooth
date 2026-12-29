import { test, expect } from "vitest";
import { filters, height, tint, type Filter } from "./strip";
test("border and gaps", () => expect([3, 4].map(height)).toEqual([2630, 3480]));

const run = (filter: Filter, ...rgb: number[]) => {
  const pixels = new Uint8ClampedArray([...rgb, 255]);
  tint(pixels, filter);
  return Array.from(pixels);
};
test("every filter keeps the photo opaque and visible", () => {
  for (const filter of filters) {
    const dark = run(filter, 30, 30, 30),
      bright = run(filter, 220, 220, 220);
    expect([dark[3], bright[3]]).toEqual([255, 255]);
    expect(bright[1] - dark[1]).toBeGreaterThan(120);
  }
});
test("filters move the colors in the expected direction", () => {
  expect(run("Original", 10, 20, 30)).toEqual([10, 20, 30, 255]);
  const [warm, cool, vintage] = (["Warm", "Cool", "Vintage"] as const).map(
    (name) => run(name, 120, 120, 120),
  );
  expect(warm[0]).toBeGreaterThan(warm[2]);
  expect(cool[2]).toBeGreaterThan(cool[0]);
  expect(vintage[0]).toBeGreaterThan(vintage[2]);
  expect(run("Soft", 0, 0, 0)[0]).toBeGreaterThan(30);
});
