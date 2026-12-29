# Prints "<simulator id> <name> <system>": a ready-made iPhone on the newest usable iOS of the wanted major version.
import json, subprocess, sys
want = sys.argv[1]
devices = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "devices", "available", "-j"]))["devices"]
found = []
for system, items in devices.items():
    version = system.split("iOS-")[-1].split("-") if "iOS-" in system else []
    if version[:1] != [want]:
        continue
    for d in items:
        if d["name"].startswith("iPhone"):
            found.append((d["name"] == "iPhone 17", [int(x) for x in version if x.isdigit()], d["udid"], d["name"], ".".join(version)))
if not found:
    sys.exit(f"No iPhone simulator with iOS {want}: {list(devices)}")
best = max(found)
print(best[2], best[3], best[4])
