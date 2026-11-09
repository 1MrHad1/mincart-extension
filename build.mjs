import * as esbuild from 'esbuild';

const watch = process.argv.includes('--watch');

/** Two entry points: the click handler, and everything injected into the page. */
const options = {
  entryPoints: {
    background: 'src/background.ts',
    content: 'src/content/main.ts',
  },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  sourcemap: watch ? 'inline' : false,
  minify: !watch,
  logLevel: 'info',
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
