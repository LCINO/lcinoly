// Puts the WordPress plugin where the site serves it: /downloads/lcinoly-links.zip
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import JSZip from "jszip";

const root = new URL("../", import.meta.url);
const zip = new JSZip();
zip.file(
  "lcinoly-links/lcinoly-links.php",
  readFileSync(new URL("wordpress-plugin/lcinoly-links/lcinoly-links.php", root)),
);
mkdirSync(new URL("public/downloads/", root), { recursive: true });
writeFileSync(
  new URL("public/downloads/lcinoly-links.zip", root),
  await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
);
