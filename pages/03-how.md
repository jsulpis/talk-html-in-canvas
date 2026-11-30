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
title: HTML
---

<FormDemo>

```html
<form>
  <h2>Nouvelle partie</h2>
  <p>Entrez votre pseudo pour commencer la partie.</p>
  <label for="pseudo">Pseudo</label>
  <input id="pseudo" type="text" />
  <button type="submit">Jouer</button>
</form>
```

</FormDemo>

---
title: "HTML in Canvas"
---

<CanvasDemo :attributes="false" :paint="false">

```html
<canvas>
  <form>
    <h2>Nouvelle partie</h2>
    <p>Entrez votre pseudo pour commencer la partie.</p>
    <label for="pseudo">Pseudo</label>
    <input id="pseudo" type="text" />
    <button type="submit">Jouer</button>
  </form>
</canvas>
```

</CanvasDemo>

---
title: "HTML-in-Canvas 1/3"
subtitle: "Attributs"
---

<CanvasDemo :paint="false">

```html {|1|1,2}
<canvas content="drawable">
  <form drawable>
    <h2>Nouvelle partie</h2>
    <p>Entrez votre pseudo pour commencer la partie.</p>
    <label for="pseudo">Pseudo</label>
    <input id="pseudo" type="text" />
    <button type="submit">Jouer</button>
  </form>
</canvas>
```

</CanvasDemo>

<style>
  .canvas-demo {
    margin-top: -80px;
  }
</style>

---
clicks: 3
title: "HTML-in-Canvas 2/3"
subtitle: "texture + rendu"
---

<ApiGrid>

<template #premise>

```js
const canvas = document.querySelector("canvas[content='drawable']");
const form = canvas.querySelector("form[drawable]");
```

</template>

<template #canvas-2d>

```js
const ctx = canvas.getContext("2d");
// ...
ctx.drawElementImage(form, 0, 0, width, height);
```

</template>

<template #webgl>

```js
const gl = canvas.getContext("webgl2");
// ...
gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, form);
```

</template>

<template #webgpu>

```js
// ...
device.queue.drawElementImageToTexture({ source: form }, { texture });
```

</template>

</ApiGrid>

---
clicks: 3
---

<CodeWall>

<template #canvas-2d>

```js
const ctx = canvas.getContext("2d");

const width = form.offsetWidth;
const height = form.offsetHeight;
canvas.width = width;
canvas.height = height;
ctx.drawElementImage(form, 0, 0, width, height);
```

</template>

<template #webgl>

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

</template>

<template #webgpu>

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

</template>

</CodeWall>

---
title: "HTML-in-Canvas 2/3"
subtitle: "Texture + rendu"
---

<CanvasDemo>

```ts
const canvas = document.querySelector("canvas");
const form = canvas.querySelector("form");

// draw with Canvas 2D / WebGL / WebGPU
```

</CanvasDemo>


---
title: "HTML-in-Canvas 2/3"
subtitle: "Texture + rendu"
---

<CanvasDemo listen count>

````md magic-move
```js
const canvas = document.querySelector("canvas");
const form = canvas.querySelector("form");

canvas.addEventListener("paint", () => {
  // draw with Canvas 2D / WebGL / WebGPU
});
```

```js
const canvas = document.querySelector("canvas");
const form = canvas.querySelector("form");

canvas.addEventListener("paint", () => {
  // draw with Canvas 2D / WebGL / WebGPU
});

canvas.requestPaint();
```
````

</CanvasDemo>



---
layout: default
title: "HTML-in-Canvas 3/3"
---

<Form3DRay :updateGeometry="false" />

---
layout: default
clicks: 3
title: "HTML-in-Canvas 3/3"
subtitle: "Géométrie"
---

<div class="geom-grid">

<ApiGrid>


<template #canvas-2d>

```js
// The draw call carries the geometry: nothing else to do.
ctx.drawElementImage(form, x, y, width, height);
```

</template>

<template #webgl>

```js
const mvpMatrix = new DOMMatrix()
  .translate(...)
  .rotate(...)
  .scale(...)
  .multiply(...);

canvas.updateElementGeometry(form, { canvasTransform: mvpMatrix });
```

</template>

<template #webgpu>

```js
// Idem WebGL
```

</template>

</ApiGrid>

</div>

<style>
.geom-grid :deep(.code-panel) {
  --slidev-code-font-size: 1.8rem;
}
</style>


---
layout: default
title: "HTML-in-Canvas 3/3"
subtitle: "Géométrie"
disabled: true
---

<CodePanel>

```js
canvas.addEventListener("paint", () => {
  // 1. calculer la matrice de transformation
  
  // 2. dessiner avec Canvas 2D / WebGL / WebGPU

  // 3. si besoin : mettre à jour la géométrie de l'élément
});
```

</CodePanel>


---
layout: default
title: "HTML-in-Canvas 3/3"
subtitle: "Géométrie"
---

<Form3DRay />

---
layout: default
title: "Le Grand Test"
---

<FormDecomposition src="/duck.obj" />


---
layout: default
title: "Le Grand Test"
---

<ModelTurntable src="/duck.obj" form />
