#!/usr/bin/env bash
# star-repos.sh — star every repo you own on GitHub that you haven't starred yet.
#
# Dry-run by default. Nothing is changed unless you pass --apply.
#
#   ./star-repos.sh                                  # show what would be starred
#   ./star-repos.sh --apply                          # star all owned repos (non-fork, incl. private)
#   ./star-repos.sh --apply --public-only            # only publicly visible ones
#   ./star-repos.sh --apply --include-forks          # forks too
#   ./star-repos.sh --apply --filter '^dsh-'         # only repos matching a regex
#   ./star-repos.sh --owner some-org --apply         # an org instead of yourself
#
# Requires: gh (authenticated). Writes are idempotent — already-starred repos are skipped.

set -uo pipefail

APPLY=0
OWNER=""
INCLUDE_FORKS=0
PUBLIC_ONLY=0
FILTER=""
SLEEP="${SLEEP:-1.0}"   # GitHub asks for >=1s between mutating requests

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply)          APPLY=1; shift ;;
    --owner)          OWNER="$2"; shift 2 ;;
    --include-forks)  INCLUDE_FORKS=1; shift ;;
    --public-only)    PUBLIC_ONLY=1; shift ;;
    --filter)         FILTER="$2"; shift 2 ;;
    -h|--help)        sed -n '2,18p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown flag: $1" >&2; exit 2 ;;
  esac
done

command -v gh >/dev/null || { echo "gh CLI not found" >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "gh is not authenticated — run: gh auth login" >&2; exit 1; }

[[ -z "$OWNER" ]] && OWNER="$(gh api /user --jq .login)"

echo "==> owner: $OWNER"
echo "==> mode:  $([[ $APPLY -eq 1 ]] && echo APPLY || echo DRY-RUN)"

# 1. Every repo the owner has (incl. private + forks).
REPOS_JSON="$(gh repo list "$OWNER" --limit 1000 \
  --json nameWithOwner,stargazerCount,isFork,isPrivate,isArchived)"
if [[ -z "$REPOS_JSON" ]]; then
  echo "could not list repos for $OWNER" >&2; exit 1
fi

# 2. Everything already starred (paginated).
STARRED_FILE="$(mktemp)"
trap 'rm -f "$STARRED_FILE"' EXIT
gh api --paginate "/user/starred?per_page=100" --jq '.[].full_name' > "$STARRED_FILE"

# 3. Candidates.
CANDIDATES="$(printf '%s' "$REPOS_JSON" | jq -r --argjson forks "$INCLUDE_FORKS" \
  --argjson pub "$PUBLIC_ONLY" --arg filt "$FILTER" '
  .[]
  | select($forks == 1 or .isFork == false)
  | select($pub == 0 or .isPrivate == false)
  | select($filt == "" or (.nameWithOwner | test($filt)))
  | .nameWithOwner')"

TOTAL_OWNED=$(printf '%s' "$REPOS_JSON" | jq 'length')
TOTAL_STARRED=$(wc -l < "$STARRED_FILE" | tr -d ' ')
UNSTARRED=$(comm -12 <(printf '%s\n' "$CANDIDATES" | sort -u) <(sort -u "$STARRED_FILE") | wc -l | tr -d ' ')

echo "==> repos owned:        $TOTAL_OWNED"
echo "==> already starred:    $TOTAL_STARRED (any repo, not just yours)"
echo "==> owned+starred:      $UNSTARRED"
echo

if [[ -z "$CANDIDATES" ]]; then
  echo "Nothing to do (no candidates match the filters)."
  exit 0
fi

STARRED_OK=0
FAILED=0
SKIPPED=0

while IFS= read -r repo; do
  [[ -z "$repo" ]] && continue
  if grep -qxF "$repo" "$STARRED_FILE"; then
    SKIPPED=$((SKIPPED + 1))
    continue
  fi
  if [[ $APPLY -eq 0 ]]; then
    echo "  would star: $repo"
    STARRED_OK=$((STARRED_OK + 1))
    continue
  fi
  if gh api -X PUT "/user/starred/$repo" >/dev/null 2>&1; then
    echo "  starred:    $repo"
    STARRED_OK=$((STARRED_OK + 1))
  else
    echo "  FAILED:     $repo" >&2
    FAILED=$((FAILED + 1))
  fi
  sleep "$SLEEP"
done <<< "$CANDIDATES"

echo
if [[ $APPLY -eq 0 ]]; then
  echo "DRY-RUN: $STARRED_OK repo(s) would be starred, $SKIPPED already starred."
  echo "Re-run with --apply to actually star them."
else
  echo "Done: $STARRED_OK starred, $SKIPPED already starred, $FAILED failed."
fi
[[ $FAILED -gt 0 ]] && exit 1
exit 0
