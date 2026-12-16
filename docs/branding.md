# Names and compatibility

The public name is **oh-my-t3**. The descriptor is "CLI and skills for T3 Code". The repository is `gabimoncha/oh-my-t3`. `src/brand.ts` defines the CLI's primary package, package aliases, and repository identity.

New install examples use these commands:

```sh
npm i -g oh-my-t3
omt --version
npx oh-my-t3 --version
```

The `omt` command stays the same. `omt3` remains an npm package alias. `oh-my-t3code` is deprecated: `omt update` moves each install of it to `oh-my-t3`, and a later release stops publishing it ([Retire the oh-my-t3code package](releasing.md#retire-the-oh-my-t3code-package)). Until then, keep the releases of all three packages at the same version. The npm name `omt` belongs to another author.

The website is `https://omt3.dev`, on the Cloudflare Worker `oh-my-t3`. The previous Pages project, `oh-my-t3code`, redirects to `https://omt3.dev` with HTTP 301 and preserves paths for links in published packages. The root `package.json` homepage supplies the website URL to the site and the npm packages.

## Compatibility identities

These strings identify existing installations. They retain their original values, except the two folder names, which have new names for new installs:

- The user config directory is `~/.config/oh-my-t3`, or `oh-my-t3` under `XDG_CONFIG_HOME`. `OMT_CONFIG_DIR` still overrides it. Earlier releases used `oh-my-t3code`.
- Project state lives in `.omt3/`. Earlier releases used `.omt/`. omt still reads an old folder while the new one does not exist. The `OMT_*` environment variables stay the same.
- Managed skill markers and manifests record the package `oh-my-t3`. Earlier releases recorded `oh-my-t3code`, and omt reads both, because it never compares the field.
- The shim signature and the git exclude delimiters still write the `oh-my-t3code` text, and omt also reads the `oh-my-t3` text. A later release writes `oh-my-t3`, once every supported omt reads it, so an older omt that still runs in a project, such as a pinned runner or a dev dependency, keeps managing them.
- The retired hook signature keeps `# oh-my-t3code`, because omt only removes those entries.
- The worktree setup runner keeps the `oh-my-t3code` header. omt compares an existing runner with the bundled one byte for byte, so the header changes with the next change of the runner, which flags every runner once anyway.
- One-shot project shims continue to pin `omt3@<version>`. Public one-shot examples use `npx oh-my-t3`.
- Release archives use the prefix `oh-my-t3-v`. Releases up to 0.10.0 used `oh-my-t3code-v`. Their executable is `omt`.
- mise detection accepts both the old and new repository install directories. New commands use `github:gabimoncha/oh-my-t3`.
- Updates keep the installed npm package name, except `oh-my-t3code`: `omt update` installs `oh-my-t3` and removes `oh-my-t3code`. Version discovery uses the primary `oh-my-t3` package.

## Prevent drift

Update public copy, command examples, package metadata, and the specification together. Keep historical research and accepted design records accurate to their date. Do not replace compatibility identities with the public brand.

The website source owns final marketing copy. Paper owns layout, typography, color, and spacing. Description fields in Paper use labeled slots with a purpose and an approximate length. Brand names, commands, and functional identifiers stay real. A wording change in the site needs no matching Paper edit. Slot instructions are design notes, not product copy. The site reads its displayed release version from the root `package.json`.

When you update the exported banner, replace its embedded image in both Paper README mockups too. Renaming surrounding text does not update image pixels. Palette previews of color-vision deficiencies are simulations; their shifted colors do not change the production palette.

`test/branding.test.ts` checks public repository links, primary install examples, package aliases, and the naming contract. The site tests check the rendered brand, links, and install commands. Run `mise exec -- bun run verify` at the root, then the site checks from `site/AGENTS.md`.

The Paper file and artwork export process are recorded in [the brand design note](design/brand-rename.md).
The description slots and corrected embedded previews are recorded in [the Paper copy policy](design/paper-drift.md).
