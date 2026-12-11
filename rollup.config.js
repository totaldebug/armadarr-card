import typescript from '@rollup/plugin-typescript';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terser from '@rollup/plugin-terser';

const dev = Boolean(process.env.ROLLUP_WATCH);

export default {
  input: 'src/armadarr-card.ts',
  output: {
    file: 'dist/armadarr-card.js',
    format: 'es',
    sourcemap: dev,
    inlineDynamicImports: true,
  },
  plugins: [
    resolve(),
    commonjs(),
    typescript({
      tsconfig: './tsconfig.json',
      sourceMap: dev,
      include: ['src/**/*.ts'],
    }),
    !dev && terser(),
  ],
};
