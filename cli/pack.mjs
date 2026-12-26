// Puts the CLI where the site serves it: /cli/lcinoly-cli.tgz
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL(".", import.meta.url));
const out = fileURLToPath(new URL("../public/cli/", import.meta.url));
mkdirSync(out, { recursive: true });
const name = execFileSync("npm", ["pack", "--silent", "--pack-destination", out], { cwd: cli })
  .toString()
  .trim()
  .split("\n")
  .pop();
renameSync(out + name, out + "lcinoly-cli.tgz");
