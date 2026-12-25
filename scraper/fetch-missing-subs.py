# scraper/fetch-missing-subs.py
# Докачивает недостающие транскрипты плейлиста через youtube-transcript-api
# (обходит 429 timedtext-эндпоинта yt-dlp). Пишет <videoId>.en.vtt в youtube-subs/.
#
#   python scraper/fetch-missing-subs.py

import json
import os
import re
import sys
import time

from youtube_transcript_api import YouTubeTranscriptApi

ROOT = os.path.dirname(os.path.abspath(__file__))
PLAYLIST_META = os.path.join(ROOT, "yt-playlist.json")
SUBS_DIR = os.path.join(ROOT, "youtube-subs")


def fmt_ts(sec):
    ms = int(round((sec - int(sec)) * 1000))
    sec = int(sec)
    h, sec = divmod(sec, 3600)
    m, s = divmod(sec, 60)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def to_vtt(snippets):
    lines = ["WEBVTT", ""]
    for sn in snippets:
        text = sn.text.replace("\n", " ").strip()
        if not text:
            continue
        start = sn.start
        end = start + (sn.duration or 2.0)
        lines.append(f"{fmt_ts(start)} --> {fmt_ts(end)}")
        lines.append(text)
        lines.append("")
    return "\n".join(lines)


def main():
    pl = json.load(open(PLAYLIST_META, encoding="utf-8"))
    ids = [e["id"] for e in pl["entries"]]
    os.makedirs(SUBS_DIR, exist_ok=True)
    have = {f[: -len(".en.vtt")] for f in os.listdir(SUBS_DIR) if f.endswith(".en.vtt")}
    missing = [i for i in ids if i not in have]
    print(f"всего {len(ids)}, есть {len(have & set(ids))}, качаем {len(missing)}")

    api = YouTubeTranscriptApi()
    ok, failed = 0, []
    for n, vid in enumerate(missing, 1):
        try:
            t = api.fetch(vid, languages=["en", "en-US", "en-GB"])
            with open(os.path.join(SUBS_DIR, f"{vid}.en.vtt"), "w", encoding="utf-8") as f:
                f.write(to_vtt(list(t)))
            ok += 1
            print(f"[{n}/{len(missing)}] OK {vid}")
        except Exception as e:
            failed.append(vid)
            print(f"[{n}/{len(missing)}] FAIL {vid}: {type(e).__name__} {e}")
        time.sleep(1.5)

    print(f"\nГотово: {ok}, ошибок: {len(failed)}")
    if failed:
        print("не удалось:", ", ".join(failed))
        sys.exit(2)


if __name__ == "__main__":
    main()
