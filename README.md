# Plato

Chrome extension that adds an Atlantis panel to GitHub pull requests, so you click **Plan** or
**Apply** instead of typing `atlantis plan -p ...`. Named after the first person to write about
Atlantis.

## What it does

- Reads `atlantis.yaml` from the PR's base branch and lists only the projects whose `branch:`
  matches that base, which is what the Atlantis server itself does.
- **Plan** posts `atlantis plan -p <project>` in one click. **Plan all** posts `atlantis plan -p .*`.
- **Apply** and **Unlock** ask for confirmation first. Production projects have a red row, a red
  Apply button and a red confirmation.
- There is no "apply all" button.
- Comments are posted through GitHub's own comment form as you. The extension stores no token and
  cannot bypass Atlantis's apply requirements.
- A repository without `atlantis.yaml` gets no panel.

## Install

1. Download and unzip the latest build from the
   [releases page](https://github.com/jcoelho93/plato/releases/latest), or clone this repo.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the folder.
3. Right-click the extension icon, choose **Options** and add your GitHub organization. The panel
   appears nowhere until you do.
4. Open a pull request in a repo that has an `atlantis.yaml`. The panel sits above the comment box
   on the Conversation tab.

To update, pull and press the reload icon on the extension's card.

## Options

- **Organizations and repositories**: where the panel may appear, one owner (`my-org`) or
  repository (`my-org/infra`) per line. Empty by default.
- **Production projects**: regular expression on the project name. Default: `^(prod|production)$`.

## Development

```bash
make test      # unit tests for project filtering and command building
make package   # dist/plato-<version>.zip
```

No build step: `src/` is loaded as-is. `vendor/js-yaml.min.js` is js-yaml 4.1.0, unmodified.
