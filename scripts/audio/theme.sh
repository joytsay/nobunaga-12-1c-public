#!/bin/sh
# Menu music: the Frozen Throne main screen theme, quieter, without the long silence at its end.
#   sh scripts/audio/theme.sh <Sound/Music/mp3Music/War3XMainScreen.mp3> public/theme.mp3
# The level is set here because iPhones ignore the volume of an audio element.
exec ffmpeg -v error -y -ss 0.6 -t 71.8 -i "$1" -af 'volume=-9dB,afade=t=out:st=70.2:d=1.6' -map_metadata -1 -b:a 128k "$2"
