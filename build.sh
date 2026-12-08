#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
(cd frontend && npm ci --no-audit --no-fund && npm run build)
mvn "$@" package
mkdir -p lib
for service in identity projects inventory; do
  cp "$service/target/$service-1.0.0.jar" "lib/$service.jar"
done
echo 'Version prête. Exécutez ./run.sh'
