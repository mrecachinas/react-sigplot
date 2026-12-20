export {};

if (typeof window !== 'undefined') {
  await import('vitest-canvas-mock');

  // sigplot sizes fonts by growing them until measureText('M').width reaches a
  // target, but the canvas mock always reports a width of 0, so that loop never
  // ends. Report a width proportional to the current font size instead.
  const patched = new WeakSet<object>();
  const getContext = HTMLCanvasElement.prototype.getContext;

  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    ...args: Parameters<typeof getContext>
  ) {
    const ctx = getContext.apply(this, args);
    if (ctx instanceof CanvasRenderingContext2D && !patched.has(ctx)) {
      patched.add(ctx);
      const measureText = ctx.measureText.bind(ctx);
      ctx.measureText = (text: string) => {
        const px = Number.parseFloat(
          /(\d*\.?\d+)px/.exec(ctx.font)?.[1] ?? '10',
        );
        return { ...measureText(text), width: px * 0.6 * (text.length || 1) };
      };
    }
    return ctx;
  } as typeof getContext;
}
