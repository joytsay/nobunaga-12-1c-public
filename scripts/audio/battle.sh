#!/bin/sh
# Match music. Both maps call SetMapMusic("Music",true,0) and make every player an orc, so the game
# plays the orc list of UI/war3skins.txt in this order. Quieter than the menu theme, under the fighting.
#   sh scripts/audio/battle.sh <extracted Warcraft III files> public
n=0
for f in frozen-throne/Sound/Music/mp3Music/OrcX1 base-game/Sound/Music/mp3Music/Orc3 base-game/Sound/Music/mp3Music/Orc2 base-game/Sound/Music/mp3Music/Orc1;do
 n=$((n+1));ffmpeg -v error -y -i "$1/$f.mp3" -af 'volume=-13dB' -map_metadata -1 -b:a 80k "$2/battle-$n.mp3" &
done
wait
