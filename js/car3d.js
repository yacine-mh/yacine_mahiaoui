// Moving 3D car on the Home picture. Turn it off with "animated: false" in content.js.
(() => {
  if (!CONTENT.home.animated || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Change these in content.js (home, car) or in the admin page
  const set = { speed: 7, turn: 0.16, mouse: 0.35, ...CONTENT.home.car };
  const SPEED = set.speed;          // how fast the car drives (ground, wheels and air all follow it)
  const TURN = set.turn;        // how far the camera swings by itself (0 = still)
  const MOUSE = set.mouse;       // how far the camera follows the mouse (0 = off)

  const frame = document.querySelector(".hero .slant");
  if (!frame) return;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return;          // no 3D on this device: the still picture stays

  /* ---------- Shaders ---------- */
  const COMMON = `#version 300 es
  precision highp float;
  const vec3 BG = vec3(.031, .042, .064);
  vec4 tone(vec3 c) { c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.); }
  vec3 jet(float t) { vec3 c = clamp(1.5 - abs(4. * clamp(t, .07, .90) - vec3(3, 2, 1)), 0., 1.); return c * c * .85 + .015; }`;

  const bodyVS = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec2 info; layout(location=2) in vec4 nor;
  uniform mat4 V, M; uniform float mirror;
  out vec3 P, N, O; out vec2 bake; flat out int mat;
  void main() {
    O = pos * 3.2767; N = mat3(M) * nor.xyz; mat = int(info.x + .5); bake = vec2(info.y / 255., nor.w);
    vec4 w = M * vec4(O, 1.); P = w.xyz; w.y *= mirror; gl_Position = V * w;
  }`;

  const bodyFS = COMMON + `
  in vec3 P, N, O; in vec2 bake; flat in int mat; uniform vec3 eye; uniform float wheel; out vec4 colour;
  float box(vec3 d, vec3 c, vec3 u, vec3 v, vec2 s, float r) {
    float k = dot(d, c); if (k <= 0.) return 0.;
    vec2 q = abs(vec2(dot(d, u), dot(d, v)) / k) - s; return smoothstep(r, -r, q.x) * smoothstep(r, -r, q.y);
  }
  vec3 studio(vec3 d, float r) {
    vec3 up = vec3(0, 1, 0), c = mix(vec3(.035, .05, .08), vec3(.16, .21, .29), smoothstep(-.3, 1., d.y));
    c += vec3(2.1, 2.15, 2.25) * box(d, up, vec3(1, 0, 0), vec3(0, 0, 1), vec2(1.3, .42), .05 + r);
    vec3 a = normalize(vec3(-.9, .35, .65)); c += vec3(1.6, 1.45, 1.25) * box(d, a, normalize(cross(a, up)), up, vec2(.28, .75), .05 + r);
    a = normalize(vec3(.95, .3, .25)); c += vec3(.55, .85, 1.45) * box(d, a, normalize(cross(a, up)), up, vec2(.22, .8), .05 + r);
    return c;
  }
  void main() {
    vec3 n = normalize(N), d = normalize(P - eye), al = vec3(.8, .82, .85); float metal = 1., rough = .25;
    if (dot(n, d) > 0. && mat == 11) n = -n;
    if (mat == 1) { rough = .45; al = vec3(.72, .74, .77); }
    if (mat == 2) al = vec3(.05, .17, .55);
    if (mat == 3) al = vec3(.7, .05, .06);
    if (mat == 4) { al = vec3(.028); metal = 0.; rough = .5; }
    if (mat == 5) rough = .1;
    // Turning wheels: spokes and stripes are smeared like in a photo, so they never seem to turn backwards
    if (wheel > .5 && mat == 1) { float r = length(O.xy); al *= .30 + .45 * smoothstep(.04, .20, r) + .06 * cos(atan(O.y, O.x) * 2.); rough = .3; }
    if (mat == 12) { al = mix(vec3(.028), vec3(.80, .54, .02), smoothstep(-.1, .75, cos(atan(O.y, O.x) * 2.))); metal = 0.; rough = .5; }
    if (mat == 11) {
      float t = .44 + .60 * pow(max(-n.x, 0.), 1.2) - .34 * max(n.x, 0.) - .27 * max(n.y, 0.) * (.55 + .45 * sin(O.x * 2.6 + 1.2))
        + .10 * max(-n.y, 0.) - .10 * exp(-pow((O.x + .9) / .4, 2.)) + .03 * sin(O.x * 5. + O.y * 7.);
      t = mix(t, (floor(t * 18.) + .5) / 18., .5); al = jet(t); metal = 0.; rough = .22;
    }
    float ao = mix(bake.x, smoothstep(-.15, .45, P.y), wheel), sun = mix(mix(.3, 1., bake.y), .85, wheel);
    vec3 light = vec3(1.7, 1.68, 1.62) * max(dot(n, normalize(vec3(-.45, 1., .55))), 0.) * sun + vec3(.30, .36, .46) * (.5 + .5 * n.y) * ao
      + vec3(.15, .25, .45) * max(dot(n, normalize(vec3(.9, .2, .3))), 0.) * ao;
    float f = pow(1. - max(dot(n, -d), 0.), 5.); vec3 F = mix(vec3(.045), al, metal); F += (1. - F) * f * (1. - rough);
    colour = tone(1.3 * (al * light * mix(1., .28, metal) + studio(reflect(d, n), rough) * F * mix(.35, 1., ao)));
  }`;

  const floorVS = `#version 300 es
  uniform mat4 V; out vec2 g;
  void main() { g = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 26.; gl_Position = V * vec4(g.x, 0, g.y, 1); }`;
  const floorFS = COMMON + `
  in vec2 g; uniform float scroll; uniform vec3 car; out vec4 colour;
  void main() {
    vec2 u = vec2(g.x - scroll, g.y), w = fwidth(u), a = abs(fract(u - .5) - .5);
    vec2 l = (1. - smoothstep(vec2(0.), w * 1.2 + vec2(.05, .008), a)) * min(vec2(.8, 1.), .03 / (w + .001));
    vec2 p = g - car.xy; float c = cos(car.z), s = sin(car.z); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    vec2 q = abs(p - vec2(-.05, -.12)) - vec2(1.75, .55); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
    float shade = mix(.22, 1., smoothstep(-.25, .75, d));
    vec3 k = (vec3(.026, .034, .05) + vec3(.05, .09, .16) * max(l.x, l.y)) * 1.9 * shade;
    float far = smoothstep(2.2, 8., length(g * vec2(.6, .8)));
    colour = vec4(tone(mix(k, BG, far)).rgb, mix(.86, 1., far));
  }`;

  const airVS = `#version 300 es
  layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec3 k;
  uniform mat4 V; uniform vec2 size; uniform float dpr; out vec3 v; out float side;
  vec4 at(vec3 p) { p *= 32767. / 8000.; return V * vec4(p, 1); }
  void main() {
    vec4 A = at(a.xyz), B = at(b.xyz); vec2 d = normalize((B.xy / B.w - A.xy / A.w) * size + 1e-5);
    vec4 p = k.y > .5 ? B : A; float w = max(clamp(17. / p.w, 1.2, 3.4) * dpr, 1.2);
    p.xy += vec2(-d.y, d.x) * k.x * w / size * p.w; gl_Position = p; side = k.x;
    v = vec3(k.z + k.y, (k.y > .5 ? b.w : a.w) * 32.767, 0.);
    v.z = floor(float(gl_VertexID) / 4. / 113.);
  }`;
  const airFS = COMMON + `
  in vec3 v; in float side; uniform float time, show, rate; out vec4 colour;
  void main() {
    float s = fract((time * rate - v.x) / 57. + floor(v.z + .5) * .618), tail = pow(1. - s, 4.);
    float edge = min(1., min(v.x / 14., (113. - v.x) / 16.)), soft = 1. - smoothstep(.55, 1., abs(side));
    colour = vec4(sqrt(jet(v.y)) + tail * .12, (.20 + .80 * tail) * edge * soft * show);
  }`;

  const program = (vs, fs) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, text]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const body = program(bodyVS, bodyFS), floor = program(floorVS, floorFS), air = program(airVS, airFS);

  /* ---------- Model ---------- */
  const data = Uint8Array.from(atob(CAR.data), c => c.charCodeAt(0)).buffer;
  const buffer = (type, content) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, content, gl.STATIC_DRAW); };
  const attribute = (i, n, type, norm, stride, offset) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, offset); };

  const load = m => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer(gl.ARRAY_BUFFER, new Uint8Array(data, m.v, m.i - m.v));
    attribute(0, 3, gl.SHORT, true, 12, 0);
    attribute(1, 2, gl.UNSIGNED_BYTE, false, 12, 6);
    attribute(2, 4, gl.BYTE, true, 12, 8);
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data, m.i, m.n));
    gl.bindVertexArray(null);
    return { vao, n: m.n };
  };
  const shell = load(CAR.car);
  const wheels = [[load(CAR.front), -1.48, 0.34, 0.78], [load(CAR.rear), 1.42, 0.37, 0.80]];

  // Airflow: every piece of line becomes a thin ribbon facing the camera
  const { lines, points, o } = CAR.flow, flow = new Int16Array(data, o, lines * points * 4);
  const verts = new Int16Array(lines * (points - 1) * 4 * 12), index = [];
  let n = 0;
  for (let l = 0; l < lines; l++) for (let i = 0; i < points - 1; i++) {
    const a = (l * points + i) * 4;
    for (let c = 0; c < 4; c++) {
      verts.set(flow.subarray(a, a + 8), n * 12);
      verts.set([c & 1 ? 1 : -1, c >> 1, i], n * 12 + 8);
      n++;
    }
    index.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
  }
  const airVAO = gl.createVertexArray();
  gl.bindVertexArray(airVAO);
  buffer(gl.ARRAY_BUFFER, verts);
  attribute(0, 4, gl.SHORT, true, 24, 0);
  attribute(1, 4, gl.SHORT, true, 24, 8);
  attribute(2, 3, gl.SHORT, false, 24, 16);
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index));
  gl.bindVertexArray(null);
  const empty = gl.createVertexArray();

  /* ---------- Small matrix helpers (column order) ---------- */
  const mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) r[c * 4 + i] += a[k * 4 + i] * b[c * 4 + k]; return r; };
  const move = (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
  const turnZ = t => { const c = Math.cos(t), s = Math.sin(t); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
  const turnX = t => { const c = Math.cos(t), s = Math.sin(t); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
  const flip = [1,0,0,0, 0,1,0,0, 0,0,-1,0, 0,0,0,1];
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];

  let quality = 1, W = 0, H = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2) * quality;
    W = Math.max(1, Math.round(frame.clientWidth * dpr));
    H = Math.max(1, Math.round(frame.clientHeight * dpr));
    canvas.width = W;
    canvas.height = H;
  };

  const camera = (yaw, lift) => {
    const target = [0, 0.5, 0], c = Math.cos(yaw), s = Math.sin(yaw);
    const eye = [c * -5.2 + s * 6.4, 3.0 + lift, s * 5.2 + c * 6.4];
    const back = unit(eye.map((x, i) => x - target[i])), right = unit(cross([0, 1, 0], back)), up = cross(back, right);
    const view = [right[0],up[0],back[0],0, right[1],up[1],back[1],0, right[2],up[2],back[2],0, -dot(right,eye),-dot(up,eye),-dot(back,eye),1];
    const f = 1.8 * Math.min(W * 0.68, H * 1.3), near = 0.5, far = 60;
    const lens = [2*f/W,0,0,0, 0,2*f/H,0,0, -0.25,0.04,-(far+near)/(far-near),-1, 0,0,-2*far*near/(far-near),0];
    return { eye, V: mul(lens, view) };
  };

  /* ---------- One frame ---------- */
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const draw = t => {
    const arrive = 1 - Math.pow(1 - Math.min(t / 2.6, 1), 3), carX = 5.5 * (1 - arrive);
    const settled = Math.max(0, Math.min(1, (t - 1.5) / 1.5));
    const scroll = t * SPEED, travelled = scroll - carX;
    // The body rides on its springs; the wheels stay on the ground and point straight ahead
    const bump = 0.005 * Math.sin(t * 11) + 0.003 * Math.sin(t * 17.3);
    const { eye, V } = camera(TURN * Math.sin(t * 0.3) + look.x, 0.2 * Math.sin(t * 0.23) + look.y);
    const base = move(carX, 0, 0);
    const chassis = mul(mul(base, move(0, bump, 0)), mul(turnZ(0.003 * Math.sin(t * 8.3)), turnX(0.004 * Math.sin(t * 6.1))));

    gl.viewport(0, 0, W, H);
    gl.clearColor(0.185, 0.225, 0.290, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    const car = mirror => {
      gl.useProgram(body.p);
      gl.uniformMatrix4fv(body.u.V, false, V);
      gl.uniform3fv(body.u.eye, eye);
      gl.uniform1f(body.u.mirror, mirror);
      gl.uniform1f(body.u.wheel, 0);
      gl.uniformMatrix4fv(body.u.M, false, chassis);
      gl.bindVertexArray(shell.vao);
      gl.drawElements(gl.TRIANGLES, shell.n, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(body.u.wheel, 1);
      wheels.forEach(([mesh, x, r, z]) => [1, -1].forEach(side => {
        let m = mul(base, move(x, r, z * side));
        if (side < 0) m = mul(m, flip);
        gl.uniformMatrix4fv(body.u.M, false, mul(m, turnZ(travelled / r)));
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
      }));
    };

    car(-1);                                    // reflection in the floor
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(floor.p);
    gl.uniformMatrix4fv(floor.u.V, false, V);
    gl.uniform1f(floor.u.scroll, scroll % 100);
    gl.uniform3f(floor.u.car, carX, 0, 0);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    car(1);

    gl.enable(gl.BLEND);                        // air
    gl.depthMask(false);
    gl.useProgram(air.p);
    gl.uniformMatrix4fv(air.u.V, false, V);
    gl.uniform2f(air.u.size, W, H);
    gl.uniform1f(air.u.dpr, dpr);
    gl.uniform1f(air.u.time, t);
    gl.uniform1f(air.u.rate, SPEED / 0.066);     // line points are 0.066 apart, so the air passes at car speed
    gl.uniform1f(air.u.show, settled);
    gl.bindVertexArray(airVAO);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
  };

  /* ---------- Running, pausing, mouse ---------- */
  frame.append(canvas);
  const button = document.createElement("button");
  button.className = "flow-btn";
  frame.append(button);

  let playing = true, visible = true, id = 0, before = 0, clock = 0, slow = 0, frames = 0, strikes = 0;
  const tick = now => {
    const gap = now - before;
    before = now;
    clock += Math.min(gap, 150) / 1000;
    look.x += (look.tx - look.x) * 0.06;
    look.y += (look.ty - look.y) * 0.06;
    // On a device that stays slow (not just while the page loads), draw fewer pixels
    if (clock > 4) { slow += gap; frames++; }
    if (frames === 30) {
      strikes = slow / 30 > 28 ? strikes + 1 : 0;
      if (strikes === 3 && quality > 0.7) { quality *= 0.8; strikes = 0; resize(); }
      slow = frames = 0;
    }
    draw(clock);
    id = requestAnimationFrame(tick);
  };
  const update = () => {
    cancelAnimationFrame(id);
    slow = frames = 0;
    if (playing && visible) { before = performance.now(); id = requestAnimationFrame(tick); }
    button.setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"}"/></svg>`;
  };
  button.onclick = () => { playing = !playing; update(); };
  document.getElementById("home").addEventListener("pointermove", ev => {
    if (ev.pointerType !== "mouse") return;
    look.tx = (0.5 - ev.clientX / innerWidth) * MOUSE;
    look.ty = (ev.clientY / innerHeight - 0.5) * 1.4;
  });
  document.getElementById("home").addEventListener("pointerleave", () => { look.tx = look.ty = 0; });
  new ResizeObserver(() => { resize(); draw(clock); }).observe(frame);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(frame);
  canvas.addEventListener("webglcontextlost", () => { cancelAnimationFrame(id); canvas.remove(); button.remove(); });
  resize();
  update();
})();
