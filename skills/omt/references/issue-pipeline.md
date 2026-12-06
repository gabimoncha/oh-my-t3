# Issue pipeline

Four T3 workflows in `omt.ts` work on issues and PRs with no owner question. Webhooks start `omt-triage` (GitHub and Linear issues) and `omt-pr-review` (GitHub PRs). A thread can start any of them by [Start a run](t3-workflows.md#start-a-run).

| Workflow | Does |
| --- | --- |
| `omt-triage` | Comments a read-only triage. A clear LIGHT bug goes to `omt-reproduce`, then `omt-fix`; a clear LIGHT feature or chore goes to `omt-fix`. |
| `omt-reproduce` | Commits a failing test on `omt/fix-<key>-<run>`. Returns `reproduced`, `command`, `rootCause`, `branch`, `worktree`, `thread`. |
| `omt-fix` | Fixes under 200 lines, then `omt-ulw` reviews and runs QA. Opens a draft PR only when the reviewer approves the commit that QA verified; else comments a hand-back with the branch. |
| `omt-pr-review` | Runs `omt-code-review` on the PR head and posts one comment. |

## Inputs

Every input takes `"project"` (`omt paths --root`), `"omt"` (`["omt"]`, or the `omt paths --shim` path), and an optional `"thread"` (`$T3CODE_THREAD_ID`) for the end message. Without `thread`, read the result with `t3 workflow show <id> --json`.

- `omt-reproduce`, `omt-fix`: exactly one of `"issue"` (web address) and `"goal"` (text). Key: `<workflow>/<slug>/<UTC time>`.
- `omt-triage`: `"issue"`. `omt-pr-review`: `"pr"`.

## Trust

A delivery needs the sender's HMAC signature, checked with the secret under service `omt-webhook`, account `github` or `linear`: in the macOS Keychain, in the Linux keyring (`secret-tool`), or in `$XDG_CONFIG_HOME/oh-my-t3/webhook-secrets/<account>` (mode 600). The run then reads the issue, the PR, and the repo's visibility back. A public repo needs the `auto` label. A claim after these checks makes a second delivery skip.

## Connect a repo or a Linear team

Show each write and ask before it, by the [write rules](../../omt-setup/SKILL.md#write-rules).

1. Check `gh auth status`, and that `omt install` put the workflow file in place.
2. `t3 workflow hooks` prints the paths of `github-issues`, `linear`, and `github-prs`. Ask for the T3 Connect origin, and prefix each path with it.
3. Read `t3 workflow store list omt/projects`, merge the entry, and write the whole map with `t3 workflow store set omt/projects '<json>'`. Keys: `github:<owner>/<repo>` in lowercase, `linear:<workspace>/<TEAM>`. Values: `{ "project": ..., "omt": [...] }`.
4. Keep the secret in a shell variable, never printed or passed as an argument. Reuse an existing one (`security find-generic-password -s omt-webhook -a <account> -w`, or `secret-tool lookup`).
   - GitHub: `secret=$(openssl rand -hex 32)`.
   - Linear: the user adds the `linear` URL in Linear Settings → API → Webhooks for the team's issues. Get its signing secret with `request_secret` and `delivery: "file"`, then `secret=$(cat <file>)`.
   - macOS: `printf 'add-generic-password -U -s omt-webhook -a <account> -T /usr/bin/security -w %s\n' "$secret" | security -i`. Linux: `printf %s "$secret" | secret-tool store --label omt-webhook service omt-webhook account <account>`, else write the file under `umask 077`.
5. GitHub: write `{"name":"web","active":true,"events":["issues"],"config":{"url":"<github-issues URL>","content_type":"json","secret":"<secret>"}}` to a `mktemp` file, run `gh api repos/<owner>/<repo>/hooks --input <file>`, and delete the file. Repeat with `pull_request` and the `github-prs` URL.
6. Read back the store entry, `gh api repos/<owner>/<repo>/hooks`, and that the secret exists (without `-w`).

Done when: the store lists the entry, the secret exists, and GitHub lists both hooks or the Linear webhook is added.
