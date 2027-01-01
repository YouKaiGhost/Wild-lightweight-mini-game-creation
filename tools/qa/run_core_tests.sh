#!/usr/bin/env bash
# One-command wrapper for the 38 core-logic tests.
# All arguments are forwarded to run_core_tests.mjs, e.g.:
#   bash tools/qa/run_core_tests.sh --verbose
#   bash tools/qa/run_core_tests.sh antarctic battle
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$SCRIPT_DIR/run_core_tests.mjs" "$@"
