# Issue pipeline

Four T3 workflows in `omt.ts` work on tracker issues and pull requests with no owner question. Webhooks start `omt-triage` (GitHub issues, Linear issues) and `omt-pr-review` (GitHub PRs). A thread can start any of them by [Start a run](t3-workflows.md#start-a-run).

| Workflow | Does | Ends |
| --- | --- | --- |
| `omt-triage` | One read-only agent comments a triage on the issue. A clear LIGHT bug goes to `omt-reproduce`, then `omt-fix`; a clear LIGHT feature or chore goes to `omt-fix`. | `result.next` says what ran. |
| `omt-reproduce` | One `reproduce` agent commits a failing test on `omt/fix-<key>-<run>`, from the default branch. | `reproduced`, `command`, `rootCause`, `branch`, `worktree`, `thread`. Not reproduced: a comment asks for steps. |
| `omt-fix` | The worker fixes, the change stays under 200 lines, and `omt-ulw` reviews and runs QA. | A draft PR only when the reviewer approves the same commit that QA verified. Else a hand-back comment with the branch. |
| `omt-pr-review` | `omt-code-review` with one group and the oracle, on a detached checkout of the PR head. | One PR comment with the report for that head. |

## Inputs

Each input also takes `"thread": "<$T3CODE_THREAD_ID>"`, which gets the end message, and `"omt": ["<omt, or the omt paths --shim path>"]`.

- `omt-reproduce` and `omt-fix`: `"project"` (`omt paths --root`), and exactly one of `"issue"` (its web address) and `"goal"` (the text). Key: `omt-reproduce/<slug>/<UTC time>`.
- `omt-triage`: `"project"` and `"issue"`.
- `omt-pr-review`: `"project"` and `"pr"` (its web address).

A run without `thread` reports only in its result. Read it with `t3 workflow show <id> --json`.

## Trust

The workflows trust only the address in a delivery. They read the rest back: the issue with T3, and the repo's visibility and the PR with `gh`. An issue or a PR on a public repo starts work only when it carries the `auto` label. A run claims its issue, or its PR head, after these checks, so a second delivery skips. A run that does not complete releases its claim. Comments carry no local path.

## Connect a repo or a Linear team

Show each write and ask before it, by the [write rules](../../omt-setup/SKILL.md#write-rules).

1. `gh auth status` passes, and T3 Workflows is on. The workflow file is installed by `omt install`.
2. `t3 workflow hooks` prints the paths of `omt-triage` (`github-issues`, `linear`) and `omt-pr-review` (`github-prs`). Ask the user for the server's public origin, the T3 Connect address, and prefix each path with it.
3. Read `t3 workflow store list omt/projects`. Merge the new entry into the map, and write the whole map with `t3 workflow store set omt/projects '<json>'`. Keys are `github:<owner>/<repo>` in lowercase and `linear:<workspace>/<TEAM>`. Each value is `{ "project": "<omt paths --root>", "omt": [...] }`.
4. GitHub: `gh api repos/<owner>/<repo>/hooks -f name=web -F active=true -f 'events[]=issues' -f config[url]=<github-issues URL> -f config[content_type]=json`, and the same with `events[]=pull_request` and the `github-prs` URL.
5. Linear: the user adds the `linear` URL in Linear Settings → API → Webhooks, for Issues of the team.
6. Read back `t3 workflow store list omt/projects` and `gh api repos/<owner>/<repo>/hooks`, and tell the user which hooks point where.

Done when: the store lists the entry, and GitHub lists both hooks, or the user has the Linear URL.
