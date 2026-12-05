#!/bin/sh
# Runs a command on Node.js instead of Bun.
#
# `bun run` puts a fake `node` that is really Bun at the front of PATH
# (bunfig.toml: run.bun = true). Blume needs Node.js, and so does the cf CLI
# (ADR 0039). Put the Node.js pinned in mise.toml in front of it.
set -eu
PATH="$(dirname "$(mise which node)"):${PATH}" exec "$@"
