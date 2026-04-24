import { rmSync } from "node:fs";
import path from "node:path";

rmSync(path.resolve(process.cwd(), "node_modules", ".vite"), {
  recursive: true,
  force: true,
});
