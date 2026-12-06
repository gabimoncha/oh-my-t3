# T3 workflows

T3 runs `omt-ulw` steps 8 to 11, `omt-code-review` steps 3 and 5, and every round of `omt-climb` as the durable workflow of the same name, from `omt.ts` in the T3 workflows folder. These steps have no in-thread path, and you start no child for them. You keep the judgment steps.

## Check T3 Workflows

Run `t3 workflow list --json`, and read `$T3CODE_THREAD_ID`. When the command fails or the variable is empty, print one line and stop:

`<skill> needs T3 Workflows: turn it on in T3 Settings → Labs → Workflows, then run <skill> again (<first error line>)`

Done when: the command printed JSON and the variable is set, or the owner has the one line.

## Start a run

1. Write the input JSON to a `mktemp` file. In `plan` mode, pass the JSON in single quotes to `--input` instead.
2. Run `t3 workflow start <workflow> --input "$(cat <file>)" --key <key>`.
3. When step 2 fails, print the one line above and stop. When the error names no workflow `omt-<name>`, add that only `omt install` (a user install) copies the workflow file.
4. Tell the owner the run id. End your turn.

The run's last step sends this thread a message, `omt-<name> workflow run <id> ...`, also when it stops or is cancelled. It can come before T3 saves the result: read `t3 workflow show <id> --json` every few seconds until the run is `completed` with a `result`, or `stopped`, `cancelled`, or `skipped`. After 5 minutes, report it late. For a stopped or cancelled run, give the owner the reason, and ask whether to start a new run. A paused run sends nothing. After a context reset, find the runs with `t3 workflow list --tag <ulw | code-review | climb>`.

Done when: the run started and your turn ended, or the owner has the one line.

## omt-ulw input

Before the run, commit the build with `omt git commit -m "<message>" --plan <slug>`. `base` is the commit before your first build commit of the run. Key: `omt-ulw/<slug>/<head>`.

```json
{
  "project": "<omt paths --root>",
  "plan": "<slug>",
  "round": 1,
  "base": "<commit before the build>",
  "head": "<git rev-parse HEAD>",
  "review": "<oracle | review | off, by step 8>",
  "family": "<your driver>",
  "context": "<objective, done conditions, plan Summary>",
  "scope": ["<scope path>"],
  "checks": ["<each verify command and final check command>"],
  "flows": "<device flows with steps and expected results, or empty>",
  "thread": "<$T3CODE_THREAD_ID>",
  "omt": ["<omt, or the omt paths --shim path when that file exists>"]
}
```

QA holds the one place of the server-wide pool `omt-qa`, so one QA agent runs at a time on this machine. The workflow opens no PR. From round 2, add each earlier finding with your response to the end of `context`.

`result` holds `outcome` (`verified`, `checks-failed`, or `blocked`), `head`, `review` (the verdict, `findings`, and `fixes`), `fixes`, `qa` (the last run), `qaRuns`, and `qaHistory` (every run with its commit). When the message comes, go to `omt-ulw` step 9.

## omt-code-review input

Start it after step 2. Key: `omt-code-review/<slug>/r<round>`.

```json
{
  "project": "<omt paths --root>",
  "checkout": "<git rev-parse --show-toplevel>",
  "slug": "<slug>",
  "round": 1,
  "intent": "<what the change does, and the rule files of a PR>",
  "groups": [{ "unit": "G1", "role": "review", "task": "<diff command, paths, intent>", "against": "" }],
  "oracle": "<your driver, or null>",
  "pr": "<the PR URL, or empty>",
  "profile": "<the run's --profile, or empty>",
  "thread": "<$T3CODE_THREAD_ID>",
  "omt": ["<omt, or the omt paths --shim path when that file exists>"]
}
```

- The small shape is one group with `"unit": "oracle"` and `"role": "oracle"` when `review.oracle` is `on`. Then `oracle` is `null`.
- The large shape has one `review` group per file group, and `oracle` is your driver when `review.oracle` is `on`.
- With `review.families: both`, set each group's `against` and `unit` as step 2 says, and `"strict": true`.
- From round 2, add the earlier findings and your responses to `intent`.
- `pr` makes the PR the run's subject. Without it, the subject is this thread.
- Reviewers run in plan mode and read the change with `git -C <checkout>`, so uncommitted changes count. You run the fix loop of step 6 in this thread.

When the message comes, it holds a short report of the findings. Merge `result.groups` and `result.oracle` by step 4, report by step 6, and offer the fix loop there. The fix review is the next round with one `FIX` group, `"against": "<your driver>"`, and no oracle.

## omt-climb input

Start it after `omt-climb` step 2. Key: `omt-climb/<slug>/<head>/<UTC time of the launch>`, new for each launch.

```json
{
  "project": "<omt paths --root>",
  "checkout": "<git rev-parse --show-toplevel>",
  "slug": "<slug>",
  "head": "<git rev-parse HEAD>",
  "goal": "<objective and its limits, for the change agent>",
  "rubric": "<what the judges score; no target, no round>",
  "categories": ["<category>"],
  "target": 9,
  "direction": "up",
  "maxRounds": 10,
  "plateau": { "rounds": 2, "minGain": 0.2 },
  "judges": [{ "name": "sol", "tier": 1, "against": "", "command": "" }],
  "references": [{ "name": "<reference>", "files": ["<absolute path>"] }],
  "beat": ["<reference>"],
  "gates": ["<command>"],
  "capture": "<command that writes files to $OMT_CLIMB_OUT, or empty>",
  "change": "execute",
  "evidence": "<omt paths --evidence>",
  "thread": "<$T3CODE_THREAD_ID>",
  "omt": ["<omt, or the omt paths --shim path when that file exists>"]
}
```

- A judge with a `command` runs it in each round's checkout and reads the number on its last line. A judge with an empty `command` is the `judge` role, with `--against <against>` when `against` is set.
- Names of judges, references, and categories match `^[a-z0-9][a-z0-9-]{0,31}$`. Empty `categories` gives one category, `overall`.
- Round 1 runs the gates and the capture in `checkout` at `head`, and its capture is the baseline. Each round first checks that its checkout is at its commit with no uncommitted change to a tracked file. Later rounds run them in the change agent's worktree.
- Each round copies the files of `current`, `baseline`, and each reference to `<evidence>/climb-<key>/<label>-<k>.<ext>` under a random key and shuffled letter labels. The baseline score corrects each judge's drift.
- One agent thread of the `change` role makes every change from the judges' findings and commits it in its own worktree. It fixes a failed gate at most twice per round; then the run stops.
- At a plateau or round limit, the run asks the owner to `stop`, `raise limit`, or `change approach`. The last two allow 5 more rounds or more and restart the plateau window. The owner's optional reason goes to the change agent. The question has the kind `climb`, so `t3 workflow questions --kind climb` lists the open ones.

`result` holds `outcome` (`met`, `plateau`, or `limit`), `round`, `reason`, `head`, the Markdown `table`, `scores`, `changes`, and `declined`.
