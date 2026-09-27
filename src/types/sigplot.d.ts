// sigplot ships no type declarations. This ambient module only lets the
// compiler resolve the import in src/plot.ts; the public types live there.
declare module 'sigplot' {
  const sigplot: { Plot: unknown; [key: string]: unknown };
  export default sigplot;
}
