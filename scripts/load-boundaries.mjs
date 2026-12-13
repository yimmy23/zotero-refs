// Use the real bundled engine in the isolated parser test harnesses.
import { Buffer } from "node:buffer";
import { buildSync } from "esbuild";
import { fileURLToPath, URL } from "node:url";
const { outputFiles } = buildSync({
  entryPoints: [
    fileURLToPath(new URL("../src/pdf/boundaryEngine.ts", import.meta.url)),
  ],
  bundle: true,
  write: false,
  format: "esm",
  target: "es2022",
});
export const boundaries = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
