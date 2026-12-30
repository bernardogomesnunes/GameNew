import * as THREE from 'three';
import { SKY } from '../config/palette.js';
import { SkyDome, heightFog, mistAt, waterSky } from './atmosphere.js';

/**
 * Day and night. Requested directly: "night and day is pretty standard, and
 * should be done."
 *
 * One number, `time`, runs 0..1 round the clock: 0 midnight, 0.25 sunrise,
 * 0.5 noon, 0.75 sunset. Everything else is read off how high the sun is:
 * the sky and the fog behind it, how much light the ambient, sun and
 * hemisphere lights give, the colour of the clouds, a square sun and moon
 * crossing the sky, and the stars coming out. Every block in the game is lit
 * by those three lights (they're all Lambert), so dimming them is what makes
 * night dark — and what makes a lantern worth hanging.
 *
 * Night passes twice as fast as day, so it's long enough to notice and short
 * enough not to be a chore: ten minutes of daylight, five of dark.
 */

/** Real seconds for the sun to cross from sunrise to sunset. */
export const DAYLIGHT_SECONDS = 600;
/** How much faster the clock runs while the sun is down. */
const NIGHT_SPEED = 2;
/** Real seconds in a whole game day, sunrise to sunrise: fifteen minutes. */
export const GAME_DAY_SECONDS = DAYLIGHT_SECONDS * (1 + 1 / NIGHT_SPEED);
/** Days in a season, and in a year of four seasons. Only food keeping reads them so far. */
export const SEASON_DAYS = 25;
export const GAME_YEAR_DAYS = 4 * SEASON_DAYS;
/** A game-day duration paired with its approximate real play time. */
export function gameDaysText(days) {
  const amount = Math.round(days * 10) / 10;
  const minutes = Math.max(1, Math.round(days * GAME_DAY_SECONDS / 60));
  return `${amount} game day${amount === 1 ? '' : 's'} (about ${minutes} minute${minutes === 1 ? '' : 's'} of play)`;
}
/** How fast the stars turn, as a fraction of the sun and moon's speed. */
export const STAR_DRIFT = 0.12;
/** How much light a Helm of Night Sight keeps, however dark it gets. */
export const NIGHT_SIGHT_AMBIENT = 0.5;
const NIGHT_SIGHT_HEMI = 0.28;
/** Where a brand new world's clock starts: mid-morning. */
export const MORNING = 0.32;

/*
 * The sky's colours: the horizon (which the fog matches) and the top of the
 * sky above it (see atmosphere.js's SkyDome) — a deeper blue overhead by day,
 * a warm band and a violet-blue overhead at sunset, near black at night.
 */
// The storybook palette's sky (config/palette.js): powder blue by day, pink
// at dusk, indigo at night.
const SKY_DAY = new THREE.Color(SKY.horizonDay);
const SKY_NIGHT = new THREE.Color(SKY.horizonNight);
const SKY_DUSK = new THREE.Color(SKY.horizonDusk);
const ZENITH_DAY = new THREE.Color(SKY.zenithDay);
const ZENITH_NIGHT = new THREE.Color(SKY.zenithNight);
const ZENITH_DUSK = new THREE.Color(SKY.zenithDusk);
const MID_DAY = new THREE.Color(SKY.midDay);
const MID_DUSK = new THREE.Color(SKY.midDusk);
const MID_NIGHT = new THREE.Color(SKY.midNight);
const WASH_DAY = new THREE.Color(SKY.washDay);
const WASH_DUSK = new THREE.Color(SKY.washDusk);
const WASH_NIGHT = new THREE.Color(SKY.washNight);
/** The glow round the sun: faint by day, a wide orange wash as it sets. */
const GLOW_DAY = new THREE.Color(SKY.glowDay);
const GLOW_DUSK = new THREE.Color(SKY.glowDusk);
/*
 * Light with contrast (plan section 2): a warmer sun, and shade filled by a
 * cooler sky, so a lit face and a shaded one differ in colour as well as in
 * brightness. Low down the sun turns gold.
 */
const SUN_DAY = new THREE.Color(SKY.sunDay);
const SUN_LOW = new THREE.Color(SKY.sunLow);
const AMBIENT_DAY = new THREE.Color(SKY.ambientDay);
const AMBIENT_DUSK = new THREE.Color(SKY.ambientDusk);
const AMBIENT_NIGHT = new THREE.Color(SKY.ambientNight);
const CLOUD_DAY = new THREE.Color(SKY.cloudDay);
const CLOUD_NIGHT = new THREE.Color(SKY.cloudNight);
const CLOUD_DUSK = new THREE.Color(SKY.cloudDusk);
const GROUND_DAY = new THREE.Color(SKY.groundDay);
const GROUND_NIGHT = new THREE.Color(SKY.groundNight);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How high the sun is at a time of day: 1 at noon, 0 on the horizon, -1 at midnight. */
export function sunHeight(time) {
  return Math.sin((time - 0.25) * Math.PI * 2);
}

/**
 * What the sky and the lights should be at a time of day, as plain numbers
 * — kept apart from the Three.js objects so it can be tested on its own.
 */
export function daylightAt(time) {
  const e = sunHeight(time);
  const day = smooth(-0.18, 0.22, e);   // 0 full night .. 1 full day
  const dusk = Math.max(0, 1 - Math.abs(e) / 0.28) * smooth(-0.3, 0, e + 0.1);
  return {
    sunHeight: e,
    day,
    dusk,
    // Less fill and more sun than before tone mapping came in (see
    // atmosphere.js): the contrast between a lit face and a shaded one is
    // most of what makes a wall read as solid.
    ambient: 0.15 + 0.77 * day,
    // Up quickly at sunrise and late to go at sunset, so the low gold light
    // gets a real share of the day.
    sun: 1.75 * smooth(-0.05, 0.12, e),
    moon: 0.3 * (1 - day),
    hemi: 0.08 + 0.67 * day,
    // Out as soon as the sky starts going dark, not once it's black.
    // Reported directly: "Stars should start appearing in the sky as soon
    // as the sky goes dark."
    stars: 1 - smooth(0.25, 0.8, day),
  };
}

/**
 * The deep: a haze a little lighter than the rock in it, so a far pillar or a
 * wall stands out of it as a black shape, and the least light that still shows
 * you a floor.
 */
const DEEP_DARK = new THREE.Color(0x15232d), DEEP_LIGHT = new THREE.Color(0x8fa6c8), DEEP_AMBIENT = 0.19, DEEP_ABOVE = new THREE.Color(0x7fa8b8), DEEP_BELOW = new THREE.Color(0x1a1622), DEEP_HEMI = 0.34, DEEP_WATER = new THREE.Color(0x04080f);
/** Under water: how far you see, and the colour it closes to by day. */
const UNDER_SIGHT = 30, UNDER_DAY = new THREE.Color(0x2f86a8), UNDER_LIGHT = new THREE.Color(0xa8e6ea), UNDER_FOG = new THREE.Color();
const STORM = new THREE.Color(), STORM_DAY = new THREE.Color(0x7f8b96), STORM_NIGHT = new THREE.Color(0x0c1016);

export class DayCycle {
  constructor(scene, { ambient, sun, hemi, clouds = null }) {
    this.scene = scene;
    this.ambient = ambient;
    this.sunLight = sun;
    this.hemi = hemi;
    this.clouds = clouds;
    this.time = MORNING;

    this.moonLight = new THREE.DirectionalLight(SKY.moon, 0);
    scene.add(this.moonLight);

    // A square sun and moon — this is a world of blocks.
    const disc = (color, size) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ color, fog: false, transparent: true, depthWrite: false }),
      );
      m.renderOrder = -2;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    this.sunDisc = disc(0xfff1c2, 40);
    this.moonDisc = disc(0xe8ecf5, 26);

    const STARS = 700;
    const pos = new Float32Array(STARS * 3);
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < STARS; i++) {
      // Only the upper sky, and none right down on the horizon where the
      // fog and the hills are.
      const y = 0.08 + rand() * 0.92, a = rand() * Math.PI * 2, r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(geo, new THREE.PointsMaterial({
      // Small: a pinprick, not a dot.
      color: 0xffffff, size: 1.25, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false,
    }));
    this.stars.renderOrder = -3;
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    this.dome = new SkyDome(scene);
    /** The mist that lies low (atmosphere.js) — the graphics setting turns it off. */
    this.atmosphere = true;

    this.sky = new THREE.Color();
    this.storm = 0;
    /** How far down in the dark you are, 0..1, and how far you see there (game/GameDeep.js, UNDER-1). */
    this.deep = 0;
    this.deepSight = 100;
    /** 1 with your eye under water (game/GameDeep.js). */
    this.under = 0;
    /** Under water with a Deepwater Orb (FISH-3): twice as far to see, and never dark. */
    this.clearWater = false;
    /** Toward the sun, unit length (render/SunShadows.js). */
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.zenith = new THREE.Color();
    this.cloudColor = new THREE.Color();
    this.apply();
  }

  /** The deep takes the day away: the sun and sky go, and a fog of dark closes in (UNDER-1). */
  goDown() {
    const d = this.deep, u = this.under, fog = this.scene.fog;
    const all = d > 0.98 || u > 0;
    this.dome.mesh.visible = !all;
    if (this.clouds?.mesh) this.clouds.mesh.visible = !all;
    if (fog) {
      if (this.fogFar == null || !this.sunk) { this.fogNear = fog.near; this.fogFar = fog.far; }
      if (d > 0 || u > 0 || this.sunk) {
        // By thirds, so the dark closes in evenly from 500 blocks to 90.
        fog.near = this.fogNear * (1 - d) ** 3 + 5 * (1 - (1 - d) ** 3);
        fog.far = this.fogFar * (1 - d) ** 3 + this.deepSight * (this.nightSight ? 1.1 : 1) * (1 - (1 - d) ** 3);
        fog.color.lerp(DEEP_DARK, d);
      }
    }
    this.sunk = d > 0 || u > 0;
    if (u > 0) this.goUnder(fog);
    if (!d) return;
    if (this.scene.background?.isColor) this.scene.background.lerp(DEEP_DARK, d);
    const lit = this.nightSight ? NIGHT_SIGHT_AMBIENT : DEEP_AMBIENT;
    this.ambient.intensity += (lit - this.ambient.intensity) * d;
    this.ambient.color.lerp(DEEP_LIGHT, d);
    this.sunLight.intensity *= 1 - d;
    this.moonLight.intensity *= 1 - d;
    this.hemi.intensity += ((this.nightSight ? 2 : 1) * DEEP_HEMI - this.hemi.intensity) * d;
    this.hemi.color.lerp(DEEP_ABOVE, d);
    this.hemi.groundColor.lerp(DEEP_BELOW, d);
    heightFog.mistDensity.value *= 1 - d;
    // A black lake: water has no sky to mirror down there.
    waterSky.value.lerp(DEEP_WATER, d);
    if (all) this.stars.visible = this.sunDisc.visible = this.moonDisc.visible = false;
  }

  /** Your eye under water: blue all round, and close. By night and in a cave it is dark down there. */
  goUnder(fog) {
    const light = Math.max(this.clearWater ? 0.5 : 0, Math.max(0.12, this.light.day) * (1 - 0.85 * this.deep));
    UNDER_FOG.copy(UNDER_DAY).multiplyScalar(light);
    if (fog) { fog.near = 0.5; fog.far = Math.min(fog.far, UNDER_SIGHT * (this.clearWater ? 1.8 : 1)); fog.color.copy(UNDER_FOG); }
    if (this.scene.background?.isColor) this.scene.background.copy(UNDER_FOG);
    this.hemi.color.lerp(UNDER_LIGHT, 0.6);
    this.sunLight.color.lerp(UNDER_LIGHT, 0.6);
    heightFog.mistDensity.value = 0;
    this.stars.visible = this.sunDisc.visible = this.moonDisc.visible = false;
  }

  /** Runs the clock on by `dt` seconds. */
  advance(dt) {
    const night = sunHeight(this.time) < 0;
    this.time = (this.time + (dt * (night ? NIGHT_SPEED : 1)) / (DAYLIGHT_SECONDS * 2)) % 1;
  }

  /** Brings the sky and the lights in line with the clock, round the camera. */
  apply(camera = null, reach = 400) {
    const l = daylightAt(this.time);
    this.light = l;

    this.sky.copy(SKY_NIGHT).lerp(SKY_DAY, l.day).lerp(SKY_DUSK, l.dusk * 0.6);
    this.zenith.copy(ZENITH_NIGHT).lerp(ZENITH_DAY, l.day).lerp(ZENITH_DUSK, l.dusk * 0.5);
    // LAUNCH-39: a storm greys the sky and dims the sun; `storm` is 0..1.
    if (this.storm > 0) {
      const grey = STORM.copy(STORM_NIGHT).lerp(STORM_DAY, l.day);
      this.sky.lerp(grey, 0.75 * this.storm);
      this.zenith.lerp(grey, 0.85 * this.storm);
    }
    if (this.scene.background?.isColor) this.scene.background.copy(this.sky);
    this.scene.fog?.color.copy(this.sky);

    // A Helm of Night Sight (playtest, P6): the dark never gets dark.
    this.ambient.intensity = this.nightSight ? Math.max(l.ambient, NIGHT_SIGHT_AMBIENT) : l.ambient * (1 - 0.5 * this.storm);
    this.ambient.color.copy(AMBIENT_NIGHT).lerp(AMBIENT_DAY, l.day).lerp(AMBIENT_DUSK, l.dusk * 0.7);
    this.sunLight.intensity = l.sun * (1 - 0.75 * this.storm);
    this.sunLight.color.copy(SUN_DAY).lerp(SUN_LOW, l.dusk);
    this.moonLight.intensity = l.moon;
    this.hemi.intensity = this.nightSight ? Math.max(l.hemi, NIGHT_SIGHT_HEMI) : l.hemi * (1 - 0.5 * this.storm);
    // The shade is lit by the sky overhead, not the pale horizon: cool.
    this.hemi.color.copy(this.sky).lerp(this.zenith, 0.3);
    this.hemi.groundColor.copy(GROUND_NIGHT).lerp(GROUND_DAY, l.day);
    this.cloudColor.copy(CLOUD_NIGHT).lerp(CLOUD_DAY, l.day).lerp(CLOUD_DUSK, l.dusk * 0.7);
    this.clouds?.setColor?.(this.cloudColor);

    // The sun rises in the east (+x), crosses the south, sets in the west.
    const a = (this.time - 0.25) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.35).normalize();

    this.sunDir.copy(dir);

    const dome = this.dome.uniforms;
    dome.horizon.value.copy(this.sky);
    dome.zenith.value.copy(this.zenith);
    dome.mid.value.copy(MID_NIGHT).lerp(MID_DAY, l.day).lerp(MID_DUSK, l.dusk * 0.75);
    dome.wash.value.copy(WASH_NIGHT).lerp(WASH_DAY, l.day).lerp(WASH_DUSK, l.dusk * 0.8);
    // What water mirrors: the sky a little above the horizon. Divided back out of the exposure's reach by eye.
    waterSky.value.copy(this.sky).lerp(dome.mid.value, 0.55).multiplyScalar(0.8);
    dome.night.value = 1 - l.day;
    // Sun rays: faint by day, strong as it rises and sets.
    dome.rays.value = 0.25 + 0.9 * l.dusk;
    dome.time.value = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    dome.glow.value.copy(GLOW_DAY).lerp(GLOW_DUSK, l.dusk).multiplyScalar(Math.max(0, Math.min(1, (l.sunHeight + 0.25) * 4)));
    dome.glowWidth.value = 10 - 6 * l.dusk;
    dome.sunDir.value.copy(dir);

    // Mist that lies low: thick at dawn, thin by day (atmosphere.js).
    const mist = mistAt(this.time, l.day, l.dusk);
    this.mist = mist;
    heightFog.mistDensity.value = this.atmosphere ? mist.density : 0;
    // Three adds fog after converting to the screen's colours; so does this.
    mist.color.getRGB(heightFog.mistColor.value, THREE.SRGBColorSpace);
    this.sunLight.position.copy(dir).multiplyScalar(100);
    this.moonLight.position.copy(dir).multiplyScalar(-100);

    const eye = camera?.position ?? new THREE.Vector3();
    const r = reach * 0.85;
    this.sunDisc.position.copy(eye).addScaledVector(dir, r);
    this.moonDisc.position.copy(eye).addScaledVector(dir, -r);
    this.sunDisc.lookAt(eye);
    this.moonDisc.lookAt(eye);
    this.sunDisc.visible = dir.y > -0.1;
    this.moonDisc.visible = dir.y < 0.1;
    this.moonDisc.material.opacity = 0.35 + 0.65 * (1 - l.day);

    // The sphere's flat faces sit a little inside its radius.
    this.dome.follow(eye, camera ? camera.far * 0.93 : reach);
    this.stars.position.copy(eye);
    this.stars.scale.setScalar(r * 0.98);
    this.stars.material.opacity = 0.9 * l.stars;
    this.stars.visible = l.stars > 0.01;
    // The stars wheel slowly, far behind the moon — reported directly: they
    // "move with the moon, it does not make sense, they should move in some
    // kind of parallax, slower than the moon."
    this.stars.rotation.z = a * STAR_DRIFT;
    this.goDown();
  }
}
