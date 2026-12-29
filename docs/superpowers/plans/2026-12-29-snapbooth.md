# Snapbooth V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create an English photo booth that exports a printable PNG on phones and computers.

**Architecture:** Keep four optional photos in memory. Display the first three or four and use the same canvas for preview and download.

**Tech Stack:** React, TypeScript, Vite, Tailwind CSS, Canvas API, GitHub Pages.

## Global Constraints

- Follow Mon Booth’s layout and visual style with Snapbooth branding.
- Never send photos to a server. Clear photos on reset or reload.
- No accounts, backend, database, payments, or remote sessions.
- Three-second countdown. Three or four photos in a vertical strip.
- Original, monochrome, and warm filters. White and black frames.
- Export at 1200 pixels wide. Height follows the selected layout.

---

Read `docs/superpowers/specs/2026-12-29-snapbooth-design.md` first.
Use `npm test` for a single unit test run. Run `npm run build` before each commit.

### Task 1: Upload, review, and replace

**Create:** `package.json`, `package-lock.json`, `.gitignore`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/style.css`, `src/session.ts`, `src/session.test.ts`.

**Interface:** `type Shot = HTMLCanvasElement | null`; `replace<T>(slots: T[], index: number, shot: T): T[]`. App owns slots, active index, and count.

- [ ] Set up the Vite React TypeScript starter in a temporary directory. Copy its build files into the repository, preserving docs and Git history. Install Tailwind CSS with its Vite plugin and Vitest. Set `test` to `vitest run`. Ignore `node_modules` and `dist`.
- [ ] In `src/session.test.ts` import `test, expect` from `vitest` and `replace` from `./session`. Run `npm test`; expect a missing module.

```ts
test("replace only the selected shot", () => {
  const old = [1, 2, 3, 4];
  expect(replace(old, 1, 9)).toEqual([1, 9, 3, 4]);
  expect(old[1]).toBe(2);
});
```

- [ ] Export `Shot` and the following function from `src/session.ts`:

```ts
export function replace<T>(slots: T[], index: number, shot: T): T[] {
  return slots.map((item, i) => (i === index ? shot : item));
}
```

- [ ] Inspect the reference on desktop and mobile. Record control order, spacing, and colors in `docs/layout.md`. Build the Snapbooth header, capture area, numbered thumbnails, upload and reset controls. Stack panels on narrow screens. Give each button a text label and visible keyboard focus.
- [ ] Decode one local image at a time into a detached canvas. Replace the selected slot only after decoding succeeds. Show a readable error for invalid files. Clear the file input after each attempt. Discard pending results after reset.
- [ ] Run `npm test`. Upload three distinct photos, replace the second, then reload. Expect one changed thumbnail before reload and zero photos after it.
- [ ] Commit: `git add .` then `git commit -m "Add local photo selection and review"`.

### Task 2: Camera and countdown

**Create:** `src/Camera.tsx`, `src/countdown.ts`, `src/countdown.test.ts`. **Modify:** `src/App.tsx`, `src/style.css`.

**Interface:** `Camera` takes `onShot: (shot: HTMLCanvasElement) => void` and `onClose: () => void`. Pass each shot to Task 1’s `replace`. `remaining(ms: number): number` takes elapsed milliseconds.

- [ ] Import `test, expect` from `vitest` and `remaining` from `./countdown`. Run `npm test`; expect missing `countdown`.

```ts
test("wait three full seconds", () => {
  expect([0, 999, 1000, 2000, 2999, 3000, 4000].map(remaining)).toEqual([
    3, 3, 2, 1, 1, 0, 0,
  ]);
});
```

- [ ] Add `src/countdown.ts`:

```ts
export function remaining(ms: number) {
  return Math.max(0, 3 - Math.floor(ms / 1000));
}
```

- [ ] Request video only on Start camera. Show a muted inline preview. Keep upload available after denial, missing hardware, or an insecure connection. Disable capture until video dimensions are available.
- [ ] Start one timer on Capture. Display `remaining` until zero, then draw exactly one video frame to a new canvas and call `onShot`. Lock slot selection during countdown. Allow cancellation.
- [ ] Cancel timers and stop all tracks on close, reset, step change, or unmount. Stop late permission results if the component closed. Retake into the selected slot.
- [ ] Run `npm test`. Verify deny → upload, allow → capture, cancel → no shot, and close → camera indicator off.
- [ ] Commit: `git add src` then `git commit -m "Add timed webcam capture and cleanup"`.

### Task 3: Strip preview and PNG export

**Create:** `src/strip.ts`, `src/strip.test.ts`, `src/Editor.tsx`, `README.md`. **Modify:** `src/App.tsx`, `src/style.css`, `vite.config.ts`.

**Interface:** `Editor` receives `shots: Shot[]` and `onBack: () => void`. `paint(target: HTMLCanvasElement, shots: HTMLCanvasElement[], frame: 'white'|'black', filter: 'original'|'monochrome'|'warm'): void`. `height(count:number): number`.

- [ ] Import `test, expect` from `vitest` and `height` from `./strip`. Run `npm test`; expect missing `strip`.

```ts
test("include borders and gaps", () => {
  expect([3, 4].map(height)).toEqual([2630, 3480]);
});
```

- [ ] Export geometry in `src/strip.ts`:

```ts
export const height = (count: number) => 120 + count * 810 + (count - 1) * 40;
```

- [ ] Let users switch between three and four slots without losing the fourth. Pass only visible slots to Editor. Check for missing shots before painting or enabling Download.
- [ ] Fill the 1200-wide canvas with the selected frame color. Center-crop each source to 4:3 and draw at `(60, 60 + 850*i)` sized 1080 × 810. Apply filters to output pixels only. For monochrome use luminance; for warm add 15 to red and subtract 10 from blue. Preserve frame color.
- [ ] Scale the canvas with CSS. Encode that canvas as PNG on Download. Save as `snapbooth.png`, release the temporary URL, and retain edits on failure. Show Retry if encoding returns null or throws.
- [ ] Set Vite `base: './'`. Document install, local start, camera permissions, tests, and publishing `dist` to GitHub Pages in `README.md`. Do not publish.
- [ ] Run `npm test`, `npm run build`, and `npm run preview`. Test both layouts on phone and desktop. Check PNG dimensions, crop, colors, filter reversal, disabled incomplete exports, reset, and retry after simulated encoding failure. Inspect network traffic for photo transfers. Record any unavailable device checks in the handoff.
- [ ] Commit: `git add src vite.config.ts README.md` then `git commit -m "Add strip editing and local HD PNG export"`.
