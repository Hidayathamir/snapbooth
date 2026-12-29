import { test, expect } from "vitest";
import { height } from "./strip";
test("border and gaps", () => expect([3, 4].map(height)).toEqual([2630, 3480]));
