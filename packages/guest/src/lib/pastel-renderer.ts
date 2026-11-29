const vertexSource = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = (a_position + 1.0) * 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

// A shared flow field carries the entire Figma color composition and ribbon.
// Fine grain stays in screen space while the large color shapes move.
const fragmentSource = `
precision highp float;
uniform sampler2D u_image;
uniform vec2 u_cover;
uniform float u_time;
uniform float u_motion;
varying vec2 v_uv;
void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 sourceUV = (uv - 0.5) * u_cover + 0.5;
  vec3 source = texture2D(u_image, sourceUV).rgb;
  if (u_motion < 0.5) {
    gl_FragColor = vec4(source, 1.0);
    return;
  }

  float phase = u_time * 0.39269908; // 16-second seamless cycle

  // Advect the whole composition: broad translation, a gentle rotation and
  // two curved waves. Blue, green and yellow all follow this same flow field.
  vec2 flow = uv - 0.5;
  float angle = 0.24 * sin(phase);
  flow = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * flow;
  flow += vec2(0.18 * sin(phase), 0.15 * sin(phase + 1.2));
  flow += vec2(
    0.12 * sin(uv.y * 6.283185 - phase),
    0.10 * sin(uv.x * 6.283185 + phase)
  );
  flow += 0.5;
  vec2 flowingUV = (flow - 0.5) * u_cover + 0.5;
  // Mirrored sampling avoids stretched color at the moving image edges.
  flowingUV = 1.0 - abs(mod(flowingUV, 2.0) - 1.0);
  // The image includes a thin frame highlight. Keep it out of the flowing
  // colors; the fixed outer highlight is already rendered by the CSS veil.
  flowingUV = mix(vec2(0.035), vec2(0.965), flowingUV);

  vec2 stepUV = vec2(0.0025) * u_cover;
  vec3 flowingColor = (
    texture2D(u_image, flowingUV + vec2(stepUV.x, 0.0)).rgb +
    texture2D(u_image, flowingUV - vec2(stepUV.x, 0.0)).rgb +
    texture2D(u_image, flowingUV + vec2(0.0, stepUV.y)).rgb +
    texture2D(u_image, flowingUV - vec2(0.0, stepUV.y)).rgb
  ) * 0.25;

  // The warm ribbon bends and travels with the surrounding color mass.
  float center = 0.5 + 0.28 * sin(phase)
    + 0.12 * sin(flow.y * 6.283185 - phase);
  float distanceToWave = flow.x - center;
  float greenGlow = exp(-pow(distanceToWave / 0.24, 2.0));
  float yellowCore = exp(-pow(distanceToWave / 0.10, 2.0));
  float warm = smoothstep(0.02, 0.14, flowingColor.r - flowingColor.b);
  vec3 color = mix(flowingColor, vec3(0.84, 0.91, 0.82), warm * 0.35);
  color = mix(color, vec3(0.66, 0.86, 0.54), greenGlow * 0.58);
  color = mix(color, vec3(1.0, 0.97, 0.64), yellowCore * 0.76);

  vec3 localMean = (
    texture2D(u_image, sourceUV + vec2(stepUV.x, 0.0)).rgb +
    texture2D(u_image, sourceUV - vec2(stepUV.x, 0.0)).rgb +
    texture2D(u_image, sourceUV + vec2(0.0, stepUV.y)).rgb +
    texture2D(u_image, sourceUV - vec2(0.0, stepUV.y)).rgb
  ) * 0.25;
  color += (source - localMean) * 0.85;
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

/** Optional enhancement; the decoded poster remains underneath at all times. */
export function startPastelAnimation(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  onReady: () => void,
  onUnavailable: () => void,
): (() => void) | undefined {
  const gl = canvas.getContext('webgl', {
    alpha: false, antialias: false, depth: false, powerPreference: 'low-power',
  });
  if (!gl) return;
  const shaders: WebGLShader[] = [];
  const program = gl.createProgram();
  if (!program) return;
  let buffer: WebGLBuffer | null = null;
  let texture: WebGLTexture | null = null;
  const release = () => {
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    shaders.forEach(shader => gl.deleteShader(shader));
    gl.deleteProgram(program);
  };
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Shader allocation failed');
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Shader link failed');
    gl.useProgram(program);
    buffer = gl.createBuffer();
    texture = gl.createTexture();
    if (!buffer || !texture) throw new Error('WebGL allocation failed');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Reuse the already downloaded/decoded WebP; never fetch the original PNG.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Texture upload failed');
    gl.uniform1i(gl.getUniformLocation(program, 'u_image'), 0);
    gl.uniform1f(gl.getUniformLocation(program, 'u_motion'), 1);
  } catch {
    release();
    return;
  }

  const cover = gl.getUniformLocation(program, 'u_cover');
  const time = gl.getUniformLocation(program, 'u_time');
  let disposed = false;
  let lost = false;
  let frame = 0;
  let clock = 0;
  let previous = 0;
  let lastDraw = -Infinity;
  let dirty = true;
  let revealed = false;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    // Soft gradients do not need a Retina-sized framebuffer. Bound GPU work
    // to 1280px on the long edge and at most one pixel per CSS pixel.
    const scale = Math.min(1, 1280 / Math.max(1, rect.width, rect.height));
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const ratio = width / height;
    const imageRatio = image.naturalWidth / image.naturalHeight;
    gl.uniform2f(cover, Math.min(1, ratio / imageRatio), Math.min(1, imageRatio / ratio));
    dirty = true;
  };
  const tick = (now: number) => {
    frame = 0;
    if (disposed || lost || document.hidden) return;
    clock += previous ? Math.min(now - previous, 100) / 1000 : 0;
    previous = now;
    if (dirty || now - lastDraw >= 1000 / 24) {
      gl.uniform1f(time, clock);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!revealed) { revealed = true; onReady(); }
      dirty = false;
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    if (!disposed && !lost && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const contextLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    onUnavailable();
  };
  const observer = new ResizeObserver(() => { resize(); wake(); });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pageshow', wake);
  canvas.addEventListener('webglcontextlost', contextLost);
  resize();
  wake();
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('pageshow', wake);
    canvas.removeEventListener('webglcontextlost', contextLost);
    release();
  };
}
