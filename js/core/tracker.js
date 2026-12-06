import { TRACKING } from '../config.js';
import { distance, distanceToSegment, toCoord } from './geo.js';

function pausedBefore(pauses, t) {
  return pauses.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(t, to) - from), 0);
}

export class Tracker {
  constructor(points, startTime) {
    this.points = points;
    this.startTime = startTime;
    this.splits = [];
    this.trace = [];
    this.pauses = [];
    this.distance = 0;
    this.maxKmh = 0;
    this.kmh = 0;
    this.lastMoveAt = 0;
    this.anchor = null;
    this.previous = null;
    this.endedAt = null;
  }

  get done() {
    return this.endedAt !== null;
  }

  add(fix) {
    if (this.done || fix.acc > TRACKING.MAX_ACCURACY) return false;

    const t = fix.t - this.startTime;
    if (t < 0) return false;

    const position = toCoord(fix);
    const previous = this.previous;
    if (!previous) {
      this.previous = { t, position };
      this.anchor = position;
      this.trace.push([t, ...position, 0]);
      return true;
    }

    const seconds = (t - previous.t) / 1000;
    if (seconds <= 0) return false;

    const step = distance(previous.position, position);
    if (step / seconds > TRACKING.MAX_SPEED) return false;

    this.#updateMovement(fix, { t, position, step, seconds });
    this.trace.push([t, ...position, Math.round(this.kmh)]);
    this.#passCheckpoints(previous.position, position, t);
    this.previous = { t, position };

    if (this.splits.length === this.points.length - 1) this.finish(fix.t);
    return true;
  }

  finish(now) {
    if (this.done) return;
    const t = now - this.startTime;
    const stoppedSince = this.#stoppedSince(t);
    if (stoppedSince !== null) this.pauses.push([stoppedSince, t]);
    this.endedAt = t;
  }

  snapshot(now) {
    const total = this.done ? this.endedAt : now - this.startTime;
    const stoppedSince = this.#stoppedSince(total);
    const stopped = stoppedSince !== null;
    const penalty = pausedBefore(this.pauses, total) + (stopped ? total - stoppedSince : 0);
    return {
      counted: total - penalty,
      penalty,
      stops: this.pauses.length + (stopped ? 1 : 0),
      stopped,
    };
  }

  sectorTimes() {
    const marks = this.splits.map((t) => this.#toCounted(t));
    return marks.map((mark, i) => mark - (i ? marks[i - 1] : 0));
  }

  result(now) {
    const total = this.done ? this.endedAt : now - this.startTime;
    const stoppedSince = this.#stoppedSince(total);
    const pauses = stoppedSince === null ? this.pauses : [...this.pauses, [stoppedSince, total]];
    const counted = (t) => t - pausedBefore(pauses, t);

    return {
      complete: this.splits.length === this.points.length - 1,
      total,
      counted: counted(total),
      penalty: pausedBefore(pauses, total),
      stops: pauses.length,
      distance: this.distance,
      maxKmh: this.maxKmh,
      sectors: this.sectorTimes(),

      trace: this.trace.map(([t, lng, lat, kmh]) => [
        Math.round(counted(t)),
        Number(lng.toFixed(6)),
        Number(lat.toFixed(6)),
        kmh,
      ]),
    };
  }

  #toCounted(t) {
    return t - pausedBefore(this.pauses, t);
  }

  #stoppedSince(t) {
    const idle = t - this.lastMoveAt;
    return !this.done && idle > TRACKING.STOP_AFTER_MS ? this.lastMoveAt : null;
  }

  #updateMovement(fix, { t, position, step, seconds }) {
    const hasSpeed = Number.isFinite(fix.speed) && fix.speed >= 0;
    const fromAnchor = distance(this.anchor, position);
    const jitter = Math.max(5, Math.min((fix.acc || 0) * 0.5, 15));
    const moving = hasSpeed ? fix.speed >= TRACKING.STOP_SPEED : fromAnchor > jitter;

    if (!moving) {
      this.kmh = 0;
      return;
    }

    const signalLost =
      seconds * 1000 >= TRACKING.STOP_AFTER_MS && step / seconds >= TRACKING.STOP_SPEED * 2;

    if (t - this.lastMoveAt > TRACKING.STOP_AFTER_MS && !signalLost) {
      const end = Math.max(this.previous.t, this.lastMoveAt + TRACKING.STOP_AFTER_MS);
      this.pauses.push([this.lastMoveAt, end]);
    }

    this.lastMoveAt = t;
    this.distance += fromAnchor;
    this.anchor = position;
    this.kmh = (hasSpeed ? fix.speed : step / seconds) * 3.6;
    this.maxKmh = Math.max(this.maxKmh, this.kmh);
  }

  #passCheckpoints(from, to, t) {
    while (this.splits.length < this.points.length - 1) {
      const index = this.splits.length + 1;
      const target = toCoord(this.points[index]);
      if (distanceToSegment(target, from, to) > TRACKING.RADIUS) break;

      const isLoopFinish =
        index === this.points.length - 1 &&
        distance(toCoord(this.points[0]), target) <= TRACKING.RADIUS * 2;
      if (isLoopFinish && this.distance < TRACKING.RADIUS * 3) break;

      this.splits.push(t);
    }
  }
}