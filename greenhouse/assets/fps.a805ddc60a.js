// Rolling mean of the last frame times: is this phone keeping up with the animation?
// The budget is 30 fps, with the drop to still pictures below 25 fps (a mean above 40 ms).

export const SLOW_MS = 40;
const FRAMES = 12;      // about half a second at the slow end: a single hiccup does not count
const PAUSE_MS = 1000;  // a longer gap is a hidden tab, not a slow frame

export class FrameMeter {
  constructor({ frames = FRAMES, slowMs = SLOW_MS } = {}) {
    this.frames = frames;
    this.slowMs = slowMs;
    this.reset();
  }

  // Call when an animation starts: the time since the last one is not a frame.
  reset() {
    this.last = null;
    this.times = [];
  }

  // Take one requestAnimationFrame timestamp; true once the mean of a full window is too slow.
  tick(now) {
    const dt = this.last === null ? null : now - this.last;
    this.last = now;
    if (dt === null || dt <= 0 || dt > PAUSE_MS) return false;
    this.times.push(dt);
    if (this.times.length > this.frames) this.times.shift();
    return this.times.length === this.frames && this.mean() > this.slowMs;
  }

  mean() {
    return this.times.reduce((a, b) => a + b, 0) / this.times.length;
  }
}
