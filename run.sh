#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(pwd)"
export TZ="${TZ:-Africa/Casablanca}"
export HELIOS_DEMO="${HELIOS_DEMO:-true}"
case "$HELIOS_DEMO" in
  true) profile=demo ;;
  false) profile=operational ;;
  *) echo 'HELIOS_DEMO doit valoir true ou false.' >&2; exit 1 ;;
esac
export HELIOS_DATA="${HELIOS_DATA:-$ROOT/data/$profile}"
export HELIOS_WEB="${HELIOS_WEB:-$ROOT/frontend/dist}"
export PROJECTS_PORT="${PROJECTS_PORT:-8370}" IDENTITY_PORT="${IDENTITY_PORT:-8371}" INVENTORY_PORT="${INVENTORY_PORT:-8372}"
export IDENTITY_URL="${IDENTITY_URL:-http://127.0.0.1:$IDENTITY_PORT}" INVENTORY_URL="${INVENTORY_URL:-http://127.0.0.1:$INVENTORY_PORT}" PROJECTS_URL="${PROJECTS_URL:-http://127.0.0.1:$PROJECTS_PORT}"
command -v java >/dev/null || { echo 'Java 17 ou supérieur est nécessaire.'; exit 1; }
for service in identity inventory projects; do
  [[ -f "lib/$service.jar" ]] || { echo 'Version compilée absente. Exécutez ./build.sh'; exit 1; }
done
[[ -f "$HELIOS_WEB/index.html" ]] || { echo 'Interface absente. Exécutez ./build.sh'; exit 1; }
mkdir -p "$HELIOS_DATA" "$ROOT/logs"
pids=()
stop() {
  trap - EXIT INT TERM
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait || true
}
trap stop EXIT
trap 'exit 0' INT TERM
for service in identity inventory projects; do
  java -Xms32m -Xmx192m -jar "lib/$service.jar" >"$ROOT/logs/$service.log" 2>&1 &
  pids+=("$!")
done
echo "Démarrage d’Hélios. Adresse locale : $PROJECTS_URL"
echo "Journaux dans $ROOT/logs · Ctrl+C arrête les trois services."
wait -n "${pids[@]}" || true
echo 'Un service s’est arrêté. Consultez les journaux.' >&2
exit 1
