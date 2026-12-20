<img src="assets/banner.png" width="1280" alt="oh-my- followed by the T3 Code icon. Give the agent a goal. Get back reviewed work. A metro line climbs through Research, Plan, Build, Fix, and Merged. A delegate line goes from Build up to Review and back into Fix, and a loop at Fix goes out to Verify.">

# oh-my-t3

[![npm](https://img.shields.io/npm/v/oh-my-t3)](https://www.npmjs.com/package/oh-my-t3) [![CI](https://github.com/gabimoncha/oh-my-t3/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gabimoncha/oh-my-t3/actions/workflows/ci.yml)

[Website](https://omt3.dev) · [Install](#install) · [Docs](docs/README.md)

oh-my-t3 adds plans, roles, task briefs, and review loops to the agents that you run in [T3 Code](https://t3.codes). You give the agent a goal, such as `$omt-ulw add OAuth to the API`. The agent reads the code, asks you its open questions, plans, and builds the change in its own thread. Then a T3 workflow runs an agent from the other model family that reviews the change, and another agent that runs every check.

## Names

| Name | What it is |
| --- | --- |
| `oh-my-t3` | The project, GitHub repository, and primary npm package. Install it with `npm i -g oh-my-t3` or run it with `npx oh-my-t3`. |
| `oh-my-t3code` | The previous project name and a deprecated npm package. `omt update` moves an install of it to `oh-my-t3`, and a later release stops publishing it. |
| `omt` | The command that every install gives you. |
| `omt3` | The same npm package under a short name, for one-shot runs: `npx omt3` or `bunx omt3`. Another project owns the npm name `omt`, so `npx omt` runs that project. |
| `omt-ulw`, `omt-plan`, and the other `omt-*` names | The skills that the agent runs. |

## Install

Install the `omt` command with one of these commands:

```sh
npm i -g oh-my-t3                           # needs Node 22 or later
mise use -g github:gabimoncha/oh-my-t3      # release binary, needs no Node
```

To check the install, run `omt --version`. If your shell does not activate mise, run `mise exec -- omt --version`.

By default, mise skips a release in its first 24 hours (the `minimum_release_age` setting). To install a new release at once, pin its version, such as `github:gabimoncha/oh-my-t3@0.1.0`.

To run omt once with no install, use `npx oh-my-t3` or `bunx oh-my-t3`. The alias `omt3` also works:

```sh
npx oh-my-t3 --version
bunx oh-my-t3 --version
```

Then turn on **Settings → Labs → Workflows** in T3, and install omt into your project. The first `omt install` copies the T3 workflow file, which every project needs:

```sh
omt install
cd /path/to/your-project
omt install --project
omt doctor --project
```

The install lists the files that it will write and asks before it writes them. It hides the project files from git. It also checks which harnesses you can run, Claude Code and Codex. When one is missing, the new config gets a `"harnesses"` key that skips the models of the missing harness. `doctor` must print no `FAIL` line.

Restart the T3 agent sessions of the project. A running session does not load new skills.

The [install guide](docs/install.md) shows the other channels (pnpm, Bun, dev dependency, and an install for all projects), the files that each install writes, and the uninstall.

To let your coding agent do the install, paste this prompt into Codex or Claude Code in your project:

```text
Install oh-my-t3 (omt) for this project. Follow
https://github.com/gabimoncha/oh-my-t3/blob/main/docs/agents/quickstart.md
step by step, run the check at the end of each step, and tell me what to restart.
```

## Who it is for

Use omt if you use T3 Code and want an agent to plan and finish work that has several steps. With both Claude Code and Codex, a model of one family reviews the work of the other family. You can read the plan in `.omt3/`, and each child task in T3.

Do not use omt in these cases:

- You do not use T3 Code. The skills start child tasks with the T3 `delegate_task` tool, and only a T3 thread has that tool.
- You want a quick edit with no plan and no review. omt runs its full flow for small tasks too: a plan, one review task, and one qa task.
- You want a hosted service or a scheduler that runs in the background. omt has neither.

## Requirements

- The latest [T3 Code](https://t3.codes) release. omt is tested only on the latest release.
- Claude Code, Codex, or both, enabled in T3 under **Settings** > **Providers**. Design and UI tasks can run with either provider.
- git.
- Node 22 or later for the npm package. Use a patched supported release: 22.23.4 or 24.22.1 LTS. The release binary needs neither Node nor Bun.

[Bun 1.4.4](https://bun.com/blog/bun-v1.4.4) blocks the compromised emSign intermediate keys. Rebuild release binaries with this version to include the fix.

## First run

In a T3 thread, type:

```text
$omt-ulw add rate limiting to the public API
```

T3 changes `$omt-ulw` to the syntax of each provider, such as `/omt-ulw` in Claude Code.

The agent reads the code, asks its open questions in one batch, writes a plan in `.omt3/plans/`, and builds the units itself. Then a model from the other family reviews the whole change and fixes small findings, and a qa task runs every check and device flow. In the default `normal` profile, the reviewer of a large run is the oracle, and it reviews again after each round of fixes.

After an install for all projects, run `omt init` in the project first.

If you do not know what to do next, or you want to change the setup, type `$omt-setup`.

## Skills

| Skill | Use it when |
| --- | --- |
| `omt-ulw` | You want a task built, fixed, or shipped from start to end. The main thread builds, and one review task and one qa task check the work. |
| `omt-plan` | You want a reviewed plan before any code changes. For a vague goal, it first finds the edge cases and open questions. |
| `omt-design` | You want designs or mockups before UI work. |
| `omt-code-review` | You want a review of uncommitted changes, a branch, a commit, or a pull request. It replaces `omt-review`. |
| `omt-setup` | You want to know what omt can do, which skill to use, or what to do next, or you want omt set up, configured, or updated: the harnesses, the defaults, models, roles, or profiles. It asks before each write. |
| `omt-climb` | You want a score raised to a target in rounds: an eval, a benchmark, or the look of a UI that judges score blind. |

The agent can start each skill itself, except `omt-climb`, which you start by name. For a question with no change, ask it in the thread: T3 answers it, or sends it to a `research` child.

`omt-grill`, `omt-help`, `omt-loop`, `omt-research`, `omt-show`, `omt-swarm`, and the `omt` router were removed. `omt-plan` runs the stress test of `omt-grill`, and `omt-setup` answers the questions of `omt-help` and lists the workflows. `omt install` and `omt update` remove the old folders. The `omt` folder stays, without a workflow, because it holds the references that the other skills share.

omt needs T3 Workflows. Turn on **Settings → Labs → Workflows** in T3. The review and QA steps of `omt-ulw`, the reviewers of `omt-code-review`, and every round of `omt-climb` run only as durable T3 workflows. `omt install` copies the workflow file into `~/.t3/workflows`, also when you run it once with `npx oh-my-t3 install`. `omt doctor` fails its `workflows` line until the file is in place and Workflows is on. Without Workflows, these skills stop and say how to turn it on. See [Run the review and QA steps as T3 workflows](docs/workflows.md#run-the-review-and-qa-steps-as-t3-workflows).

A plan stays in `.omt3/` after context compaction and across sessions, so one plan can run for days. A profile in `.omt3/config.jsonc` can change the models, the checks, and the limits. See [Configure roles and profiles](docs/configuration.md), or ask `$omt-setup` to make the change.

## Worktree setup

A new T3 worktree has no `node_modules`. `omt worktree setup` writes a T3 setup script that installs the dependencies before the agent starts. All worktrees share one global package store.

```sh
omt worktree check
omt worktree setup --dry-run
omt worktree setup
```

The setup works with Bun and pnpm, and never overwrites a file. Commit the new files on the branch that new worktrees start from. Then import `Setup` from `t3.json` in T3 **Project Settings**. The [install guide](docs/install.md#set-up-new-worktrees) has the details.

## How it works

omt has two parts. The skills tell the agent how to plan, build, review, and test. The `omt` CLI does the steps that must give the same result each time: it merges the config, picks a model for each role, writes the task briefs, and commits only the files that a run changed. The CLI has no runtime dependencies and sends no telemetry. It contacts the npm registry only when you run `omt update`, or once a day in `omt install` and `omt doctor`, unless you set `"update": "off"` in the user config or set `CI` or `NO_UPDATE_NOTIFIER`. `omt update` runs the package manager or mise command of the channel that installed omt.
T3 gives each agent session tools to start, check, and cancel child tasks on any provider and model. Each child task is a T3 thread, so you can watch it in T3. T3 tracks each child task and wakes the thread when one ends. omt adds roles, model routing, briefs, and review loops. It does not change T3.

Each role, such as `execute` or `review`, has an ordered list of models. If T3 refuses the first model, the agent uses the next one. When both families are available, the reviewer comes from the family that the main thread does not use. `omt roles` shows the model of each role.

The [walkthrough](docs/walkthrough.md) follows two real runs on this repository, from before the main thread built the units itself. One run had 4 units and used 29 child tasks in 2 hours 20 minutes. The other had 10 units and used 128 child tasks over 5 days.

## Glossary

- Main thread: the T3 thread that runs an omt skill. It writes the plan, builds the units, starts the child tasks, and reads their results.
- Unit: one part of the plan, with a file scope, a done condition, and a verify command. The main thread builds most units itself.
- Brief: the full task text that a child task gets.
- Profile: a named set of workflow switches, limits, and role changes. The built-in profiles are `normal` and `prototype`.
- Oracle: a review of the whole change from the other model family, before it counts as done.
- LIGHT and HEAVY: the two run sizes. A LIGHT run has one or two units in one area of code. Every other run is HEAVY and gets a reviewed plan.

## Limits

- The config format and the CLI output can change.
- A run has no task budget, and omt sets no limit on parallel child tasks.
- Child tasks share the checkout of the parent thread. A unit that an `execute` task builds runs in parallel only when its files do not overlap other edits.
- If you use Codex child tasks, [set the Codex unload delay](docs/install.md#set-the-codex-unload-delay). Codex 0.163.0 keeps each finished child loaded for 30 minutes by default.

## Docs

- [Install guide](docs/install.md)
- [Release guide](docs/releasing.md)
- [Configure roles and profiles](docs/configuration.md)
- [How the workflows run](docs/workflows.md)
- [Commands](docs/commands.md)
- [Docs index](docs/README.md): the spec, the design notes, and the research notes.

## Credits

oh-my-t3 uses ideas from [oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent) (fallback chains, the ultrawork loop, plan reviews), [oh-my-pi](https://github.com/can1357/oh-my-pi) (model roles and the review recipe), and [T3 Code](https://github.com/pingdotgg/t3code) (orchestrator v2, which runs the child tasks). The license of oh-my-openagent does not allow copies of its code or prompts, so oh-my-t3 copies neither.

## License

MIT + NO CLAUDE License (MITNC-1.0). See [LICENSE](LICENSE).
