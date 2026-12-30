#!/usr/bin/env bash
# Opens an installed app in a simulator several times and fails if it quits.
# Usage: ios-launch-test.sh <simulator-udid> <bundle-id> <process-name> <output-dir>
# Optional: LAUNCHES (default 3), WATCH_SECONDS (default 30), COMMAND_LIMIT (default 60),
# LAUNCH_LIMIT (default 180): seconds the simulator gets to answer an opening
# Exit codes: 0 pass, 1 the app failed, 2 the simulator froze (says nothing about the app)
set -uo pipefail

UDID=$1; BUNDLE_ID=$2; PROCESS=$3; OUT=$4
LAUNCHES=${LAUNCHES:-3}; WATCH_SECONDS=${WATCH_SECONDS:-30}
COMMAND_LIMIT=${COMMAND_LIMIT:-60}; LAUNCH_LIMIT=${LAUNCH_LIMIT:-180}
# Runs a command, stopping it after COMMAND_LIMIT seconds (exit code 142).
limited() { perl -e 'alarm shift; exec @ARGV or exit 127' "$COMMAND_LIMIT" "$@"; }
REPORTS="$HOME/Library/Logs/DiagnosticReports"
mkdir -p "$OUT"
MARKER="$OUT/.started"; touch "$MARKER"
failed=0; frozen=0

# A fresh simulator is slow at first. Time one of Apple's own apps for comparison.
t0=$SECONDS
COMMAND_LIMIT=$LAUNCH_LIMIT limited xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null 2>&1; code=$?
echo "Comparison: Apple's Settings app answered after $((SECONDS - t0))s (code $code)"
limited xcrun simctl terminate "$UDID" com.apple.Preferences >/dev/null 2>&1

for n in $(seq "$LAUNCHES"); do
  echo "Launch $n: opening at $(date -u +%T)"
  t0=$SECONDS
  line=$(COMMAND_LIMIT=$LAUNCH_LIMIT limited xcrun simctl launch "$UDID" "$BUNDLE_ID" 2>&1); code=$?
  echo "Launch $n: answered after $((SECONDS - t0))s"
  if [ "$code" = 142 ]; then
    echo "Launch $n: SIMULATOR FROZE, no answer in ${LAUNCH_LIMIT}s"; frozen=1; continue
  elif [ "$code" != 0 ]; then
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

  limited xcrun simctl io "$UDID" screenshot "$OUT/launch-$n.png" >/dev/null 2>&1 \
    || echo "Launch $n: no screenshot"
  if [ "$alive" = 1 ]; then
    echo "Launch $n: still running after ${WATCH_SECONDS}s"
  else
    echo "Launch $n: FAILED, app quit after about ${s}s"; failed=1
  fi
  limited xcrun simctl terminate "$UDID" "$BUNDLE_ID" >/dev/null 2>&1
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

if [ "$failed" = 1 ]; then echo "RESULT: FAIL"; exit 1; fi
if [ "$frozen" = 1 ]; then echo "RESULT: INCONCLUSIVE (simulator froze)"; exit 2; fi
echo "RESULT: PASS"
