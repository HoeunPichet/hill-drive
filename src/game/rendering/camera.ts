import * as THREE from 'three';
import { damp } from '../../shared/math';

export interface CameraFeel {
  shake: boolean;
  reducedMotion: boolean;
}

/** Screens narrower than this, such as a phone or tablet held upright, get the wider framing. */
const NARROW_ASPECT = 1.2;
/** Degrees the view widens at top speed. Upright phones start wide already. */
const FOV_SPEED = 13;
const FOV_SPEED_NARROW = 7;
/** Metres the camera sinks towards the road at top speed, so more ground rushes by in front of it. */
const SPEED_DROP = 0.75;
/** Metres the vehicle pulls ahead of the camera, or falls back into it, for each m/s² of a launch or a stop. */
const SURGE = 0.11;
const SURGE_MAX = 0.9;
/** Metres back for each metre of a jump above the ride height. */
const JUMP_BACK = 0.9;

/** Metres ahead of the vehicle that the chase view looks at when standing. */
const CHASE_LOOK = 9;

export class FollowCamera {
  readonly camera: THREE.PerspectiveCamera;
  private lookX = 0;
  private lookY = 6;
  private camX = -8;
  private camY = 9;
  private shake = 0;
  private camZ = 10.4;
  private raceView = false;
  /** Three-quarter view from behind, for runs that are steered. */
  private chase = false;
  private bend = 0;
  private bendZ = 0;
  private lift = 0;
  private fov = 50;
  private pace = 0;
  private height = 0;
  private surge = 0;
  private lastVx = 0;
  /** Sideways place of the road the vehicle is on, and the camera's way there. */
  private lane = 0;
  private laneZ = 0;
  private feel: CameraFeel = { shake: true, reducedMotion: false };

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 220);
    this.resize(aspect);
    this.camera.position.set(-6, 8, this.camZ);
  }

  setFeel(feel: CameraFeel): void {
    this.feel = feel;
  }

  setLane(z: number): void {
    this.lane = z;
  }

  setRaceView(enabled: boolean): void {
    this.raceView = enabled;
    this.resize(this.camera.aspect);
  }

  setChase(enabled: boolean): void {
    this.chase = enabled;
    this.resize(this.camera.aspect);
  }

  /** Where the road goes further ahead, so the view turns into a bend before the vehicle does. */
  setBend(z: number): void {
    this.bend = z;
  }

  /** Metres the camera stands behind the vehicle. The caller needs it to keep the hill behind out of the lens. */
  get behind(): number {
    const portrait = this.camera.aspect < NARROW_ASPECT;
    if (this.chase) return portrait ? 12.5 : 11.2;
    return portrait ? (this.raceView ? 7.4 : 3.4) : this.raceView ? 10.4 : 5.8;
  }

  /** `lift` moves the picture up by a share of the screen height, so touch pedals do not cover the vehicle. */
  resize(aspect: number, lift = this.lift): void {
    this.camera.aspect = aspect;
    this.lift = lift;
    if (lift > 0) this.camera.setViewOffset(aspect * 1000, 1000, 0, lift * 1000, aspect * 1000, 1000);
    else this.camera.clearViewOffset();
    const portrait = aspect < NARROW_ASPECT;
    this.fov = this.chase ? (portrait ? 66 : 54) : portrait ? 70 : 50;
    this.camera.fov = this.fov;
    this.camZ = portrait ? (this.raceView ? 21.4 : 16.2) : this.raceView ? 16.8 : 12.8;
    if (this.chase) this.camZ = portrait ? 3.8 : 7.2;
    this.camera.updateProjectionMatrix();
  }

  snap(x: number, y: number, floorY = Number.NEGATIVE_INFINITY): void {
    const portrait = this.camera.aspect < NARROW_ASPECT;
    this.lookX = x + (portrait ? (this.raceView ? 5.4 : 2.4) : this.raceView ? 3.2 : 5.1);
    this.lookY = Math.max(y + (this.raceView ? 0.72 : 1.15), floorY + 0.9);
    this.camX = x - this.behind;
    if (this.chase) this.lookX = x + CHASE_LOOK;
    this.camY = Math.max(y + (this.raceView ? 5.35 : 3.15), floorY + 2.6);
    this.shake = 0;
    this.pace = 0;
    this.height = 0;
    this.surge = 0;
    this.lastVx = 0;
    this.laneZ = this.lane;
    this.bendZ = this.bend;
    this.camera.position.set(this.camX, this.camY, this.camZ + this.laneZ);
    this.camera.lookAt(this.lookX, this.lookY, this.aimZ());
  }

  /** Between the vehicle and the road ahead, so both stay in the picture. */
  private aimZ(): number {
    return this.chase ? this.laneZ + (this.bendZ - this.laneZ) * 0.4 : this.laneZ;
  }

  addLanding(impact: number): void {
    if (!this.feel.shake || this.feel.reducedMotion) return;
    this.shake = Math.min(0.2, this.shake + Math.min(0.16, impact * 0.014));
  }

  applyPhoto(x: number, y: number, yaw: number, pitch: number, zoom: number): void {
    const dist = this.camZ * zoom;
    this.camX = x - Math.cos(yaw) * dist;
    this.camY = y + 2.2 + pitch * 5;
    this.lookX = x + 1.4;
    this.lookY = y + 1.05;
    this.shake = 0;
    this.camera.position.set(this.camX, this.camY, Math.sin(yaw) * dist + this.camZ * 0.35 + this.lane);
    this.camera.lookAt(this.lookX, this.lookY, this.lane);
  }

  /** Metres of road the camera looks past the vehicle. The caller samples the road height at the same point. */
  lookAheadFor(vx: number): number {
    const lookScale = this.feel.reducedMotion ? 0.45 : 1;
    if (this.chase) return CHASE_LOOK + Math.max(0, vx) * 0.16 * lookScale;
    const portrait = this.camera.aspect < NARROW_ASPECT;
    return this.raceView
      ? ((portrait ? 5.2 : 2.2) + Math.max(0, vx) * 0.1) * lookScale
      : ((portrait ? 2.4 : 5.6) + Math.max(0, vx) * (portrait ? 0.27 : 0.38)) * lookScale;
  }

  /**
   * `pace` is the share of the top speed, above 1 during Rush. The view widens and sinks with it, so fast looks fast, lags a
   * launch and closes in on a stop, and steps back from a high jump so the height shows. Reduced motion keeps all of it still.
   */
  update(x: number, y: number, vx: number, dt: number, aheadY = y, floorY = Number.NEGATIVE_INFINITY, pace = 0): void {
    const portrait = this.camera.aspect < NARROW_ASPECT;
    const lookAhead = this.lookAheadFor(vx);
    const follow = this.feel.reducedMotion ? 7.2 : 4.6;
    const crest = Math.max(0, aheadY - y) * (this.feel.reducedMotion ? 0.18 : 0.38);
    const back = this.behind;
    const lookTarget = Math.max(y + (this.raceView ? 0.78 : 1.22) + crest, floorY + 0.9);
    const camTarget = Math.max(
      y + (this.raceView ? 5.35 : 3.28) + Math.min(0.7, Math.max(0, vx) * 0.03) + crest * 0.35,
      floorY + 2.6,
    );
    this.lookX = damp(this.lookX, x + lookAhead, follow + 0.2, dt);
    this.lookY = damp(this.lookY, lookTarget, follow - 0.4, dt);
    this.camX = damp(this.camX, x - back, follow - 0.2, dt);
    this.camY = Math.max(damp(this.camY, camTarget, follow - 0.8, dt), floorY + 2.6);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const ox = this.shake * Math.sin(performance.now() * 0.04) * 0.35;
    const oy = this.shake * Math.cos(performance.now() * 0.05) * 0.28;
    const still = this.feel.reducedMotion;
    this.pace = damp(this.pace, still ? 0 : Math.min(1.35, Math.max(0, pace)), 2.6, dt);
    this.height = damp(this.height, still || !Number.isFinite(floorY) ? 0 : Math.min(3, Math.max(0, y - floorY - 1.4)), 5, dt);
    const push = Math.max(-12, Math.min(12, (vx - this.lastVx) / Math.max(dt, 1 / 240)));
    this.lastVx = vx;
    this.surge = damp(this.surge, still ? 0 : Math.max(-SURGE_MAX, Math.min(SURGE_MAX, push * SURGE)), 3.2, dt);
    // A little behind a lane change, so the move shows and the picture does not swing with every correction.
    this.laneZ = damp(this.laneZ, this.lane, this.chase ? 3.4 : 5.5, dt);
    this.bendZ = damp(this.bendZ, this.bend, 1.8, dt);
    const quick = this.pace * this.pace;
    const fov = this.fov + (portrait ? FOV_SPEED_NARROW : FOV_SPEED) * quick;
    if (Math.abs(fov - this.camera.fov) > 0.02) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(this.camX + ox - this.surge, Math.max(this.camY + oy - SPEED_DROP * Math.min(1, quick), floorY + 2.4), this.camZ + this.height * JUMP_BACK + this.laneZ);
    this.camera.lookAt(this.lookX - this.surge, this.lookY, this.aimZ());
  }
}
