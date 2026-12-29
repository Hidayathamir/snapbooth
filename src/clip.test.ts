import { test, expect } from "vitest";
import { frameAt } from "./clip";
import { videoSize } from "./video";

test("shows the last frame before the time", () => {
  const image = new Blob();
  const frames = [-2, -1, -0.5].map((time) => ({ time, image }));
  expect(frameAt(frames, -3).time).toBe(-2);
  expect(frameAt(frames, -0.7).time).toBe(-1);
  expect(frameAt(frames, 0).time).toBe(-0.5);
});
test("video sizes fit phones and encoders", () => {
  for (const [w, h] of [
    [1200, 3480],
    [2400, 2352],
    [4560, 930],
  ]) {
    const { width, height } = videoSize(w, h);
    expect(width % 16).toBe(0);
    expect(height % 16).toBe(0);
    expect(Math.max(width, height)).toBeLessThanOrEqual(1920);
    expect(Math.min(width, height)).toBeLessThanOrEqual(1088);
    expect(Math.abs(width / height / (w / h) - 1)).toBeLessThan(0.03);
  }
});
