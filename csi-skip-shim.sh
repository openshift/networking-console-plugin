#!/usr/bin/env bash
# Pick out the [cypress-skip] lines from the captured Cypress stdout
# (build.log) and drop them in skip-log.txt; the failure report discovers
# pending titles in mochawesome JSON and matches reasons in this file.

LOG="${1:-ui-tests-cy/gui-test-screenshots/build.log}"
OUT="${2:-ui-tests-cy/gui-test-screenshots/skip-log.txt}"

[ -f "$LOG" ] || exit 0
: > "$OUT"
grep -E '^\[cypress-skip\] suite=' "$LOG" > "$OUT" || true
