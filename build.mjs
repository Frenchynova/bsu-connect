import { build } from 'esbuild';

// One stylesheet keeps the cascade in order without a separate download per screen.
// Dynamic React imports still load on demand through ES module splitting (esbuild, n.d.).
const options = { bundle: true, minify: true, format: 'esm', logLevel: 'info' };
await Promise.all([
  build({
    ...options,
    entryPoints: ['src/main.jsx', 'src/app.css'],
    outdir: 'public',
    entryNames: 'app',
    chunkNames: 'chunks/[name]-[hash]',
    splitting: true,
    external: ['/pass-motion.js', '/images/*', '/fonts/*']
  }),
  build({ ...options, entryPoints: ['src/passMotion.js'], outfile: 'public/pass-motion.js' }),
]);
