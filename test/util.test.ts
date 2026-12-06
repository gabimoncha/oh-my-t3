import { chmodSync, mkdirSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "bun:test";
import assert from "node:assert/strict";
import { parseArgs } from "../src/util/args.ts";
import { OmtError } from "../src/util/errors.ts";
import {
  copyDir,
  ensureDir,
  hashDir,
  isSymlink,
  lstatIfExists,
  MANAGED_MARKER,
  pathExists,
  readFileIfExists,
  writeFileAtomic,
} from "../src/util/fs.ts";
import { renderTable } from "../src/util/output.ts";
import { omtExit, tempDir } from "./helpers.ts";

test("writeFileAtomic creates parent directories and leaves no temp file", async () => {
  const root = tempDir();
  const target = join(root, "a", "b", "file.txt");
  await writeFileAtomic(target, "one");
  assert.equal(readFileSync(target, "utf8"), "one");
  await writeFileAtomic(target, "two");
  assert.equal(readFileSync(target, "utf8"), "two");
  assert.deepEqual(readdirSync(join(root, "a", "b")), ["file.txt"]);
});

test("readFileIfExists, pathExists, and isSymlink handle missing paths", async () => {
  const root = tempDir();
  const file = join(root, "f.txt");
  assert.equal(await readFileIfExists(file), undefined);
  assert.equal(await pathExists(file), false);
  assert.equal(await isSymlink(file), false);
  writeFileSync(file, "hi");
  assert.equal(await readFileIfExists(file), "hi");
  assert.equal(await pathExists(file), true);
  assert.equal(await isSymlink(file), false);
  const link = join(root, "link");
  symlinkSync("missing-target", link);
  assert.equal(await pathExists(link), true);
  assert.equal(await isSymlink(link), true);
});

test("lstatIfExists rejects a path under a regular file with ENOTDIR", async () => {
  const root = tempDir();
  const file = join(root, "file");
  writeFileSync(file, "content");
  await assert.rejects(lstatIfExists(join(file, "child")), { code: "ENOTDIR" });
});

test("parseArgs turns a parse error into an OmtError with exit code 2", () => {
  assert.throws(
    () => parseArgs(["--nope"], { json: { type: "boolean" } }),
    (error: unknown) => omtExit(2)(error) && error.code === "usage",
  );
  assert.throws(
    () => parseArgs(["--role"], { role: { type: "string" } }),
    omtExit(2),
  );
});

test("copyDir copies a tree and hashDir ignores the marker file and .DS_Store", async () => {
  const root = tempDir();
  const source = join(root, "skill");
  mkdirSync(join(source, "references"), { recursive: true });
  writeFileSync(join(source, "SKILL.md"), "# skill\n");
  writeFileSync(join(source, "references", "a.md"), "a\n");
  const before = await hashDir(source);
  assert.match(before, /^[0-9a-f]{64}$/);

  const copy = join(root, "out", "skill");
  await copyDir(source, copy);
  assert.equal(readFileSync(join(copy, "references", "a.md"), "utf8"), "a\n");
  assert.equal(await hashDir(copy), before);

  writeFileSync(join(copy, MANAGED_MARKER), "{}\n");
  assert.equal(await hashDir(copy), before);

  writeFileSync(join(copy, ".DS_Store"), "finder\n");
  writeFileSync(join(copy, "references", ".DS_Store"), "finder\n");
  assert.equal(await hashDir(copy), before);

  writeFileSync(join(copy, "references", "a.md"), "changed\n");
  assert.notEqual(await hashDir(copy), before);
});

test("hashDir changes when a file is renamed or added", async () => {
  const root = tempDir();
  const dir = join(root, "d");
  await ensureDir(dir);
  writeFileSync(join(dir, "x.md"), "same");
  const first = await hashDir(dir);
  const renamed = join(root, "e");
  await ensureDir(renamed);
  writeFileSync(join(renamed, "y.md"), "same");
  assert.notEqual(await hashDir(renamed), first);
  writeFileSync(join(dir, "z.md"), "");
  assert.notEqual(await hashDir(dir), first);
});

test("writeFileAtomic keeps the mode of the file it replaces and applies a mode to a new file", async () => {
  const dir = tempDir();
  const path = join(dir, "secret.json");
  writeFileSync(path, "old");
  chmodSync(path, 0o600);
  await writeFileAtomic(path, "new");
  assert.equal(readFileSync(path, "utf8"), "new");
  assert.equal(statSync(path).mode & 0o777, 0o600);
  chmodSync(path, 0o640);
  await writeFileAtomic(path, "newer", { mode: 0o600 });
  assert.equal(statSync(path).mode & 0o777, 0o640);
  const fresh = join(dir, "fresh.json");
  await writeFileAtomic(fresh, "x", { mode: 0o600 });
  assert.equal(statSync(fresh).mode & 0o777, 0o600);
});

test("tables cap cell widths and total output before padding", () => {
  const rows = [["x".repeat(100_000), "first"], ...Array.from({ length: 10_000 }, () => ["short", "next"])];
  const table = renderTable(["ROLE", "STATUS"], rows);
  assert.ok(table.length < 1_001_000);
  assert.match(table, /x{119}…/);
  assert.match(table, /table truncated/);
  assert.ok(table.split("\n").every((line) => line.length < 150));
});
