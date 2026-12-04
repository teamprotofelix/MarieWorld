// The renderer owns one context at a time and has no network dependencies.
const TAU = Math.PI * 2;
const rgb = color => [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255);
const spectrum = ['#5dabff', '#ffc25d', '#c5aeff', '#ff5691', '#7cf2b4'];
const vertex = `
attribute vec3 aPoint;
attribute vec3 aColor;
attribute float aKind;
uniform vec2 uAngle;
uniform float uZoom;
uniform float uPhase;
uniform float uPower;
uniform float uAspect;
uniform float uPointSize;
varying vec3 vColor;
varying float vKind;
void main(){
  vec3 p=aPoint;
  float a=uAngle.x+uPhase*(aKind>1.0 ? .5 : .16);
  p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
  a=uAngle.y;
  p.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.yz;
  float d=3.8-p.z;
  gl_Position=vec4(p.x*uZoom/uAspect,p.y*uZoom,-p.z*.6,d);
  gl_PointSize=uPointSize*(1.4+uPower)*3.0/d;
  vKind=aKind;
  vColor=aColor*(aKind<0.0 ? .46 : (.38+.60*uPower))*(.80+.15*p.z);
}
`;
const fragment = `
precision mediump float;
varying vec3 vColor;
varying float vKind;
uniform bool uDots;
void main(){
  float alpha=.92;
  if(uDots){
    float r=length(gl_PointCoord-.5)*2.0;
    if(r>1.0)discard;
    alpha=(1.0-r*r)*.9;
  }
  gl_FragColor=vec4(vColor,alpha);
}
`;

function geometry(id, color, high) {
  const lines = [], dots = [], segments = high ? 96 : 42;
  const palettes = id === 'mde-05' || id === 'hecc' ? spectrum : [color];
  const add = (list, p, tint, kind) => list.push(...p, ...rgb(tint), kind);
  const path = (point, count, tint, kind) => {
    for (let i = 0; i < count; i++) {
      add(lines, point(i / count), tint, kind);
      add(lines, point((i + 1) / count), tint, kind);
    }
  };
  const polygon = ['mde-05', 'sze-03'].includes(id);
  const rings = id === 'sde-04' ? 7 : 5;
  for (let j = 0; j < rings; j++) {
    const tint = palettes[j % palettes.length];
    const radius = .51 + .14 * j, tilt = id === 'sbe-02' ? .10 * j : .44 * j;
    const point = time => {
      const a = TAU * time;
      const warp = id === 'sde-04' ? .11 * Math.sin(4 * a + j) : 0;
      return [radius * Math.cos(a), radius * Math.sin(a) * Math.sin(tilt) + warp, radius * Math.sin(a) * Math.cos(tilt)];
    };
    path(point, polygon ? 5 + j : segments, tint, 1);
    path(time => point(time).map(n => n * 1.033), polygon ? 5 + j : segments, tint, -1);
    for (let i = 0; i < (high ? 26 : 11); i++) add(dots, point(i / (high ? 26 : 11)), tint, 2);
  }
  // Longitudes plus latitude guides give the containment cage depth from any angle.
  const longitudes = high ? 16 : 8;
  for (let j = 0; j < longitudes; j++) {
    const b = TAU * j / longitudes;
    path(t => {
      const a = TAU * t;
      return [1.27 * Math.sin(a) * Math.cos(b), 1.27 * Math.cos(a), 1.27 * Math.sin(a) * Math.sin(b)];
    }, 32, color, -1);
  }
  if (id !== 'sbe-02') {
    for (let j = 0; j < 7; j++) {
      const b = TAU * j / 7;
      path(t => {
        const a = TAU * t;
        return [.37 * Math.sin(a) * Math.cos(b), .47 * Math.cos(a), .37 * Math.sin(a) * Math.sin(b)];
      }, polygon ? 6 : 32, palettes[j % palettes.length], 2);
    }
  }
  return { lines: new Float32Array(lines), dots: new Float32Array(dots) };
}

export function createEngineRenderer(canvas, { id, color, high, lost, slow }) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: high, powerPreference: high ? 'high-performance' : 'low-power' });
  if (!gl) throw new Error('WebGL unavailable');
  const controls = new AbortController();
  const options = { signal: controls.signal };
  const buffers = [];
  const program = gl.createProgram();
  const contextLoss = event => { event.preventDefault(); lost(); };
  canvas.addEventListener('webglcontextlost', contextLoss, options);
  function dispose() {
    controls.abort();
    buffers.forEach(buffer => gl.deleteBuffer(buffer));
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
      if (success) gl.attachShader(program, shader);
      gl.deleteShader(shader);
      if (!success) throw new Error('Shader unavailable');
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('WebGL setup failed');
  } catch (error) {
    dispose();
    throw error;
  }
  const data = geometry(id, color, high);
  for (const values of [data.lines, data.dots]) {
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
  }
  const attributes = ['aPoint', 'aColor', 'aKind'].map(name => gl.getAttribLocation(program, name));
  const uniforms = Object.fromEntries(['Angle', 'Zoom', 'Phase', 'Power', 'Aspect', 'PointSize', 'Dots']
    .map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  attributes.forEach(location => gl.enableVertexAttribArray(location));
  const pointers = new Map();
  let yaw, pitch, zoom, phase, shown = { active: false, power: 0 }, last = 0, frames = 0, auto = true;
  const reset = () => { yaw = .4; pitch = -.53; zoom = 2.65; phase = 0; };
  const clampZoom = amount => { zoom = Math.max(1.45, Math.min(4.4, zoom * amount)); };
  reset();
  function draw(now = 0, advance = false) {
    const cap = high ? 1.65 : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (advance && last && now - last < 200) {
      if (now - last > 48) frames++;
      else frames = Math.max(0, frames - 1);
      if (frames > 50) { slow(); return; }
      if (auto && !pointers.size && shown.active) phase = (phase + (now - last) * (.0004 + shown.power * .0011)) % (TAU * 50);
    }
    last = advance ? now : 0;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.Angle, yaw, pitch);
    gl.uniform1f(uniforms.Zoom, zoom);
    gl.uniform1f(uniforms.Phase, phase);
    gl.uniform1f(uniforms.Power, shown.power);
    gl.uniform1f(uniforms.Aspect, width / height);
    gl.uniform1f(uniforms.PointSize, (high ? 4.4 : 3.2) * dpr);
    for (const [i, count] of [data.lines.length / 7, data.dots.length / 7].entries()) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]);
      gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(attributes[1], 3, gl.FLOAT, false, 28, 12);
      gl.vertexAttribPointer(attributes[2], 1, gl.FLOAT, false, 28, 24);
      gl.uniform1i(uniforms.Dots, i);
      gl.drawArrays(i ? gl.POINTS : gl.LINES, 0, count);
    }
  }
  canvas.addEventListener('pointerdown', event => {
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    canvas.setPointerCapture(event.pointerId);
  }, options);
  canvas.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    const before = pointers.get(event.pointerId);
    const after = [event.clientX, event.clientY];
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const start = Math.hypot(before[0] - other[0], before[1] - other[1]);
      const end = Math.hypot(after[0] - other[0], after[1] - other[1]);
      if (start > 4) clampZoom(end / start);
    } else {
      yaw += (after[0] - before[0]) * .009;
      pitch = Math.max(-1.5, Math.min(1.5, pitch + (after[1] - before[1]) * .009));
    }
    pointers.set(event.pointerId, after);
    draw();
  }, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => pointers.delete(event.pointerId), options);
  }
  canvas.addEventListener('wheel', event => { event.preventDefault(); clampZoom(Math.exp(-event.deltaY * .001)); draw(); }, { ...options, passive: false });
  const resize = new ResizeObserver(() => draw());
  resize.observe(canvas);
  return {
    render(state, now, animate) { shown = state; draw(now, animate); },
    rotate(value) { auto = value; },
    reset() { reset(); draw(); },
    zoom(amount) { clampZoom(amount); draw(); },
    dispose() { resize.disconnect(); dispose(); },
  };
}
