#!/bin/bash
# PostToolUse hook (Write|Edit): lint-fix, strip whitespace/blank lines, then Prettier.
f=$(jq -r '.tool_response.filePath // .tool_input.file_path')
case "$f" in "$CLAUDE_PROJECT_DIR"/*) ;; *) exit 0 ;; esac
[ -f "$f" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

npx eslint --fix --no-warn-ignored "$f"

case "$f" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.css|*.json)
    # Drop trailing whitespace and every blank line (not for Markdown, where they matter).
    sed -i '' -e 's/[[:space:]]*$//' -e '/^$/d' "$f"
    ;;
esac

npx prettier --write --ignore-unknown "$f"
