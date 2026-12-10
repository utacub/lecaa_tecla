#!/bin/bash
# Prepara una peça d'Eleven Music per a l'app. Trims leading/trailing silence, normalizes to -16 LUFS / -1.5 dBTP, encodes 80 kbps MP3 44.1 kHz stereo.
set -e
# Ús: tools/musica.sh <nom> <original.mp3> <assets/musica/nom.mp3>
n=$1; in=$2; out=$3
TRIM="silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse"
m=$(ffmpeg -hide_banner -nostats -i "$in" -af "$TRIM,loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/{/,/}/p')
ii=$(echo "$m" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['input_i'],d['input_tp'],d['input_lra'],d['input_thresh'],d['target_offset'])")
read I TP LRA TH OFF <<< "$ii"
ffmpeg -hide_banner -loglevel error -y -i "$in" -af "$TRIM,loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=$I:measured_TP=$TP:measured_LRA=$LRA:measured_thresh=$TH:offset=$OFF:linear=true,aresample=44100,afade=t=in:d=0.02" -ar 44100 -ac 2 -c:a libmp3lame -b:a 80k "$out"
echo "$n $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out") $(stat -c%s "$out")"
