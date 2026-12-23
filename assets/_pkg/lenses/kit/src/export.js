// Exporting a lens as one file: the kit, the data, the texts and the lens's own scripts are embedded into the HTML.
// Such a file can be sent to a person without the base: it opens from disk.
import fs from "node:fs";
import path from "node:path";
import { renderOutputs, lensHeader, OUT_DIR } from "./build.js";

const inlineSafe = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1");

export function exportLens(root, lensRel, outFile) {
  const abs = path.resolve(root, lensRel);
  const html = fs.readFileSync(abs, "utf8");
  if (!lensHeader(html)) throw new Error(`${lensRel}: this is not a lens (no YAML with type: Lens in the first comment)`);
  const { files } = renderOutputs(root);
  const dir = path.dirname(abs);
  const rel = "/" + path.relative(root, abs).split(path.sep).join("/");
  const kitDir = path.join(root, OUT_DIR);
  const fromKit = (src) => {
    const p = path.resolve(dir, src);
    return path.dirname(p) === kitDir ? files[path.basename(p)] : null;
  };
  const local = (src) => {
    if (/^[a-z]+:|^\/\//i.test(src)) return null;
    const k = fromKit(src);
    if (k != null) return k;
    const p = path.resolve(dir, src.split(/[?#]/)[0]);
    return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  };
  let out = html.replace(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi, (tag) => {
    const href = /\bhref=["']([^"']+)["']/i.exec(tag);
    const css = href && local(href[1]);
    return css == null ? tag : `<style>\n${inlineSafe(css)}\n</style>`;
  });
  out = out.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/gi, (tag, a, src) => {
    const js = local(src);
    if (js == null) return tag;
    const extra = path.basename(src) === "data.js" ? `\n<script>\n${inlineSafe(files["bodies.js"])}\n</script>` : "";
    return `<script>\n${inlineSafe(js)}\n</script>` + extra;
  });
  // The pictures the lens and its data name by a path from the root of the base ("/assets/icons/x.svg") travel inside
  // as data addresses, so stickers show when the file opens from disk.
  const assets = {};
  for (const m of out.matchAll(/["'](\/?[\w./-]+\.svg)["']/g)) {
    const key = m[1].replace(/^\/+/, "");
    const p = path.resolve(root, key);
    if (assets[key] || !p.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(p)) continue;
    assets[key] = "data:image/svg+xml;base64," + fs.readFileSync(p).toString("base64");
  }
  const assetsJs = Object.keys(assets).length ? `\n<script>window.LENS_ASSETS = ${JSON.stringify(assets)};</script>` : "";
  out = out.replace(/<head>/i, `<head>\n<script>window.LENS_PATH = ${JSON.stringify(rel)}; window.LENS_STANDALONE = true;</script>${assetsJs}`);
  // A lens begins with its YAML comment. A file sent on its own must begin as HTML (artifact viewers refuse or do not
  // start a page whose first bytes are a long comment), so the comment moves to the top of <head>, where the kit still
  // finds it as the first comment of the document.
  const lead = /^\s*(?:<!doctype html>\s*)?(<!--[\s\S]*?-->)\s*(?:<!doctype html>\s*)?/i.exec(out);
  if (lead) out = out.slice(lead[0].length).replace(/<head>/i, `<head>\n${lead[1]}`);
  out = "<!DOCTYPE html>\n" + out.replace(/^\s*<!doctype html>\s*/i, "");
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(outFile, out);
  return { size: Buffer.byteLength(out) };
}
