export function remaining(ms: number, duration = 3) {
  return Math.max(0, duration - Math.floor(ms / 1000));
}
