#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${EXPECTED_ERROR:-}" ]]; then
  echo "EXPECTED_ERROR 未设置" >&2
  exit 1
fi

log="$(mktemp "${RUNNER_TEMP:-/tmp}/dsh-compat-reject.XXXXXX")"
trap 'rm -f "$log"' EXIT

set +e
node "$GITHUB_ACTION_PATH/../../scripts/check-compat.mjs" >"$log" 2>&1
status=$?
set -e

cat "$log"
if [[ "$status" -eq 0 ]]; then
  echo "::error::兼容性检查意外通过；预期失败信息：${EXPECTED_ERROR}"
  exit 1
fi
if ! grep -Fq -- "$EXPECTED_ERROR" "$log"; then
  echo "::error::兼容性检查已失败，但输出不包含预期信息：${EXPECTED_ERROR}"
  exit 1
fi

echo "兼容性检查按预期失败（退出码 ${status}）：${EXPECTED_ERROR}"
