import { parseArgs } from "node:util";
import { createGalleryServer } from "./server";

try {
  const { values } = parseArgs({
    options: { project: { type: "string" }, port: { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help || !values.project) {
    console.log("用法：pnpm dev --project <项目目录> [--port 5173]");
    if (!values.help) process.exitCode = 1;
  } else {
    const port = Number(values.port ?? 5173);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("端口应为 1 到 65535 的整数");
    const server = await createGalleryServer(values.project, port);
    await server.listen();
    server.printUrls();
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
