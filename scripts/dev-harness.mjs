import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { context } from "esbuild";

const root = process.cwd();
const host = "127.0.0.1";
const port = Number(process.env.PORT ?? 4173);
const outfile = path.join(root, "dev-dist", "harness.js");

const buildContext = await context({
  entryPoints: [path.join(root, "dev", "harness.ts")],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: "es2020",
  sourcemap: "inline",
  outfile,
  logLevel: "info"
});

await buildContext.rebuild();
await buildContext.watch();

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url ?? "/", `http://${host}:${port}`);
    const pathname = requestUrl.pathname;

    if (pathname === "/" || pathname === "/harness.html") {
      const content = await readFile(path.join(root, "dev", "harness.html"));
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      });
      response.end(content);
      return;
    }

    if (pathname === "/harness.js") {
      const content = await readFile(outfile);
      response.writeHead(200, {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "no-store"
      });
      response.end(content);
      return;
    }

    if (pathname === "/styles.css") {
      const content = await readFile(path.join(root, "styles.css"));
      response.writeHead(200, {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "no-store"
      });
      response.end(content);
      return;
    }

    if (pathname === "/favicon.ico") {
      response.writeHead(204);
      response.end();
      return;
    }

    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  } catch (error) {
    console.error("Harness request failed", error);
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Harness request failed");
  }
});

server.listen(port, host, () => {
  console.log(`MermaidBox harness: http://${host}:${port}/`);
});

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  await buildContext.dispose();
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

process.on("SIGINT", () => {
  void shutdown().finally(() => process.exit(0));
});

process.on("SIGTERM", () => {
  void shutdown().finally(() => process.exit(0));
});