# -*- coding: utf-8 -*-
"""Транскрибация аудио через Yandex SpeechKit (sync API, чанки по ~29 сек).

Вход:  youtube-audio/<videoId>.m4a
Выход: youtube-subs/<videoId>.en.vtt  (одна реплика = один чанк)

Ключи читаются из ../api-keys.local.json (yandex.api_key, yandex.folder_id).
Запуск:  python speechkit-transcribe.py [videoId ...]   (без аргументов — все m4a без готового vtt)
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
import urllib.error

import imageio_ffmpeg

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "youtube-audio")
SUBS_DIR = os.path.join(ROOT, "youtube-subs")
KEYS_PATH = os.path.join(ROOT, "..", "api-keys.local.json")
CHUNK_SEC = 29
API_URL = "https://stt.api.cloud.yandex.net/speech/v1/stt:recognize"

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def load_keys():
    with open(KEYS_PATH, encoding="utf-8") as f:
        data = json.load(f)
    return data["yandex"]["api_key"], data["yandex"]["folder_id"]


def to_ogg(src, dst, start=0, duration=None):
    """m4a -> ogg/opus 48kHz mono 48k (формат SpeechKit oggopus)."""
    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
           "-ss", str(start), "-i", src,
           "-vn", "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "48k"]
    if duration:
        cmd += ["-t", str(duration)]
    cmd.append(dst)
    subprocess.run(cmd, check=True)


def duration_of(src):
    out = subprocess.run(
        [FFMPEG, "-hide_banner", "-i", src],
        capture_output=True, text=True).stderr
    for line in out.splitlines():
        if "Duration:" in line:
            hms = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = hms.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    raise RuntimeError(f"Не удалось узнать длительность {src}")


def recognize(ogg_path, api_key, folder_id):
    with open(ogg_path, "rb") as f:
        body = f.read()
    # folderId не передаём: для сервисного аккаунта SpeechKit сам берёт его каталог
    url = f"{API_URL}?lang=en-US&format=oggopus&sampleRateHertz=48000"
    req = urllib.request.Request(url, data=body, method="POST", headers={
        "Authorization": f"Api-Key {api_key}",
        "Content-Type": "application/octet-stream",
    })
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: {e.read().decode('utf-8', 'replace')[:300]}")
    if "error_code" in data:
        raise RuntimeError(str(data))
    return data.get("result", "").strip()


def ts(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"


def transcribe(video_id, api_key, folder_id, smoke=False):
    src = os.path.join(AUDIO_DIR, f"{video_id}.m4a")
    total = duration_of(src)
    print(f"[{video_id}] длительность {total:.0f} сек")
    tmp = os.path.join(AUDIO_DIR, "_chunk.ogg")
    cues = []
    pos = 0.0
    while pos < total:
        to_ogg(src, tmp, start=pos, duration=CHUNK_SEC)
        text = recognize(tmp, api_key, folder_id)
        end = min(pos + CHUNK_SEC, total)
        print(f"  {ts(pos)}-{ts(end)}: {text[:80]}")
        if text:
            cues.append((pos, end, text))
        if smoke:
            break
        pos += CHUNK_SEC
        time.sleep(0.3)
    if os.path.exists(tmp):
        os.remove(tmp)
    if smoke:
        return cues
    out = os.path.join(SUBS_DIR, f"{video_id}.en.vtt")
    with open(out, "w", encoding="utf-8") as f:
        f.write("WEBVTT\n\n")
        for i, (a, b, text) in enumerate(cues, 1):
            f.write(f"{i}\n{ts(a)} --> {ts(b)}\n{text}\n\n")
    print(f"[{video_id}] готово -> {out} ({len(cues)} реплик)")


def main():
    api_key, folder_id = load_keys()
    smoke = "--smoke" in sys.argv
    ids = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not ids:
        ids = sorted(
            fn[:-4] for fn in os.listdir(AUDIO_DIR)
            if fn.endswith(".m4a")
            and not os.path.exists(os.path.join(SUBS_DIR, fn[:-4] + ".en.vtt")))
    if not ids:
        print("Нечего делать: для всех m4a уже есть vtt")
        return
    for vid in ids:
        try:
            transcribe(vid, api_key, folder_id, smoke=smoke)
        except Exception as e:
            print(f"[{vid}] ОШИБКА: {e}")
            if smoke:
                raise
        if smoke:
            break


if __name__ == "__main__":
    main()
