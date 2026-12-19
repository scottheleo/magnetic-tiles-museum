#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "用法: ./scripts/prepare-media.sh <原图或视频路径> <作品ID，例如 002-space-rocket>"
  exit 1
fi

INPUT="$1"
WORK_ID="$2"
OUT_DIR="public/data/works/${WORK_ID}"
mkdir -p "${OUT_DIR}"

EXT="${INPUT##*.}"
EXT_LOWER="$(echo "${EXT}" | tr '[:upper:]' '[:lower:]')"

case "${EXT_LOWER}" in
  heic|jpg|jpeg|png|webp)
    echo "正在压缩并转换实拍照片 -> ${OUT_DIR}/photo.jpg ..."
    sips -s format jpeg -s formatOptions 80 -Z 1200 "${INPUT}" --out "${OUT_DIR}/photo.jpg" >/dev/null
    echo "完成！文件大小：$(du -h "${OUT_DIR}/photo.jpg" | cut -f1)"
    ;;
  mov|mp4|m4v)
    if ! command -v ffmpeg >/dev/null 2>&1; then
      echo "未检测到 ffmpeg，请先安装（brew install ffmpeg）后再处理视频抽帧。"
      exit 1
    fi
    FRAMES_DIR="/tmp/magtiles-frames-${WORK_ID}"
    mkdir -p "${FRAMES_DIR}"
    DURATION="$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${INPUT}")"
    echo "正在从视频（时长 ${DURATION}s）均匀抽取 4 张多角度关键帧 -> ${FRAMES_DIR} ..."
    for i in 1 2 3 4; do
      TS="$(awk -v d="${DURATION}" -v n="${i}" 'BEGIN { printf "%.2f", d * (n - 0.5) / 4 }')"
      ffmpeg -y -ss "${TS}" -i "${INPUT}" -frames:v 1 -vf "scale=1200:-1" -q:v 3 "${FRAMES_DIR}/frame_${i}.jpg" -loglevel error
    done
    cp "${FRAMES_DIR}/frame_1.jpg" "${OUT_DIR}/photo.jpg"
    echo "完成！封面照已保存到 ${OUT_DIR}/photo.jpg，4 张多角度参考帧位于 ${FRAMES_DIR}/frame_*.jpg（可供 AI 建档观察）。"
    ;;
  *)
    echo "不支持的文件格式: .${EXT_LOWER}"
    exit 1
    ;;
esac
