import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";

const artifactDir = path.dirname(fileURLToPath(import.meta.url));
const outFile = path.resolve(artifactDir, "../../server-bundle/vercel.mjs");

await esbuild({
  entryPoints: [path.resolve(artifactDir, "src/vercel.ts")],
  outfile: outFile,
  platform: "node",
  format: "esm",
  bundle: true,
  external: ["*.node", "pg-native", "pino-pretty"],
  banner: {
    js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';

globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
    `,
  },
});
