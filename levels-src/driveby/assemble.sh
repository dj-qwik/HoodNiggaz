#!/bin/sh
# Builds public/driveby.html from these source pieces.
cd "$(dirname "$0")"
cat head.html core.js charbase.js chars.js actors.js audio.js game.js > ../../public/driveby.html
