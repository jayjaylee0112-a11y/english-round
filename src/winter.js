// Cold winter: falling snow, snow lying on everything that faces up, and night vision where only NK soldiers glow.
import * as THREE from 'three';

// --- shader hooks (must run before the first material compiles) ---
// Night vision is signalled through the fog colour (green > 2), so every fogged material switches at once without recompiling.
export function patchShaders() {
  const C = THREE.ShaderChunk; if (C._winter) return; C._winter = true;
  C.fog_fragment = `
#ifdef USE_FOG
  if ( fogColor.r > 2.0 ) { /* a place without light: only the torch in the middle of the view. r - 3 = how dark, g and b = half the picture in pixels */
    float tk = clamp( fogColor.r - 3.0, 0.0, 1.0 ), td = length( ( gl_FragCoord.xy - fogColor.gb ) / fogColor.b );
    float tc = smoothstep( 0.98, 0.30, td ) * 0.78 + smoothstep( 0.42, 0.05, td ) * 0.42, ta = 1.0 / ( 1.0 + vFogDepth * vFogDepth * 0.0016 );
    vec3 tb = gl_FragColor.rgb * ( vec3( 0.085, 0.09, 0.115 ) * smoothstep( 40.0, 4.0, vFogDepth ) + vec3( 1.12, 1.06, 0.92 ) * tc * ta );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, tb, tk );
  } else if ( fogColor.g > 2.0 ) {
    float nvL = clamp( dot( gl_FragColor.rgb, vec3( 0.30, 0.59, 0.11 ) ), 0.0, 1.0 );
    #ifdef NVG_HOT
      gl_FragColor.rgb = vec3( 0.80 + 0.20 * nvL );
    #else
      nvL = 0.035 + 0.17 * pow( nvL, 0.8 );
      gl_FragColor.rgb = vec3( mix( nvL, 0.055, 0.85 * smoothstep( fogNear, fogFar, vFogDepth ) ) );
    #endif
  } else {
${C.fog_fragment.replace('#ifdef USE_FOG', '').replace(/#endif\s*$/, '')}
  }
#endif
`;
  { const N = 256, d = new Uint8Array(N * N * 4), L = (n, s) => { const g = new Float32Array(n * n); let q = s; for (let i = 0; i < g.length; i++) { q = (q * 1664525 + 1013904223) >>> 0; g[i] = q / 4294967296; } return (x, y) => { const fx = x * n / N, fy = y * n / N, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), G = (p, r) => g[(r % n) * n + p % n]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; };
    const o = [[6, 0.42], [14, 0.27], [32, 0.18], [72, 0.13]].map(([n, k], i) => [L(n, 11 + i * 7), k]), f = L(128, 5), e = L(256, 9); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let r = 0; for (const [q, k] of o) r += q(x, y) * k; r = Math.max(0, Math.min(1, (r - 0.5) * 1.9 + 0.5)); const k = (y * N + x) * 4; d[k] = r * 255; d[k + 1] = (f(x, y) * 0.45 + e(x, y) * 0.55) * 255; d[k + 3] = 255; }
    const T = new THREE.DataTexture(d, N, N); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.needsUpdate = true; THREE.ShaderLib.toon.uniforms.snowT = { value: T }; C.lights_toon_pars_fragment = '#ifdef SNOW\nuniform sampler2D snowT;\n#endif\n' + C.lights_toon_pars_fragment; }
  C.lights_toon_fragment = `
#ifdef SNOW
  { vec3 sw = cameraPosition - vViewPosition * mat3( viewMatrix );
    float sup = dot( normal, viewMatrix[1].xyz ); float top = step( 0.5, sup );
    vec3 s2 = texture2D( snowT, mix( vec2( sw.x + sw.z, sw.y ) * 0.13, sw.xz * 0.21, top ) ).rgb; float s1 = texture2D( snowT, sw.xz * 0.027 ).r;
    float sl = dot( diffuseColor.rgb, vec3( 0.333 ) ), sn = ( s1 * 0.62 + s2.r * 0.38 ) * 2.0 - 1.0;
    float bare = max( step( sl, 0.021 ), step( 0.42, diffuseColor.r - diffuseColor.b ) );   /* tyre tracks and yellow paint show through */
    diffuseColor.rgb += step( sl, 0.021 ) * top * vec3( 0.021, 0.022, 0.025 );
    diffuseColor.rgb *= mix( 0.90 + 0.20 * s2.r, 0.74 + 0.52 * s2.g, top );
    float sk = smoothstep( 0.52, 0.80, sup ) * smoothstep( -0.42, 0.10, sn + ( sl - 0.13 ) * ( sl < 0.13 ? 7.0 : 3.6 ) - 1.45 * smoothstep( 0.18, 0.26, diffuseColor.r - diffuseColor.b ) ) * ( 1.0 - 0.93 * bare ) * float( SNOW );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.80, 0.88 ) * ( 0.88 + 0.17 * s2.r + 0.05 * s2.g ), sk ); }
#endif
` + C.lights_toon_fragment;
}
export function snowOn(mat, k = '0.86') { for (const m of [].concat(mat)) if (m && m.isMeshToonMaterial && !(m.defines && m.defines.SNOW)) { m.defines = { ...(m.defines || {}), SNOW: k }; m.needsUpdate = true; } }
// everything standing outdoors in a finished world; the underground station stays dry
export function snowScene(scene) { scene.traverse(o => { if (o.isMesh && o.name !== 'station' && !o.isSkinnedMesh) snowOn(o.material); }); }

// --- falling snow: one draw call, all motion in the vertex shader, wrapped around the camera ---
export class Snowfall {
  constructor(scene, n) {
    const B = this.B = new THREE.Vector3(44, 24, 44); const p = new Float32Array((n *= 2) * 3), s = new Float32Array(n * 2); this.n = n / 2;
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * B.x; p[i * 3 + 1] = Math.random() * B.y; p[i * 3 + 2] = Math.random() * B.z; s[i * 2] = 0.6 + Math.random() * 0.8; s[i * 2 + 1] = Math.random() * 6.283; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2)); g.setDrawRange(0, this.n); this.geo = g;
    this.u = { t: { value: 0 }, box: { value: B }, dim: { value: 1 }, px: { value: 600 } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: `attribute vec2 s; uniform float t; uniform vec3 box; uniform float px; varying float a;
        void main(){ vec3 q = position; q.y -= t * ( 1.5 + s.x ); q.x += t * 1.1 + sin( t * 0.9 + s.y ) * 0.7; q.z += sin( t * 0.7 + s.y * 2.0 ) * 0.7 + t * 0.3;
          q = mod( q - cameraPosition + box * 0.5, box ) - box * 0.5 + cameraPosition; vec4 mv = viewMatrix * vec4( q, 1.0 ); gl_Position = projectionMatrix * mv; float d = -mv.z;
          gl_PointSize = clamp( px * 0.085 * s.x / max( d, 0.3 ), 1.4, 13.0 ); a = smoothstep( 0.4, 1.6, d ) * ( 1.0 - smoothstep( 13.0, 21.0, d ) ); }`,
      fragmentShader: `uniform float dim; varying float a; void main(){ vec2 c = gl_PointCoord - 0.5; float r = 1.0 - smoothstep( 0.18, 0.5, length( c ) ); gl_FragColor = vec4( vec3( 0.92, 0.95, 1.0 ) * dim, r * a * 0.95 * mix( 0.35, 1.0, step( 0.5, dim ) ) ); }` });
    m.userData.outlineParameters = { visible: false }; this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
  }
  update(dt, show, nvg, px, storm = 0) { this.pts.visible = show; if (!show) return; this.geo.setDrawRange(0, Math.round(this.n * (1 + storm))); px *= 1 + storm * 0.7; this.u.t.value = (this.u.t.value + dt * (1 + storm * 3.2)) % 4000; this.u.dim.value = nvg ? 0.22 : 1; this.u.px.value = px; }
}
