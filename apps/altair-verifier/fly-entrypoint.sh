#!/bin/sh
set -eu

mountpoint -q /data
install -d -m 0700 -o node -g node /data/altair
exec gosu node node /app/apps/altair-verifier/fly-bootstrap.mjs
