// Run inside the verification browser before the HTML draws its canvases.
export function observeCanvasText() {
  const contexts = globalThis.CanvasRenderingContext2D?.prototype;
  if (!contexts) return;
  const traces = new WeakMap();
  const measure = contexts.measureText;

  function bounds(ctx, x1, y1, x2, y2) {
    const transform = ctx.getTransform();
    const points = [[x1,y1],[x1,y2],[x2,y1],[x2,y2]]
      .map(([x,y]) => transform.transformPoint({x,y}));
    return {
      left: Math.max(0, Math.min(...points.map(point => point.x))),
      top: Math.max(0, Math.min(...points.map(point => point.y))),
      right: Math.min(ctx.canvas.width, Math.max(...points.map(point => point.x))),
      bottom: Math.min(ctx.canvas.height, Math.max(...points.map(point => point.y))),
    };
  }

  for (const name of ['fillText', 'strokeText']) {
    const draw = contexts[name];
    contexts[name] = function(text, x, y, maxWidth) {
      const output = Reflect.apply(draw, this, arguments);
      text = String(text).trim();
      if (!text || !Number.isFinite(+x) || !Number.isFinite(+y) || this.globalAlpha === 0) return output;
      if (arguments.length > 3 && !(Number(maxWidth) > 0)) return output;
      const metrics = Reflect.apply(measure, this, [String(arguments[0])]);
      const scale = maxWidth === undefined ? 1 : Math.min(1, maxWidth / metrics.width);
      const box = bounds(this, +x - scale * metrics.actualBoundingBoxLeft, +y - metrics.actualBoundingBoxAscent,
        +x + scale * metrics.actualBoundingBoxRight, +y + metrics.actualBoundingBoxDescent);
      if (box.right > box.left && box.bottom > box.top) {
        const entries = traces.get(this.canvas) ?? [];
        if (!entries.some(entry => entry.text === text && Object.keys(box).every(edge => entry.box[edge] === box[edge]))) {
          entries.push({ text, box });
          traces.set(this.canvas, entries);
        }
      }
      return output;
    };
  }

  for (const name of ['clearRect', 'fillRect']) {
    const draw = contexts[name];
    contexts[name] = function(x, y, width, height) {
      const output = Reflect.apply(draw, this, arguments);
      const entries = traces.get(this.canvas);
      if (!entries?.length) return output;
      const transform = this.getTransform();
      if (transform.b !== 0 || transform.c !== 0) return output;
      const opaqueFill = this.globalAlpha === 1 && this.globalCompositeOperation === 'source-over' &&
        typeof this.fillStyle === 'string' && /^(#[0-9a-f]{6}$|rgb\()/i.test(this.fillStyle);
      if (name === 'clearRect' || opaqueFill) {
        const clear = bounds(this, +x, +y, +x + +width, +y + +height);
        traces.set(this.canvas, entries.filter(({ box }) => clear.left > box.left || clear.right < box.right ||
          clear.top > box.top || clear.bottom < box.bottom));
      }
      return output;
    };
  }

  for (const axis of ['width', 'height']) {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, axis);
    Object.defineProperty(HTMLCanvasElement.prototype, axis, {
      ...descriptor,
      set(value) {
        Reflect.apply(descriptor.set, this, [value]);
        traces.delete(this);
      },
    });
  }

  globalThis.layoutCheckCanvasText = canvas => {
    const entries = traces.get(canvas) ?? [];
    const findings = [];
    for (const [index, a] of entries.entries()) {
      for (const b of entries.slice(index + 1)) {
        const width = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const height = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        const area = ({ box }) => (box.right - box.left) * (box.bottom - box.top);
        if (width >= 2 && height >= 2 && width * height >= Math.min(area(a), area(b)) * 0.12) {
          findings.push({ left: a.text, right: b.text });
        }
      }
    }
    return findings;
  };
}
