import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "bun:test";
import type { BriefJsonOutput, RouteOutput } from "../src/types.ts";
import { childEnv, CLI_PATH, gitEnv, gitRepo, PACKAGE_ROOT, spawnOmt, tempDir } from "./helpers.ts";
import { contentTree } from "./install/fixture.ts";

const PACKAGE_VERSION = (JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8")) as { version: string }).version;

function omtEntries(dir: string): string[] {
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.startsWith("omt")) : [];
}

test("end to end: install, use every command in a project, then uninstall", () => {
  const root = tempDir("omt-e2e-");
  const env = childEnv(root);
  const home = env.HOME as string;
  const project = join(root, "project");
  mkdirSync(home, { recursive: true });
  mkdirSync(join(project, ".git"), { recursive: true });

  const omt = (args: string[], input = "") => spawnOmt(args, { root, cwd: project, env, input });
  const ok = (args: string[], input = "") => {
    const result = omt(args, input);
    assert.equal(result.code, 0, `omt ${args.join(" ")}\n${result.stdout}\n${result.stderr}`);
    return result.stdout;
  };

  assert.match(ok(["install", "--yes"]), /^Applied \d+ changes\.$/m);
  assert.deepEqual(omtEntries(join(home, ".agents", "skills")).sort(), [
    "omt",
    "omt-climb",
    "omt-code-review",
    "omt-design",
    "omt-plan",
    "omt-setup",
    "omt-ulw",
  ]);

  const doctor = ok(["doctor"]);
  assert.match(doctor, /^PASS  skills  /m);
  assert.match(doctor, /^PASS  links   /m);

  assert.match(ok(["roles"]), /^execute\s+unverified\s+/m);

  const route = JSON.parse(ok(["route", "execute"])) as RouteOutput;
  assert.equal(route.status, "unverified");
  assert.equal(route.delegateTask?.role, "implementation");

  assert.match(ok(["init"]), /^create .*\.omt3[/\\]config\.jsonc$/m);
  assert.match(ok(["plan", "new", "demo"]), /demo\.md$/m);
  assert.match(ok(["plan", "status", "demo"]), /^next: U1 /m);
  assert.match(ok(["profile", "list"]), /^normal\s+/m);
  const profile = JSON.parse(ok(["profile", "show", "--plan", "demo", "--json"]));
  assert.equal(profile.profile, "normal");
  assert.equal(profile.source, "default");
  assert.equal(profile.workflow.build.review, "every-round");
  assert.equal(Object.hasOwn(profile.workflow.build, "verify"), false);

  const brief = JSON.parse(ok(["brief", "execute", "--task", "x", "--plan", "demo", "--unit", "U1", "--json"])) as BriefJsonOutput;
  assert.equal(brief.delegateTask.clientRequestId, "omt:demo:U1:execute:r1:a1");
  assert.equal(brief.delegateTask.title, "execute U1: x");
  assert.equal(brief.delegateTask.mode, "async");

  assert.match(ok(["uninstall", "--yes"]), /^Removed \d+ paths\.$/m);
  assert.deepEqual(omtEntries(join(home, ".agents", "skills")), []);
  assert.deepEqual(omtEntries(join(home, ".claude", "skills")), []);
});

test("end to end: the shared grills path works from a worktree, and plan-review routes against each family", () => {
  const p = gitProject({ "README.md": "demo\n" });

  assert.match(p.omt("init"), /^create .*\.omt3[/\\]config\.jsonc$/m);
  assert.ok(readFileSync(join(p.project, ".omt3", ".gitignore"), "utf8").split("\n").includes("grills/"));
  const sharedPath = `${join(realpathSync(p.project), ".omt3", "grills")}\n`;
  assert.equal(p.omt("paths", "--grills"), sharedPath);

  const worktree = join(p.project, "..", "grill-worktree");
  p.git(["worktree", "add", "-q", "-b", "grill-session", worktree]);
  const paths = spawnOmt(["paths", "--grills"], { root: p.project, cwd: worktree, env: p.env });
  assert.equal(paths.code, 0, paths.stderr);
  assert.equal(paths.stdout, sharedPath);

  for (const [against, provider, model] of [
    ["codex", "claudeAgent", "claude-fable-5-2"],
    ["claudeAgent", "codex", "gpt-6.2-astra"],
  ] as const) {
    const brief = JSON.parse(p.omt("brief", "plan-review", "--task", "Review this plan.", "--against", against, "--json")) as BriefJsonOutput;
    assert.equal(brief.delegateTask.target.providerInstanceId, provider);
    assert.equal(brief.delegateTask.target.model, model);
  }
});

// A committed git repository in a temp root, with an omt runner whose HOME and git config point into the root.
function gitProject(files: Record<string, string>) {
  const root = tempDir("omt-e2e-project-");
  const env = gitEnv(root);
  const project = join(root, "project");
  mkdirSync(env.HOME as string, { recursive: true });
  const git = gitRepo(root, project, files);
  const run = (command: string, args: string[]) => {
    const result = spawnSync(command, args, { cwd: project, env, encoding: "utf8" });
    assert.equal(result.status, 0, `${command} ${args.join(" ")}\n${result.stdout}\n${result.stderr}`);
    return result.stdout;
  };
  const omt = (...args: string[]) => {
    const result = spawnOmt(args, { root, cwd: project, env });
    assert.equal(result.code, 0, `${process.execPath} ${[CLI_PATH, ...args].join(" ")}\n${result.stdout}\n${result.stderr}`);
    return result.stdout;
  };
  const status = () => git(["status", "--porcelain", "--untracked-files=all", "--ignored"]);
  return { env, project, run, git, omt, status };
}

for (const [label, files] of [
  ["a tracked .omt3/plans/x.md", { "README.md": "demo\n", ".omt3/plans/x.md": "# x\n" }],
  ["no .omt3 and no .claude", { "README.md": "demo\n" }],
] as const) {
  test(`end to end: install --project with ${label} leaves no trace in git, and uninstall restores the tree`, () => {
    const p = gitProject(files);
    const excludeBefore = readFileSync(join(p.project, ".git", "info", "exclude"), "utf8");
    const treeBefore = Object.keys(contentTree(p.project));

    assert.match(p.omt("install", "--project", "--yes"), /^Applied \d+ changes\.$/m);
    const written = [".agents/skills/omt-ulw", ".claude/skills/omt-ulw", ".omt3/bin/omt", ".omt3/config.jsonc"];
    for (const path of written) {
      assert.ok(existsSync(join(p.project, path)), path);
    }
    assert.equal(p.git(["status", "--porcelain", "--untracked-files=all"]), "");
    assert.equal(p.run(join(p.project, ".omt3", "bin", "omt"), ["--version"]).trim(), PACKAGE_VERSION);
    assert.match(p.run(join(p.project, ".omt3", "bin", "omt"), ["roles"]), /^execute\s+unverified\s+/m);
    assert.deepEqual(omtEntries(join(p.env.HOME as string, ".agents", "skills")), []);

    assert.match(p.omt("uninstall", "--project", "--yes"), /^Removed \d+ paths\.$/m);
    assert.equal(p.status(), "");
    assert.equal(readFileSync(join(p.project, ".git", "info", "exclude"), "utf8"), excludeBefore);
    assert.deepEqual(Object.keys(contentTree(p.project)), treeBefore);
  });
}
