// Compares a new set of screenshots with the goldens and writes a report.
//
//   node compare.mjs <goldens folder> <current folder> <report folder>
//
// For each screen it reports new, removed, changed or unchanged. Each changed
// screen gets one image in <report>/changed/: golden, new, and the
// differences in red, side by side. The report is report.md (for people) and
// report.json (for scripts). It exits 0 either way; the workflow decides
// whether differences fail the check.
//
// MAX_DIFF_PIXELS (default 100) is how many pixels may differ before a screen
// counts as changed.
import fs from "node:fs";
import path from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const [baseDir, curDir, reportDir] = process.argv.slice(2).map((p) => p && path.resolve(p));
if (!baseDir || !curDir || !reportDir) {
  console.error("Usage: node compare.mjs <goldens folder> <current folder> <report folder>");
  process.exit(2);
}
const MAX_DIFF_PIXELS = Number(process.env.MAX_DIFF_PIXELS ?? 100);
const GAP = 24;

const pngs = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".png")).sort() : [];
const read = (file) => PNG.sync.read(fs.readFileSync(file));

fs.rmSync(reportDir, { recursive: true, force: true });
fs.mkdirSync(path.join(reportDir, "changed"), { recursive: true });

const base = new Set(pngs(baseDir));
const cur = new Set(pngs(curDir));
const hasBaseline = base.size > 0;
const result = { changed: [], added: [], removed: [], unchanged: [] };

// Pads an image onto a white canvas of the given size.
const pad = (img, width, height) => {
  if (img.width === width && img.height === height) return img;
  const out = new PNG({ width, height });
  out.data.fill(255);
  PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
  return out;
};

for (const name of [...new Set([...base, ...cur])].sort()) {
  const screen = name.replace(/\.png$/, "");
  if (!cur.has(name)) {
    result.removed.push(screen);
    continue;
  }
  if (!base.has(name)) {
    result.added.push(screen);
    continue;
  }
  const a = read(path.join(baseDir, name));
  const b = read(path.join(curDir, name));
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  const before = pad(a, width, height);
  const after = pad(b, width, height);
  const diff = new PNG({ width, height });
  const pixels = pixelmatch(before.data, after.data, diff.data, width, height, { threshold: 0.1 });
  const sizeChanged = a.width !== b.width || a.height !== b.height;
  if (pixels <= MAX_DIFF_PIXELS && !sizeChanged) {
    result.unchanged.push(screen);
    continue;
  }
  result.changed.push({
    screen,
    pixels,
    percent: Number(((100 * pixels) / (width * height)).toFixed(2)),
    sizeChanged,
  });
  // Golden | new | differences, side by side.
  const sheet = new PNG({ width: width * 3 + GAP * 2, height });
  sheet.data.fill(255);
  PNG.bitblt(before, sheet, 0, 0, width, height, 0, 0);
  PNG.bitblt(after, sheet, 0, 0, width, height, width + GAP, 0);
  PNG.bitblt(diff, sheet, 0, 0, width, height, (width + GAP) * 2, 0);
  fs.writeFileSync(path.join(reportDir, "changed", name), PNG.sync.write(sheet));
}

// The report people read, in the job summary and the PR comment.
const lines = [];
const total = cur.size;
if (!hasBaseline) {
  lines.push(`There are no goldens yet, so all ${total} screens are new.`);
} else if (!result.changed.length && !result.added.length && !result.removed.length) {
  lines.push(`All ${total} screens match the goldens.`);
} else {
  const parts = [];
  if (result.changed.length) parts.push(`${result.changed.length} changed`);
  if (result.added.length) parts.push(`${result.added.length} new`);
  if (result.removed.length) parts.push(`${result.removed.length} removed`);
  lines.push(`Compared with the goldens: ${parts.join(", ")}, ${result.unchanged.length} unchanged.`);
}
if (hasBaseline && result.changed.length) {
  lines.push("", "| Changed screen | Pixels changed |", "| --- | --- |");
  for (const c of result.changed) {
    lines.push(`| ${c.screen} | ${c.percent}%${c.sizeChanged ? " (size changed)" : ""} |`);
  }
}
if (hasBaseline && result.added.length) lines.push("", `New screens: ${result.added.join(", ")}`);
if (result.removed.length) lines.push("", `Removed screens: ${result.removed.join(", ")}`);
if (result.changed.length) {
  lines.push("", "Each changed screen is in the run's artifact under report/changed/, shown as golden, new and differences.");
}
fs.writeFileSync(path.join(reportDir, "report.md"), lines.join("\n") + "\n");
fs.writeFileSync(path.join(reportDir, "report.json"), JSON.stringify(result, null, 2) + "\n");
console.log(lines.join("\n"));
