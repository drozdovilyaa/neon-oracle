/* NEON ORACLE — WebGL post-processing over the 2D scene canvas:
 * bloom, chromatic aberration, CRT curvature, film grain, vignette and a glitch "tear".
 * Falls back silently (returns false) when WebGL is unavailable.
 */
(() => {
  'use strict';

  const VS = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

  const FS = `
precision mediump float;
uniform sampler2D tex;
uniform vec2 res;
uniform float time;
uniform float glitch;
varying vec2 uv;

float rnd(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }

vec2 curve(vec2 u) {
  u = u * 2.0 - 1.0;
  vec2 o = abs(u.yx) / vec2(9.0, 7.0);
  u = u + u * o * o;
  return u * 0.5 + 0.5;
}

void main() {
  vec2 u = curve(uv);
  if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }

  // glitch: horizontal tearing on random bands
  float band = floor(u.y * 36.0);
  float tear = glitch * step(0.55, rnd(vec2(band, floor(time * 24.0))));
  u.x += (rnd(vec2(band, time)) - 0.5) * 0.12 * tear;

  vec2 d = u - 0.5;
  float ca = 0.0012 + 0.014 * glitch;
  vec3 col;
  col.r = texture2D(tex, u + d * ca).r;
  col.g = texture2D(tex, u).g;
  col.b = texture2D(tex, u - d * ca).b;

  // cheap single-pass bloom: two rings of taps
  vec2 px = 1.0 / res;
  vec3 b = vec3(0.0);
  for (int i = 0; i < 10; i++) {
    float a = float(i) * 0.6283 + 0.3;
    vec2 o = vec2(cos(a), sin(a));
    b += texture2D(tex, u + o * px * 5.0).rgb;
    b += texture2D(tex, u + o * px * 13.0).rgb * 0.6;
  }
  b /= 16.0;
  col += max(b - 0.12, 0.0) * 1.25;

  // glitch colour flash
  col += glitch * 0.25 * vec3(rnd(vec2(time, 1.0)), 0.0, rnd(vec2(time, 2.0)));

  // grain + vignette
  col += (rnd(uv * res + fract(time) * 100.0) - 0.5) * 0.07;
  float v = smoothstep(1.05, 0.3, length(d) * 1.25);
  col *= mix(0.5, 1.0, v);

  gl_FragColor = vec4(col, 1.0);
}`;

  let gl = null, prog = null, tex = null, src = null, dst = null, loc = {};
  let glitch = 0;

  function compile(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function init(source, target) {
    try {
      src = source; dst = target;
      gl = target.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
      if (!gl) return false;
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const p = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      ['tex', 'res', 'time', 'glitch'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });
      gl.uniform1i(loc.tex, 0);
      return true;
    } catch (e) {
      console.warn('Post-processing disabled:', e);
      gl = null;
      return false;
    }
  }

  function render(t, dt) {
    if (!gl) return;
    if (dst.width !== src.width || dst.height !== src.height) { dst.width = src.width; dst.height = src.height; }
    gl.viewport(0, 0, dst.width, dst.height);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.uniform2f(loc.res, dst.width, dst.height);
    gl.uniform1f(loc.time, (t / 1000) % 1000);
    gl.uniform1f(loc.glitch, glitch);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    glitch = Math.max(0, glitch - dt * 0.0016);
  }

  window.NeonPost = {
    init,
    render,
    pulseGlitch(v = 1) { glitch = Math.max(glitch, v); },
    get active() { return !!gl; },
    disable() { gl = null; },
  };
})();
