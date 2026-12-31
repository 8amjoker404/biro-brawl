#!/bin/sh
# Self-contained Passenger release. Leave the host's root node_modules symlink alone.
set -eu
cd "$(dirname "$0")"
mkdir -p ../output
release="$(cd ../output && pwd)/biro-cpanel.zip"
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
runtime="$temp/biro-runtime"
mkdir -p "$runtime"
cp package.json package-lock.json server.js "$runtime/"
for folder in db middleware routes services shared/data shared/game shared/story; do
  mkdir -p "$runtime/$folder"
  cp "$folder"/*.js "$runtime/$folder/"
done
mkdir -p "$runtime/migrations/sqlite"
cp migrations/[0-9]*.sql "$runtime/migrations/"
cp migrations/sqlite/online.sql "$runtime/migrations/sqlite/"
cd "$runtime"
npm ci --omit=dev --ignore-scripts --no-audit --no-fund --prefer-offline
if find node_modules -name '*.node' | grep -q .; then
  echo "Found native dependencies. Build on the target platform." >&2
  exit 1
fi
cd "$temp"
cat > biro-live.cjs <<'JS'
// Resolve dependencies inside the release, and use the existing cPanel environment.
const path = require("node:path");
const { createRequire } = require("node:module");
const runtime = createRequire(path.join(__dirname, "biro-runtime/server.js"));
runtime("dotenv").config({ path: path.join(__dirname, ".env") });
if (require.main === module && process.argv[2] === "--db-check") {
  import("./biro-runtime/db/check.js").catch(error => {
    console.error("Database check failed", error.code);
    process.exitCode = 1;
  });
} else {
  // Both production sites use this API. Preserve additional origins set by the host.
  const sites = ["https://biro-brawl.vercel.app", "https://biro-brawl.copup.app"];
  const configured = (process.env.FRONTEND_ORIGINS || "").split(",").map(site => site.trim()).filter(Boolean);
  process.env.FRONTEND_ORIGINS = [...new Set([...sites, ...configured])].join(",");
  console.log("Biro cPanel startup", process.version, "Express", runtime("express/package.json").version);
  runtime("./server.js").startServer();
}
JS
# Prevent direct Apache downloads of the internal runtime.
printf '%s\n' 'Require all denied' > biro-runtime/.htaccess
zip -qr release.zip biro-live.cjs biro-runtime -x '*/.bin/*' '*.DS_Store'
mv release.zip "$release"
printf 'Upload %s and restart biro-live.cjs\n' "$release"
