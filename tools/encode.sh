#!/bin/zsh
# Encode the clips of the project page from the recorded runs. Every robot clip is one continuous take, sped up by
# the factor given here (and shown on the page). Frames are blended over half a step before the step is taken, so
# the fast-forward moves like a long exposure instead of a strobe.
#   tools/encode.sh [name ...]      without names: all clips
# The recordings are not part of this repository. Three variables say where they are:
#   DAP_REELS      folder with the 1080p copies of the camera files, real speed
#   DAP_ORIGINALS  folder with the 4K originals of the two data-engine runs
#   DAP_WIDE       folder with the second camera's recordings of the same runs, which show the whole robot:
#                  b1.mov, b2.mov, b3.mov, salt.mov. They are 4K copies in SDR of the phone's HLG files
#                  (avconvert -p Preset3840x2160), because ffmpeg alone does not tone-map HLG here.
set -u
REP=${DAP_REELS:?set DAP_REELS to the folder with the 1080p copies of the camera files}
OD=${DAP_ORIGINALS:?set DAP_ORIGINALS to the folder with the 4K originals}
WD=${DAP_WIDE:?set DAP_WIDE to the folder with the recordings of the second camera}
OUT=${0:A:h}/../docs/assets/video
POS=${0:A:h}/../docs/assets/poster
mkdir -p $OUT $POS

# enc name src ss dur crop(w:h:x:y) out(WxH) speed fps crf poster_time_in_output [hw]
enc() {
  local name=$1 src=$2 ss=$3 dur=$4 crop=$5 size=$6 n=$7 fps=$8 crf=$9 pt=${10} hw=${11:-}
  local vf="crop=$crop"
  if (( n > 1 )); then
    local k=$(( n / 2 )); (( k < 2 )) && k=2
    # the fps filter at the end gives every frame the length of one output frame; without it the last frame
    # keeps the length of a whole step and the clip ends on a short freeze
    vf="$vf,tmix=frames=$k,framestep=$n,setpts=N/($fps)/TB,fps=$fps"
  fi
  vf="$vf,scale=${size/x/:}:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p"
  local pre=(); [[ -n $hw ]] && pre=(-hwaccel videotoolbox)
  ffmpeg -v error -y $pre -ss $ss -t $dur -i "$src" -an -vf "$vf" -r $fps \
    -c:v libx264 -preset slow -crf $crf -profile:v high -level 4.0 -g 30 -keyint_min 15 \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart "$OUT/$name.mp4" || { echo "FAILED $name"; return 1; }
  ffmpeg -v error -y -ss $pt -i "$OUT/$name.mp4" -frames:v 1 -q:v 3 "$POS/$name.jpg"
  printf "%-14s %6.1f s  %5.2f MB  %s  %sx\n" $name "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$name.mp4")" "$(( $(stat -f %z "$OUT/$name.mp4") / 1048576.0 ))" $size $n
}

F=30000/1001
typeset -A JOB
# --- robot runs (third-person camera)
JOB[salt]='enc salt "$REP/真机_舀盐倒水擦勺子_1124.mp4" 0 201.24 1630:917:200:103 1600x900 8 25 24 7.2'
JOB[pick-place]='enc pick-place "$REP/真机_苹果和方块_1125.mp4" 0 114.54 1620:1080:80:0 1200x800 5 $F 26 9.2'
# --- the close view of cap unscrewing, for the small tile of the title page
JOB[bottle-1]='enc bottle-1 "$REP/真机_拧瓶盖_蓝白瓶_1125.mp4" 0 410.34 1200:900:250:180 960x720 16 $F 24 6.0'
# --- the second camera: the robot's head is in the picture. The crops (in 4K) hold the head, both elbows and the
#     hands over the whole take, and end left of the clamp on the backdrop.
JOB[unscrew-1]='enc unscrew-1 "$WD/b1.mov" 0 412.4 2240:1792:745:140 1200x960 16 $F 24 6.0 hw'
JOB[unscrew-2]='enc unscrew-2 "$WD/b2.mov" 0 168.9 2310:1848:625:215 1200x960 8 $F 24 15.0 hw'
JOB[unscrew-3]='enc unscrew-3 "$WD/b3.mov" 0 336.9 2500:2000:640:0 1200x960 16 $F 24 11.2 hw'
#     the long task: this recording starts 2.21 s before the one above (salt), so its stages start 2.21 s later
JOB[salt-wide]='enc salt-wide "$WD/salt.mov" 0 201.0 2700:2160:535:0 1350x1080 8 30 24 7.2 hw'
# --- data engine: our run and the fine-tuned VLA (4K originals)
JOB[fruit-dap]='enc fruit-dap "$OD/0a91c367bde0557f7b13d247bad16cf4_raw.mp4" 0 91.6 2880:2160:300:0 960x720 4 $F 24 8.8 hw'
JOB[fruit-pi05]='enc fruit-pi05 "$OD/f899bcc6da9e22a564ab28999b905687_raw.mp4" 41 107 2880:2160:380:0 960x720 4 $F 24 8.0 hw'
# --- demonstrations of the dataset (head camera, real speed), cut out of reels that show them in a frame:
#     clip box 1040x832 at (72,92); 10 px of frame line and the tag at the top left are left out
C=1020:765:82:150
#     the second demonstration of this reel (the small blue bottle), whole, for a 5:4 tile
JOB[src-unscrew-blue]='enc src-unscrew-blue "$REP/数据集示范_拧开瓶盖.mp4" 42.45 24.2 850:680:167:150 800x640 1 30 24 8.0'
# this demonstration has a tighter crop in its reel: its box is 1040x744 at (72,136)
JOB[src-fruit]='enc src-fruit "$REP/数据集示范_放水果_叠方块_放球.mp4" 1.0 10.0 904:678:140:194 720x540 1 30 25 5.0'
JOB[src-blocks]='enc src-blocks "$REP/数据集示范_放水果_叠方块_放球.mp4" 13.6 12.6 $C 720x540 1 30 25 4.0'
JOB[src-ball]='enc src-ball "$REP/数据集示范_放水果_叠方块_放球.mp4" 28.8 10.6 $C 720x540 1 30 25 7.0'
JOB[src-salt]='enc src-salt "$REP/数据集示范_转移盐_擦刀.mp4" 15.5 14.8 $C 720x540 1 30 25 9.0'
JOB[src-knife]='enc src-knife "$REP/数据集示范_转移盐_擦刀.mp4" 32.9 25.3 $C 720x540 1 30 25 14.0'

names=("$@"); (( $#names )) || names=(salt salt-wide pick-place bottle-1 unscrew-1 unscrew-2 unscrew-3 fruit-dap fruit-pi05 src-unscrew-blue src-fruit src-blocks src-ball src-salt src-knife)
for n in $names; do eval "${JOB[$n]}"; done
