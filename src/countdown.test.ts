import { test, expect } from "vitest";
import { remaining } from "./countdown";
test.each([3, 5, 10])("wait %i full seconds", (duration) => {
  const end = duration * 1000;
  expect(
    [0, 999, 1000, end - 1, end, end + 1].map((ms) => remaining(ms, duration)),
  ).toEqual([duration, duration, duration - 1, 1, 0, 0]);
});
