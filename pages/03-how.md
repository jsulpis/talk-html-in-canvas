---
layout: agenda
active: 3
items:
  - Pourquoi ?
  - Quoi ?
  - Comment ?
  - Applications
---

---
layout: default
clicks: 1
---

<div class="form-demo" :class="{ 'is-split': $clicks >= 1 }">
  <div class="form-demo-card">
    <FormCard />
  </div>

  <CodePanel v-click>

```html
<form>
  <h2>Ici, on entre sur invitation.</h2>
  <label for="word">Taper le mot magique</label>
  <input id="word" type="text" />
  <button type="submit">Entrer</button>
</form>
```

  </CodePanel>
</div>

<style>
.form-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 56px;
}

/* Centre the card over the whole slide until the code shows up. It stays
   above the code panel while it travels, like .vs-lead does in the vs layout.
   The card is an inline-grid, so the wrapper centres it inside the column and
   the translate can keep using the column width. */
.form-demo-card {
  display: flex;
  justify-content: center;
  position: relative;
  z-index: 2;
  translate: calc(50% + 28px) 0;
  transition: translate var(--motion-duration) var(--motion-ease);
}

.form-demo.is-split .form-demo-card {
  translate: 0 0;
}

:deep(.code-panel) {
  --slidev-code-font-size: 1.5rem;
}
</style>

---

<div class="canvas-demo">
  <FormCanvas :attributes="false" :paint="false" />

  <CodePanel>

```html
<canvas>
  <form>
    <h2>Ici, on entre sur invitation.</h2>
    <label for="word">Taper le mot magique</label>
    <input id="word" type="text" />
    <button type="submit">Entrer</button>
  </form>
</canvas>
```

  </CodePanel>
</div>

<style>
.canvas-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 56px;
}

:deep(.code-panel) {
  --slidev-code-font-size: 1.5rem;
}
</style>

---

<div class="canvas-demo">
  <FormCanvas :paint="false" />

  <CodePanel>

```html {|1|1,2}
<canvas content="drawable">
  <form drawable>
    <h2>Ici, on entre sur invitation.</h2>
    <label for="word">Taper le mot magique</label>
    <input id="word" type="text" />
    <button type="submit">Entrer</button>
  </form>
</canvas>
```

  </CodePanel>
</div>

<style>
.canvas-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 56px;
}

:deep(.code-panel) {
  --slidev-code-font-size: 1.5rem;
}
</style>

---
clicks: 3
---

<div class="api-grid">
  <span class="api-name"></span>

  <CodePanel class="api-setup">

```js
const canvas = document.querySelector("canvas[content='drawable']");
const form = canvas.querySelector("form[drawable]");
```

  </CodePanel>

  <span class="api-name" :class="{ 'is-shown': $clicks >= 1 }">Canvas 2D</span>

  <CodePanel :class="{ 'is-shown': $clicks >= 1 }">

```js
const ctx = canvas.getContext("2d");
// ...
ctx.drawElementImage(form, 0, 0, w, h);
```

  </CodePanel>

  <span class="api-name" :class="{ 'is-shown': $clicks >= 2 }">WebGL</span>

  <CodePanel :class="{ 'is-shown': $clicks >= 2 }">

```js
const gl = canvas.getContext("webgl2");
// ...
gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, form);
```

  </CodePanel>

  <span class="api-name" :class="{ 'is-shown': $clicks >= 3 }">WebGPU</span>

  <CodePanel :class="{ 'is-shown': $clicks >= 3 }">

```js
// ...
device.queue.drawElementImageToTexture({ source: form }, { texture });
```

  </CodePanel>
</div>

<style>
.api-grid {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
  align-items: center;
  gap: 16px 32px;
}

.api-name {
  font-family: "JetBrains Mono", monospace;
  font-size: 2rem;
  font-weight: 700;
  color: var(--text-muted);
  text-align: left;
}

:deep(.code-panel pre.slidev-code) {
  margin: 0;
  padding: 18px 24px;
}

/* The shared block is on screen from the start; each API row comes in on its
   own click. */
.api-grid :deep(.code-panel:not(.api-setup)),
.api-grid .api-name {
  opacity: 0;
  transition: opacity calc(var(--motion-duration) * 0.4) linear;
}

.api-grid :deep(.code-panel.is-shown),
.api-grid .api-name.is-shown {
  opacity: 1;
}
</style>

---
clicks: 3
---

<div class="code-wall">
  <span class="wall-name" :class="{ 'is-hidden': $clicks < 3 }">Canvas 2D</span>

  <CodePanel
    data-api="2d"
    :class="{ 'is-active': $clicks === 0, 'is-back': $clicks === 1 || $clicks === 2 }"
  >

```js
const ctx = canvas.getContext("2d");

const width = form.offsetWidth;
const height = form.offsetHeight;
canvas.width = width;
canvas.height = height;
ctx.drawElementImage(form, 0, 0, width, height);
```

  </CodePanel>

  <span class="wall-name" :class="{ 'is-hidden': $clicks < 3 }">WebGL</span>

  <CodePanel
    data-api="gl"
    :class="{
      'is-waiting': $clicks === 0,
      'is-active': $clicks === 1,
      'is-back': $clicks === 2,
    }"
  >

```js
const gl = canvas.getContext("webgl2");

// Fullscreen triangle sampling the DOM texture.
const vert = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const frag = `#version 300 es
precision highp float;
uniform sampler2D tex;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(tex, 0));
  color = texture(tex, vec2(uv.x, 1.0 - uv.y));
}`;

const program = gl.createProgram();
const shaders = [
  [gl.VERTEX_SHADER, vert],
  [gl.FRAGMENT_SHADER, frag],
];
for (const [type, src] of shaders) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  gl.attachShader(program, shader);
}
gl.linkProgram(program);
gl.useProgram(program);

// Texture the size of the element, allocated once.
const { width, height } = canvas.getElementImageDefaultSize(form);
const texture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.texImage2D(
  gl.TEXTURE_2D, 0, gl.RGBA8,
  Math.ceil(width), Math.ceil(height), 0,
  gl.RGBA, gl.UNSIGNED_BYTE, null,
);

const transform = new DOMMatrix()
  .scale(canvas.clientWidth / form.offsetWidth);

canvas.width = Math.ceil(width);
canvas.height = Math.ceil(height);
gl.viewport(0, 0, canvas.width, canvas.height);
gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, form);
gl.drawArrays(gl.TRIANGLES, 0, 3);

canvas.updateElementGeometry(form, { canvasTransform: transform });
```

  </CodePanel>

  <span class="wall-name" :class="{ 'is-hidden': $clicks < 3 }">WebGPU</span>

  <CodePanel
    data-api="gpu"
    :class="{ 'is-waiting': $clicks < 2, 'is-active': $clicks === 2 }"
  >

```js
const context = canvas.getContext("webgpu");

const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice();
context.configure({
  device,
  format: navigator.gpu.getPreferredCanvasFormat(),
});

// Texture the size of the element, allocated once.
const { width, height } = canvas.getElementImageDefaultSize(form);
const texture = device.createTexture({
  size: [Math.ceil(width), Math.ceil(height)],
  format: "rgba8unorm",
  usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    | GPUTextureUsage.RENDER_ATTACHMENT,
});

// Fullscreen triangle sampling the DOM texture.
const shader = device.createShaderModule({
  code: `
  @group(0) @binding(0) var tex: texture_2d<f32>;
  @group(0) @binding(1) var samp: sampler;

  @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
    let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
    return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  }

  @fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(tex));
    return textureSample(tex, samp, pos.xy / size);
  }`,
});

const pipeline = device.createRenderPipeline({
  layout: "auto",
  vertex: { module: shader, entryPoint: "vs" },
  fragment: {
    module: shader,
    entryPoint: "fs",
    targets: [{ format: context.getConfiguration().format }],
  },
});

const bindGroup = device.createBindGroup({
  layout: pipeline.getBindGroupLayout(0),
  entries: [
    { binding: 0, resource: texture.createView() },
    { binding: 1, resource: device.createSampler() },
  ],
});

const transform = new DOMMatrix()
  .scale(canvas.clientWidth / form.offsetWidth);

canvas.width = Math.ceil(width);
canvas.height = Math.ceil(height);
device.queue.drawElementImageToTexture({ source: form }, { texture });

const encoder = device.createCommandEncoder();
const pass = encoder.beginRenderPass({
  colorAttachments: [{
    view: context.getCurrentTexture().createView(),
    loadOp: "clear",
    storeOp: "store",
    clearValue: [0, 0, 0, 0],
  }],
});
pass.setPipeline(pipeline);
pass.setBindGroup(0, bindGroup);
pass.draw(3);
pass.end();
device.queue.submit([encoder.finish()]);

canvas.updateElementGeometry(form, { canvasTransform: transform });
```

  </CodePanel>
</div>

<style>
.code-wall {
  display: grid;
  grid-auto-flow: column;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: auto auto;
  gap: 10px 40px;
  align-items: start;
  height: 1080px;
  margin: -120px -140px;
  padding: 48px 140px 120px;
}

/* Labels that follow a blank line get wrapped in a paragraph by the markdown
   parser; its inherited font/line box would push those labels down, so the
   wrapper carries no strut of its own. */
.code-wall > p {
  margin: 0;
  font-size: 0;
  line-height: 0;
}

.wall-name {
  font-family: "JetBrains Mono", monospace;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--text-secondary);
  transition: opacity calc(var(--motion-duration) * 0.4) linear;
}

/* During the reveal, the centred card is alone on the slide. */
.wall-name.is-hidden {
  opacity: 0;
}

.code-wall :deep(.code-panel) {
  --tx: 0px;
  --zoom: 1;
  --slidev-code-font-size: 10px;
  --slidev-code-line-height: 1.1;
  --slidev-code-padding: 8px 10px;
  --slidev-code-margin: 0;
  transition:
    translate var(--motion-duration) var(--motion-ease),
    scale var(--motion-duration) var(--motion-ease),
    box-shadow var(--motion-duration) var(--motion-ease),
    opacity calc(var(--motion-duration) * 0.6) linear;
}

.code-wall :deep(.code-panel pre.slidev-code) {
  margin: 0;
}

/* Centre of the slide, minus the column's own left edge (padding 140px,
   columns 520px wide, 40px gap). The 50% is the panel's own width, so the
   transform does not need to know it. */
.code-wall :deep(.code-panel[data-api="2d"]) {
  --tx: calc(960px - 140px - 50%);
  --zoom: 3;
}

.code-wall :deep(.code-panel[data-api="gl"]) {
  --tx: calc(960px - 700px - 50%);
  --zoom: 1.75;
}

.code-wall :deep(.code-panel[data-api="gpu"]) {
  --tx: calc(960px - 1260px - 50%);
  --zoom: 1.2;
}

/* 451px = slide centre (540px) - panel top (89px). Waiting and active share
   the same centred, zoomed transform: the block only fades in. */
.code-wall :deep(.code-panel.is-waiting),
.code-wall :deep(.code-panel.is-active) {
  translate: var(--tx) calc(451px - 50%);
  scale: var(--zoom);
}

.code-wall :deep(.code-panel.is-waiting) {
  opacity: 0;
}

.code-wall :deep(.code-panel.is-active) {
  z-index: 3;
  opacity: 1;
  box-shadow: 0 24px 64px #101b2d1f;
  /* Let the previous block start clearing the centre before this one fades in. */
  transition-delay: calc(var(--motion-duration) * 0.3);
}

.code-wall :deep(.code-panel.is-back) {
  opacity: 0.3;
}
</style>

---

<div class="canvas-demo">
  <FormCanvas :listen="false" />

  <CodePanel>

```ts
const canvas = document.querySelector("canvas");
const form = canvas.querySelector("form");

// draw with Canvas 2D / WebGL / WebGPU
```

  </CodePanel>
</div>

<style>
.canvas-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 56px;
}

:deep(.code-panel) {
  --slidev-code-font-size: 1.5rem;
}
</style>
