/**
 * Lets Node run our TypeScript files directly, so scripts use the same code as
 * the app without another build tool. Node removes the types by itself. This
 * only teaches it the two import styles that Next.js normally handles.
 */
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const source = new URL("../src/", import.meta.url);
const isFile = (url) => existsSync(url) && statSync(fileURLToPath(url)).isFile();

registerHooks({
  resolve(specifier, context, nextResolve) {
    // A marker that stops browser code importing server files. Nothing to run here.
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };

    const isOurs = specifier.startsWith("@/") || specifier.startsWith(".");
    if (isOurs && context.parentURL?.startsWith("file:") && !context.parentURL.includes("/node_modules/")) {
      const url = specifier.startsWith("@/")
        ? new URL(specifier.slice(2), source)
        : new URL(specifier, context.parentURL);
      const match = [url.href, `${url.href}.ts`].find((href) => isFile(new URL(href)));
      if (match) return nextResolve(match, context);
    }
    return nextResolve(specifier, context);
  },
});
