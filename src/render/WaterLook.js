import * as THREE from 'three';
import { withHeightFog, waterSky } from './atmosphere.js';

/**
 * How water is drawn (owner, 29 December: "Water does not look good overall").
 * It was one smooth blue haze over a world of pixels, level with its banks,
 * the same over one block of depth as over nineteen, and a waterfall mirrored
 * the sky like a sheet of glass.
 *
 * It is painted here in the same sixteenths of a block as the ground: a few
 * tones of blue that wander, thin bright lines, white where it meets a shore,
 * pale and clear over a shallow bed and dark over a deep one, and streaks that
 * run down a fall. No texture: every pixel is worked out from its place.
 *
 * The mesher says what it needs to in the vertex colour, which water has no
 * other use for (see waterColor): the depth, which sides are shore, and
 * whether it lies, runs or falls.
 */

/** How far the surface stands under the top of its block. */
export const WATER_DIP = 0.125;
/** Deeper than this looks the same. */
export const DEPTHS_SHOWN = 8;
export const LIES = 0, RUNS = 0.5, FALLS = 1;

/** Shore bits: which side of the cell is not water. */
export const SHORE_E = 1, SHORE_W = 2, SHORE_S = 4, SHORE_N = 8;

/** The vertex colour for a face: [depth 1..8 or 1 for the foot of a fall, shore bits, LIES / RUNS / FALLS]. */
export const waterColor = (depth, shore, how) => [depth / DEPTHS_SHOWN, shore / 15, how];

const vec = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const SHALLOW = vec(0x5cc8cf), MIDDLE = vec(0x2f8fcb), DEEP = vec(0x1f5fa8), LINE = vec(0xa9ecee), FOAM = vec(0xf4fbf7);

let material = null;
/** The one material all water shares. `wind` is the mesher's clock uniform, in seconds. */
export function waterMaterial(wind) {
  if (material) return material;
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  // Seen from under it as well, in one pass: it is one sheet.
  mat.forceSinglePass = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.waterSky = waterSky;
    shader.uniforms.wind = wind;
    shader.vertexShader = `varying vec3 vWaterNormal;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWaterNormal = normal;');
    shader.fragmentShader = `
      uniform vec3 waterSky;
      uniform float wind;
      varying vec3 vWaterNormal;
      float wHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float wNoise( vec3 x ) {
        vec3 i = floor( x ), f = fract( x );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( wHash( i ), wHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( wHash( i + vec3( 0, 1, 0 ) ), wHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                    mix( mix( wHash( i + vec3( 0, 0, 1 ) ), wHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( wHash( i + vec3( 0, 1, 1 ) ), wHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
      }
      float tones( float v, float n ) { return floor( clamp( v, 0.0, 0.999 ) * n ) / ( n - 1.0 ); }
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', `
      // Only the surface has an underside: the far sides of a fall would show through its near one.
      if ( ! gl_FrontFacing && vWaterNormal.y < 0.5 ) discard;
      float waterLit = 0.0, waterFoam = 0.0, waterHigh = 0.5;
      float waterFar = smoothstep( 16.0, 72.0, length( vViewPosition ) );
      {
        // It moves eight times a second, as a drawn picture does.
        float tick = floor( wind * 8.0 ) / 8.0;
        float deep = vColor.r * ${DEPTHS_SHOWN}.0;
        vec3 tint;
        if ( vColor.b > 0.75 ) {
          // Falling, or the side of a block of it: streaks running down.
          float run = floor( wind * 56.0 ) / 16.0;
          vec2 q = ( floor( vec2( abs( vWaterNormal.x ) > 0.5 ? vMistWorld.z : vMistWorld.x, vMistWorld.y ) * 16.0 ) + 0.5 ) / 16.0;
          float a = wNoise( vec3( q.x * 3.1, ( q.y + run ) * 0.45, 2.0 ) ), b = wNoise( vec3( q.x * 8.0, ( q.y + run ) * 0.8, 9.0 ) );
          waterHigh = a * 0.55 + b * 0.45;
          tint = mix( ${MIDDLE}, ${SHALLOW}, tones( waterHigh * 1.5 - 0.25, 5.0 ) );
          waterFoam = step( 0.62, waterHigh ) * 0.75;
          // White water where it lands.
          if ( vColor.r > 0.5 ) waterFoam = max( waterFoam, step( fract( vMistWorld.y + ${WATER_DIP} ), 0.18 + 0.5 * wNoise( vec3( q.x * 4.0, tick * 3.0, 5.0 ) ) ) );
          diffuseColor.a = 0.86;
        } else {
          vec2 p = ( floor( vMistWorld.xz * 16.0 ) + 0.5 ) / 16.0, at = p;
          if ( vColor.b > 0.25 ) at -= floor( normalize( vWaterNormal.xz + 1e-4 ) * tick * 16.0 * 1.6 ) / 16.0;
          float a = wNoise( vec3( at.x * 0.75, tick * 0.2, at.y * 0.75 ) ), b = wNoise( vec3( at.x * 3.2 + tick * 0.22, tick * 0.4 + 7.0, at.y * 3.2 - tick * 0.13 ) );
          waterHigh = a * 0.55 + b * 0.45;
          // The bed falls away a block at a time: the noise breaks up the squares.
          float down = 1.0 - exp( -0.42 * max( 0.0, deep - 0.75 + ( wNoise( vec3( p.x * 0.9, 3.0, p.y * 0.9 ) ) - 0.5 ) * 1.8 ) );
          tint = mix( mix( ${SHALLOW}, ${MIDDLE}, clamp( down * 2.0, 0.0, 1.0 ) ), ${DEEP}, clamp( down * 2.0 - 1.0, 0.0, 1.0 ) );
          tint *= 1.0 + 0.5 * ( tones( ( waterHigh - 0.5 ) * 1.7 + 0.5, 6.0 ) - 0.5 ) * ( 1.0 - 0.7 * waterFar );
          // Thin bright lines, wandering, as light makes on a pool. Too fine to see from afar, so not worked out there.
          if ( waterFar < 0.95 ) {
            float line = abs( wNoise( vec3( at.x * 1.15 + b * 0.5, tick * 0.24 + 20.0, at.y * 1.15 + a * 0.5 ) ) - 0.5 );
            // Only here and there along them: whole, they read as the lines of a map.
            if ( line < 0.03 ) waterLit = step( 0.56, wNoise( vec3( at.x * 1.7 + 40.0, tick * 0.35, at.y * 1.7 ) ) ) * ( 1.0 - waterFar ) * mix( 0.62, 0.3, down );
          }
          diffuseColor.a = mix( 0.58, 0.94, down );
          if ( vColor.b > 0.25 ) {
            // Running: white streaks along the way it goes, more where it is steep.
            vec2 way = normalize( vWaterNormal.xz + 1e-4 );
            float over = dot( p, vec2( -way.y, way.x ) ), on = dot( p, way ) - floor( wind * 40.0 ) / 16.0;
            float streak = wNoise( vec3( over * 4.0, on * 0.9, 11.0 ) ) * 0.6 + wNoise( vec3( over * 9.0, on * 1.6, 17.0 ) ) * 0.4;
            waterFoam = step( 0.74 - 0.34 * length( vWaterNormal.xz ), streak ) * 0.85;
          }
          // White along the shore, and a second thin line a little way out.
          float bits = floor( vColor.g * 15.0 + 0.5 );
          if ( bits > 0.5 ) {
            vec2 f = ( floor( fract( vMistWorld.xz ) * 16.0 ) + 0.5 ) / 16.0;
            float e = 2.0;
            if ( mod( bits, 2.0 ) >= 1.0 ) e = min( e, 1.0 - f.x );
            if ( mod( bits, 4.0 ) >= 2.0 ) e = min( e, f.x );
            if ( mod( bits, 8.0 ) >= 4.0 ) e = min( e, 1.0 - f.y );
            if ( bits >= 8.0 ) e = min( e, f.y );
            float lap = 0.06 * sin( tick * 1.3 + ( p.x + p.y ) * 0.7 ), rag = wNoise( vec3( p.x * 3.0, tick * 0.5, p.y * 3.0 ) );
            waterFoam = max( waterFoam, max( step( e, 0.035 + 0.6 * lap + 0.15 * rag ), 0.55 * step( abs( e - 0.42 - lap * 1.5 - 0.2 * ( rag - 0.5 ) ), 0.035 ) ) );
          }
        }
        tint = mix( tint, ${LINE}, waterLit );
        diffuseColor.rgb = mix( tint, ${FOAM}, waterFoam );
        diffuseColor.a = mix( diffuseColor.a, 0.95, max( waterFoam, waterLit ) );
      }`)
      .replace('#include <opaque_fragment>', `
      {
        vec3 eyeDir = normalize( cameraPosition - vMistWorld );
        if ( ! gl_FrontFacing ) {
          // From under it: the sky through a moving skin.
          outgoingLight = mix( diffuseColor.rgb, waterSky, 0.35 + 0.4 * waterHigh ) * ( 0.25 + dot( waterSky, vec3( 0.333 ) ) );
          diffuseColor.a = 0.8;
        } else if ( vColor.b > 0.75 ) {
          // White water is white in its own shade too: a fall is broken all through, and lets the light in.
          outgoingLight = mix( outgoingLight, diffuseColor.rgb * ( 0.2 + 1.1 * dot( waterSky, vec3( 0.333 ) ) ), 0.55 );
        } else {
          vec3 wave = normalize( vec3( ( waterHigh - 0.5 ) * 0.5, 1.0, ( waterHigh - 0.5 ) * 0.4 ) );
          // Looked along, it takes the sky's colour, in steps like everything else on it.
          float along = pow( 1.0 - clamp( dot( eyeDir, wave ), 0.0, 1.0 ), 3.0 ) * ( 1.0 - waterFoam );
          outgoingLight = mix( outgoingLight, waterSky, 0.62 * along );
          diffuseColor.a = mix( diffuseColor.a, 0.97, along );
          #if NUM_DIR_LIGHTS > 0
            vec3 sunWorld = normalize( ( vec4( directionalLights[ 0 ].direction, 0.0 ) * viewMatrix ).xyz );
            outgoingLight += directionalLights[ 0 ].color * 0.5 * step( 0.5, pow( max( dot( wave, normalize( sunWorld + eyeDir ) ), 0.0 ), 260.0 ) );
          #endif
        }
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'water-v2';
  return material = withHeightFog(mat);
}
