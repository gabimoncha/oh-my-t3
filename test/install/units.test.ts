import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "bun:test";
import assert from "node:assert/strict";
import { isManagedCommand, parseSettings, withoutHook } from "../../src/install/claudeHook.ts";
import { mergeManifest } from "../../src/install/manifest.ts";
import type { Manifest } from "../../src/install/manifest.ts";
import { classifySkill, listBundledSkills, writeMarker } from "../../src/install/skills.ts";
import { hashDir } from "../../src/util/fs.ts";
import { tempDir } from "../helpers.ts";

test("withoutHook removes only the omt entry and keeps unrelated entries", () => {
  const settings = {
    hooks: {
      UserPromptSubmit: [{ matcher: "", hooks: [{ type: "command", command: "echo a" }] }],
      Stop: [{ hooks: [{ type: "command", command: "echo stop" }] }],
    },
  };
  const withOmt = structuredClone(settings);
  withOmt.hooks.UserPromptSubmit.push({ matcher: "", hooks: [{ type: "command", command: "x # oh-my-t3code" }] });
  assert.ok(isManagedCommand("x # oh-my-t3code"));
  assert.ok(!isManagedCommand("echo hi"));
  assert.deepEqual(withoutHook(withOmt), settings);
  assert.equal(withOmt.hooks.UserPromptSubmit.length, 2, "the input is not mutated");
  assert.deepEqual(withoutHook({ hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "z # oh-my-t3code" }] }] } }), {});

  const shared = { hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo a" }, { type: "command", command: "z # oh-my-t3code" }] }] } };
  assert.deepEqual(withoutHook(shared), { hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo a" }] }] } });
});

test("parseSettings rejects settings with the wrong shape", () => {
  assert.deepEqual(parseSettings(undefined, "s"), {});
  assert.throws(() => parseSettings("[]", "s"), /does not hold a JSON object/);
  assert.throws(() => parseSettings('{"hooks": []}', "s"), /"hooks" in s is not an object/);
  assert.throws(() => parseSettings('{"hooks": {"UserPromptSubmit": {}}}', "s"), /is not an array/);
});

test("classifySkill covers create, unchanged, update, and each conflict", async () => {
  const root = tempDir();
  const source = join(root, "source");
  const target = join(root, "target");
  mkdirSync(source);
  writeFileSync(join(source, "SKILL.md"), "v1\n");
  assert.equal((await classifySkill(source, target)).action, "create");

  writeFileSync(join(root, "file"), "x");
  assert.deepEqual(await classifySkill(source, join(root, "file")), {
    action: "conflict",
    sourceHash: await hashDir(source),
    reason: "exists and is not a directory",
  });

  mkdirSync(target);
  writeFileSync(join(target, "SKILL.md"), "v1\n");
  assert.equal((await classifySkill(source, target)).reason, "exists and is not managed by omt");
  writeFileSync(join(target, ".omt-managed.json"), "{ broken");
  assert.equal((await classifySkill(source, target)).reason, "has an invalid omt marker");

  const marker = { package: "oh-my-t3code", version: "0.1.0", skill: "s", hash: await hashDir(target) };
  await writeMarker(target, marker);
  assert.equal((await classifySkill(source, target)).action, "unchanged");
  writeFileSync(join(source, "SKILL.md"), "v2\n");
  assert.equal((await classifySkill(source, target)).action, "update");
  writeFileSync(join(target, "SKILL.md"), "edited\n");
  assert.equal((await classifySkill(source, target)).reason, "locally modified");
});

test("listBundledSkills returns sorted directories that hold SKILL.md", async () => {
  const root = tempDir();
  for (const name of ["zeta", "alpha", "empty"]) mkdirSync(join(root, "skills", name), { recursive: true });
  writeFileSync(join(root, "skills", "zeta", "SKILL.md"), "z");
  writeFileSync(join(root, "skills", "alpha", "SKILL.md"), "a");
  writeFileSync(join(root, "skills", "file.md"), "f");
  assert.deepEqual(
    (await listBundledSkills(root)).map((skill) => skill.name),
    ["alpha", "zeta"],
  );
  assert.deepEqual(await listBundledSkills(join(root, "missing")), []);
});

test("mergeManifest unions entries and keeps config.created", () => {
  const base: Manifest = {
    package: "oh-my-t3code",
    version: "0.1.0",
    installedAt: "a",
    skillsRoot: "/s",
    skills: ["omt", "omt-ulw"],
    links: [{ path: "/c/omt", target: "../s/omt" }],
    config: { path: "/cfg", created: true },
    hooks: [{ kind: "claude-user-prompt-submit", settingsPath: "/set", command: "old" }],
    backups: ["/b1"],
  };
  const merged = mergeManifest(base, {
    ...base,
    installedAt: "b",
    skills: ["omt", "omt-plan"],
    links: [{ path: "/g/omt", target: "../s/omt" }],
    config: { path: "/cfg", created: false },
    hooks: [{ kind: "claude-user-prompt-submit", settingsPath: "/set", command: "new" }],
    backups: ["/b2"],
  });
  assert.equal(merged.installedAt, "b");
  assert.deepEqual(merged.skills, ["omt", "omt-plan", "omt-ulw"]);
  assert.deepEqual(merged.links.map((link) => link.path), ["/c/omt", "/g/omt"]);
  assert.deepEqual(merged.config, { path: "/cfg", created: true });
  assert.deepEqual(merged.hooks.map((hook) => hook.command), ["new"]);
  assert.deepEqual(merged.backups, ["/b1", "/b2"]);
});
