import { MathUtils, Vector2 } from 'three';

export const eyeHeight = 1.57;
export const flightHeight = 2.10;
export const clearance = .10;
export const walkingRadius = .135;
const radiansPerSecond = MathUtils.degToRad(100);
const deadZone = .08;

// Preserve heading at the edge, including diagonal inputs. The response curve is
// applied once to the length, so a half throw above the dead zone gives 25%.
export function analog(x, y, out = new Vector2()) {
  const radius = Math.hypot(x, y);
  if (radius <= deadZone) return out.set(0, 0);
  const amount = (Math.min(radius, 1) - deadZone) / (1 - deadZone);
  return out.set(x, y).multiplyScalar(amount * amount / radius);
}

// Each channel brakes from its own last velocity over a fixed time. Integrate
// the triangle under the ramp, including the last partial frame at low FPS.
function channel(seconds) {
  const velocity = new Vector2(), start = new Vector2(), distance = new Vector2();
  let remaining = 0;
  function clear() {
    remaining = 0;
    velocity.set(0, 0);
  }
  return {
    clear,
    get active() { return remaining > 0; },
    sample(input, dt, reduce) {
      if (input.lengthSq()) {
        remaining = seconds;
        velocity.copy(input);
        start.copy(input);
        return distance.copy(input).multiplyScalar(dt);
      }
      if (!remaining || reduce) {
        clear();
        return distance.set(0, 0);
      }
      const step = Math.min(dt, remaining);
      remaining -= step;
      distance.copy(velocity);
      velocity.copy(start).multiplyScalar(remaining / seconds);
      return distance.add(velocity).multiplyScalar(step / 2);
    },
  };
}

export function createMotion() {
  const walk = channel(.10), fly = channel(.30), lift = channel(.20), look = channel(.08);
  const moveInput = new Vector2(), lookInput = new Vector2(), liftInput = new Vector2();
  const step = { forward: 0, right: 0, up: 0, yaw: 0, pitch: 0 };
  return {
    reset(axis) {
      if (!axis || axis === 'move') { walk.clear(); fly.clear(); }
      if (!axis || axis === 'look') look.clear();
      if (!axis || axis === 'lift') lift.clear();
    },
    get active() { return walk.active || fly.active || lift.active || look.active; },
    integrate(walking, input, settings, dt, reduce) {
      const travel = (walking ? walk : fly).sample(
        analog(input.x, input.y, moveInput).multiplyScalar((walking ? 1.4 : 3) * settings.speed), dt, reduce);
      const turn = look.sample(
        analog(input.pan, input.tilt, lookInput).multiplyScalar(radiansPerSecond * settings.sensitivity), dt, reduce);
      if (input.up && input.down) lift.clear();
      const vertical = walking ? 0 : Number(input.up) - Number(input.down);
      step.up = lift.sample(liftInput.set(0, vertical * settings.speed), dt, reduce).y;
      step.forward = -travel.y;
      step.right = travel.x;
      step.yaw = -turn.x;
      step.pitch = -turn.y;
      return step;
    },
  };
}
