import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
const MAX_JAVASCRIPT_BYTES = 2 * 1024 * 1024;

const files = await walk(DIST_DIR);
const totalBytes = files.reduce((total, file) => total + file.bytes, 0);
// This is the uncompressed deployment, not what one player downloads.
const javascriptBytes = files
  .filter((file) => file.path.endsWith('.js'))
  .reduce((total, file) => total + file.bytes, 0);

console.log(
  `Uncompressed dist: ${formatMiB(totalBytes)} total, ${formatMiB(javascriptBytes)} JavaScript.`,
);

console.log(
  `Limits: ${formatMiB(MAX_TOTAL_BYTES)} total, ${formatMiB(MAX_JAVASCRIPT_BYTES)} JavaScript.`,
);

const failures = [];
if (totalBytes > MAX_TOTAL_BYTES) {
  failures.push(
    `dist is ${formatMiB(totalBytes)}; budget is ${formatMiB(MAX_TOTAL_BYTES)}.`,
  );
}
if (javascriptBytes > MAX_JAVASCRIPT_BYTES) {
  failures.push(
    `JavaScript is ${formatMiB(javascriptBytes)}; budget is ${formatMiB(MAX_JAVASCRIPT_BYTES)}.`,
  );
}
if (failures.length > 0) {
  failures.forEach((failure) => console.error(failure));
  process.exitCode = 1;
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return walk(entryPath);
      }
      const metadata = await stat(entryPath);
      return [{ path: entryPath, bytes: metadata.size }];
    }),
  );
  return nested.flat();
}

function formatMiB(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}
