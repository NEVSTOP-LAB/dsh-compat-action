#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DSH_VERSION:-}" ]]; then
  echo "DSH_VERSION 未设置" >&2
  exit 1
fi

raw_range="$(npm view "@deepseek-ai/dsh@${DSH_VERSION}" engines.node --json)"
if [[ -z "$raw_range" || "$raw_range" == "null" ]]; then
  node_range=""
else
  node_range="${raw_range#\"}"
  node_range="${node_range%\"}"
fi

override="${NODE_VERSION_OVERRIDE:-}"
if [[ -n "$override" && "$override" != "auto" ]]; then
  node_version="$override"
elif [[ -n "$node_range" ]]; then
  node_version="$node_range"
else
  node_version="24"
fi

{
  echo "node-version=${node_version}"
  echo "node-range=${node_range}"
} >> "$GITHUB_OUTPUT"

echo "DSH ${DSH_VERSION} engines.node: ${node_range:-<未声明>}"
echo "setup-node 请求版本: ${node_version}"
