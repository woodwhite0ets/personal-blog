#!/usr/bin/env bash
# 断点闸门：只拦「新增的裸 @media (max-width: <数字>px)」。
# 允许：min-width、var(--bp-*) 断点、能力类查询（prefers-*/hover/pointer/print）、注释。
# 用法: bash scripts/check-breakpoints.sh [基线 ref]     默认 origin/main
set -uo pipefail
BASE_REF="${1:-origin/main}"
BASE="$(git merge-base "$BASE_REF" HEAD 2>/dev/null || echo "$BASE_REF")"
hits="$(git diff -U0 "$BASE" HEAD -- 'Client/src' | awk '
  /^\+\+\+ /{ f=$2; sub("^b/","",f); next }
  /^@@ /{ match($0, /\+[0-9]+/); ln=substr($0, RSTART+1, RLENGTH-1)+0; next }
  /^\+/ && !/^\+\+\+/ {
    s=$0; sub(/^\+/, "", s); t=s; gsub(/^[ \t]+/, "", t)
    if (t ~ /^\*/ || t ~ /^\/\*/ || t ~ /^\/\// || t !~ /[;{]/) { ln++; next }
    if (s ~ /@media/ && s ~ /max-width:[ \t]*[0-9]+px/ && s !~ /var\(--/) print f ":" ln ":" t
    ln++
  }')"
if [ -n "$hits" ]; then
  while IFS= read -r h; do
    [ -z "$h" ] && continue
    f="${h%%:*}"; r="${h#*:}"; l="${r%%:*}"
    echo "::error file=${f},line=${l}::新增裸 max-width 断点；请改用 tokens.css 的 min-width 五档（600/840/1200/1600）"
  done <<< "$hits"
  exit 1
fi
echo "✅ 断点闸门通过"
