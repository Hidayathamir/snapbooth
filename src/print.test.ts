import { expect, test } from "vitest";
import { papers, sheet } from "./print";

test("fits full copies inside print margins without overlap", () => {
  for (const paper of Object.values(papers)) {
    for (const copies of [1, 2, 4]) {
      for (const ratio of [1200 / 3480, 1200 / 4088, 1.3, 4.5]) {
        const { width, height, boxes } = sheet(paper, copies, ratio);
        expect(boxes).toHaveLength(copies);
        expect(width * height).toBeCloseTo(paper[0] * paper[1]);
        boxes.forEach(({ x, y, w, h }, i) => {
          expect(w / h).toBeCloseTo(ratio);
          expect(Math.min(x, y, width - x - w, height - y - h)).toBeGreaterThan(
            7.99,
          );
          for (const b of boxes.slice(0, i)) {
            expect(
              Math.max(Math.abs(x - b.x) - w, Math.abs(y - b.y) - h),
            ).toBeGreaterThan(7.99);
          }
        });
      }
    }
  }
});
