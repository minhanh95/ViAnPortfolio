// WebGL 2 renderer. Positions use CSS pixels, measured from the optical centre.
// The DOM links and the camera share a focal distance and Euler rotation order.
window.createOrbitRenderer = function (canvas, images, invalidate) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    depth: true,
  });
  if (!gl) return null;

  const vertex = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPosition;
  layout(location=1) in vec3 aNormal;
  uniform vec2 viewport, size;
  uniform vec3 center, angles;
  uniform float lens, flex;
  uniform bool photo;
  out vec2 uv;
  out vec3 normal, eye;
  void main() {
    vec3 s = sin(angles), c = cos(angles);
    mat3 rotation =
      mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.) *
      mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y) *
      mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x);
    vec3 p = aPosition;
    vec3 n = aNormal;
    uv = p.xy + .5;
    if (photo) {
      // A cylindrical bend with an additional twist at speed.
      p.z = flex * (p.x*p.x + .26*p.x*p.y);
      n = vec3(-flex*(2.*p.x + .26*p.y), -flex*.26*p.x*size.x/size.y, 1.);
    }
    float distanceScale = 1. - center.z / lens;
    vec3 world = rotation * (p * vec3(size, size.x)) + vec3(center.xy * distanceScale, center.z);
    normal = rotation * normalize(n);
    eye = vec3(0.,0.,lens) - world;
    float w = 1.-world.z / lens;
    // Use the pivot's depth for the whole sheet so that crossing corners
    // never slice through a neighbouring photograph.
    float depth = photo ? -center.z / (lens-center.z) : -world.z / (lens-world.z);
    gl_Position = vec4(world.xy * vec2(2.,-2.) / viewport, depth*w, w);
  }`;

  const fragment = `#version 300 es
  precision highp float;
  in vec2 uv;
  in vec3 normal, eye;
  uniform sampler2D still;
  uniform vec2 crop;
  uniform float hover, orange, light, time, flex;
  uniform bool photo;
  out vec4 pixel;

  // A procedural studio environment: a luminous ceiling, flags and two strip lights.
  vec3 studio(vec3 r) {
    float h = r.y + .24*r.x + .08*sin(r.z*8.+time);
    vec3 col = mix(vec3(.012,.016,.023),vec3(.46,.53,.66),pow(abs(r.z),5.));
    col += vec3(.63,.68,.76) * (1.-smoothstep(-.95,.4,h));
    col *= .23 + .77*smoothstep(-.29,-.26,h);
    col += vec3(1.,1.,.98) * (1.-smoothstep(.012,.105,abs(h+.36)));
    col += .89 * smoothstep(.2,.24,h) * (1.-smoothstep(.25,.7,h));
    col += .7 * smoothstep(.68,1.12,h);
    col += vec3(1.,.26,.07) * pow(max(0., dot(r,normalize(vec3(-.77,.22,-.62)))),18.);
    col += vec3(.91,.96,1.) * pow(max(0., dot(r,normalize(vec3(.6,-.9,.35)))),9.);
    col += .82 * (1.-smoothstep(.0,.09,abs(r.x-.52))) * smoothstep(-.3,.5,-r.z);
    return col;
  }
  void main() {
    vec3 n = normalize(normal);
    vec3 v = normalize(eye);
    vec3 r = reflect(-v,n);
    float rim = pow(1.-abs(dot(n,v)),3.);
    if (photo) {
      vec2 coord = .5 + (uv-.5)*crop*(1.-.065*hover);
      vec3 rgb = texture(still,coord).rgb;
      // Separate the colour channels at the tips of fast moving prints.
      float slip = max(0., abs(flex)-.18) * .046 * pow(abs(2.*uv.x-1.),2.);
      if (slip>0.) {
        rgb.r = texture(still,coord+vec2(slip,0.)).r;
        rgb.b = texture(still,coord-vec2(slip,0.)).b;
      }
      float glint = pow(max(0.,dot(r,normalize(vec3(.72,-.6,.18)))),24.);
      vec2 edge = min(uv, 1.-uv) / fwidth(uv);
      float border = 1.-smoothstep(.12,1.25,min(edge.x,edge.y));
      pixel = vec4(rgb*(.99+.025*hover) + rim*.24 + glint*.19 + border*.19,1.);
    } else {
      vec3 metal = studio(r);
      if (dot(n,v)<0.) n=-n;
      vec3 enamel = vec3(1.,.26,.045) * (.68+.5*max(0.,dot(n,normalize(vec3(-.45,-.82,.6)))));
      enamel += vec3(1.,.82,.7) * pow(max(0.,dot(r,normalize(vec3(-.55,-.8,.45)))),26.);
      vec3 shade = mix(metal, enamel + metal*.12, orange);
      pixel = vec4(mix(shade,vec3(1.-light*.88),rim*.85),1.);
    }
  }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  // Sample a parametric surface and use central differences for smooth normals.
  const tau = Math.PI * 2;
  const { cos, sin } = Math;
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function unit(a) {
    const length = Math.hypot(...a) || 1;
    return a.map((x) => x / length);
  }
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  function surface(cols, rows, sample) {
    const data = [],
      indices = [];
    const e = 0.0001;
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= cols; x++) {
        const u = x / cols,
          v = y / rows;
        const du = sub(sample(u + e, v), sample(u - e, v));
        const dv = sub(sample(u, v + e), sample(u, v - e));
        data.push(...sample(u, v), ...unit(cross(du, dv)));
        if (y && x) {
          const i = y * (cols + 1) + x;
          indices.push(i - cols - 2, i - cols - 1, i, i, i - 1, i - cols - 2);
        }
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    function buffer(target, array) {
      gl.bindBuffer(target, gl.createBuffer());
      gl.bufferData(target, array, gl.STATIC_DRAW);
    }
    buffer(gl.ARRAY_BUFFER, new Float32Array(data));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
    for (let a = 0; a < 2; a++) {
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, 12 * a);
    }
    return { vao, length: indices.length };
  }

  function knot(t) {
    const radius = 0.32 + 0.118 * cos(3 * t);
    return [radius * cos(2 * t), radius * sin(2 * t), 0.16 * sin(3 * t)];
  }
  function tube(u, v) {
    const t = u * tau;
    const tangent = unit(sub(knot(t + 0.0005), knot(t - 0.0005)));
    const a = unit(cross(tangent, [0, 0, 1]));
    const b = cross(tangent, a);
    return knot(t).map((x, i) => x + 0.087 * (a[i] * cos(v * tau) + b[i] * sin(v * tau)));
  }
  function balloon(points) {
    return (u, v) => {
      const t = u * tau,
        lat = (v - 0.5) * Math.PI;
      const radius =
        cos(lat) * (0.205 + 0.3 * Math.pow(0.5 + 0.5 * cos(t * points), 3) * Math.pow(cos(lat), 4));
      return [radius * cos(t), radius * sin(t), 0.163 * sin(lat)];
    };
  }

  let uniforms,
    meshes,
    textures,
    available = false;
  // The source files include print-resolution photographs. Keep GPU allocations
  // bounded, including mip levels, even on phones with a high device pixel ratio.
  const staging = document.createElement("canvas");
  const context = staging.getContext("2d");
  function upload(image, index) {
    if (!available || !image.naturalWidth || !image.complete) return;
    let source = image;
    const cap = innerWidth < 700 ? 768 : 1024;
    const scale = cap / Math.max(image.naturalWidth, image.naturalHeight);
    if (context && scale < 1) {
      staging.width = Math.round(image.naturalWidth * scale);
      staging.height = Math.round(image.naturalHeight * scale);
      context.drawImage(image, 0, 0, staging.width, staging.height);
      source = staging;
    }
    const texture = (textures[index] ||= gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    invalidate();
  }

  function initialize() {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    uniforms = {};
    for (const key of "viewport size center angles lens flex photo crop hover orange light time".split(" ")) {
      uniforms[key] = gl.getUniformLocation(program, key);
    }
    gl.enable(gl.DEPTH_TEST);
    meshes = {
      photo: surface(28, 12, (u, v) => [u - 0.5, v - 0.5, 0]),
      knot: surface(144, 28, tube),
      star: surface(184, 44, balloon(6)),
      spark: surface(112, 36, balloon(4)),
      ball: surface(40, 24, (u, v) => [
        0.5 * cos(u * tau) * sin(v * Math.PI),
        0.5 * sin(u * tau) * sin(v * Math.PI),
        0.5 * cos(v * Math.PI),
      ]),
    };
    textures = [];
    available = true;
    images.forEach(upload);
    invalidate();
  }

  function draw(item) {
    const { kind, x, y, z, w, h, rx, ry, rz } = item;
    const mesh = meshes[kind];
    gl.bindVertexArray(mesh.vao);
    gl.uniform3f(uniforms.center, x, y, z);
    gl.uniform3f(uniforms.angles, rx, ry, rz);
    gl.uniform2f(uniforms.size, w, h);
    gl.drawElements(gl.TRIANGLES, mesh.length, gl.UNSIGNED_SHORT, 0);
  }

  function render({ width, height, lens, light, time, photos, objects }) {
    if (!available) return false;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (width * height)));
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.viewport, width, height);
    gl.uniform1f(uniforms.lens, lens);
    gl.uniform1f(uniforms.light, light ? 1 : 0);
    gl.uniform1f(uniforms.time, time);
    gl.uniform1i(uniforms.photo, 1);
    photos.forEach((p, i) => {
      if (!textures[i]) return;
      const image = images[i];
      const aspect = (p.w * image.naturalHeight) / (p.h * image.naturalWidth);
      gl.bindTexture(gl.TEXTURE_2D, textures[i]);
      gl.uniform2f(uniforms.crop, Math.min(1, aspect), Math.min(1, 1 / aspect));
      gl.uniform1f(uniforms.flex, p.flex);
      gl.uniform1f(uniforms.hover, p.hover);
      draw(p);
    });
    gl.uniform1i(uniforms.photo, 0);
    for (const item of objects) {
      gl.uniform1f(uniforms.orange, item.orange);
      draw(item);
    }
    return true;
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    available = false;
    invalidate();
  });
  canvas.addEventListener("webglcontextrestored", initialize);
  images.forEach((image, i) => image.addEventListener("load", () => upload(image, i)));
  initialize();
  return { render };
};
