#!/usr/bin/env bash
# Opens an installed app in a simulator several times and fails if it quits.
# Usage: ios-launch-test.sh <simulator-udid> <bundle-id> <process-name> <output-dir>
# Optional: LAUNCHES (default 3), WATCH_SECONDS (default 30)
set -uo pipefail

UDID=$1; BUNDLE_ID=$2; PROCESS=$3; OUT=$4
LAUNCHES=${LAUNCHES:-3}; WATCH_SECONDS=${WATCH_SECONDS:-30}
REPORTS="$HOME/Library/Logs/DiagnosticReports"
mkdir -p "$OUT"
MARKER="$OUT/.started"; touch "$MARKER"
failed=0

for n in $(seq "$LAUNCHES"); do
  if ! line=$(xcrun simctl launch "$UDID" "$BUNDLE_ID" 2>&1); then
    echo "Launch $n: FAILED to start: $line"; failed=1; continue
  fi
  pid=${line##*: }
  if ! [[ "$pid" =~ ^[0-9]+$ ]]; then
    echo "Launch $n: FAILED, no process id in: $line"; failed=1; continue
  fi

  alive=1
  for s in $(seq "$WATCH_SECONDS"); do
    sleep 1
    if ! kill -0 "$pid" 2>/dev/null; then alive=0; break; fi
  done

  xcrun simctl io "$UDID" screenshot "$OUT/launch-$n.png" >/dev/null 2>&1 \
    || echo "Launch $n: no screenshot"
  if [ "$alive" = 1 ]; then
    echo "Launch $n: still running after ${WATCH_SECONDS}s"
  else
    echo "Launch $n: FAILED, app quit after about ${s}s"; failed=1
  fi
  xcrun simctl terminate "$UDID" "$BUNDLE_ID" >/dev/null 2>&1
  sleep 2
done

# Crash reports can take a few seconds to be written.
sleep 5
if [ -d "$REPORTS" ]; then
  while IFS= read -r f; do
    echo "Crash report: $(basename "$f")"; cp "$f" "$OUT/"; failed=1
  done < <(find "$REPORTS" -name "$PROCESS-*.ips" -newer "$MARKER")
fi
rm -f "$MARKER"

[ "$failed" = 0 ] && echo "RESULT: PASS" || echo "RESULT: FAIL"
exit "$failed"
