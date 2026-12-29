export function remaining(ms: number) {
  return Math.max(0, 3 - Math.floor(ms / 1000));
}
