#!/bin/sh
# Brings the rack of VR Lab here. Everything it copies is the same file in both
# places: change it in VR Lab, then run   sh tools/from-vr-lab.sh ../vr-lab
# What belongs to this app only: index.html, seat.js, town-rooms.js, soft.js, photo.js, lean.js, room-radio.js
set -e
L=${1:-../vr-lab}; cd "$(dirname "$0")/.."
for f in rack-vr rack-dsp rack-modules rack-examples rack-help rack-patches bass-pattern beat-styles lang; do cp "$L/$f.js" .; done
# the four keys that patch for you belong to no module: until VR Lab has this too, it is put right here
sed -i.bak 's/if (q\.id === GO\[q\.m\.id\]/if (!q.fn \&\& q.id === GO[q.m.id]/' rack-vr.js && rm rack-vr.js.bak
mkdir -p rack/panels photo dino lang
cp "$L"/rack/*.wasm "$L"/rack/LICENSE.txt rack/; cp "$L"/rack/panels/* rack/panels/
for n in concrete wood wood-dark; do cp "$L/photo/$n.jpg" "$L/photo/$n-n.jpg" photo/; done
cp "$L"/photo/env-room.png "$L"/photo/LICENSE.txt photo/
for n in raptor rex trike brachio para stego step herbe1; do cp "$L/dino/$n.mp3" dino/; done
python3 tools/words.py "$L"
