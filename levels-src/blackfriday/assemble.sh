#!/bin/sh
# Builds public/blackfriday.html from these source pieces.
cd "$(dirname "$0")"
cat head.html base.js charbase.js chars.js district.js sim.js world.js bots.js audio.js net.js game.js main.js > ../../public/blackfriday.html
