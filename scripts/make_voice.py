"""Tạo giọng MC cho game bằng VieNeu-TTS (https://github.com/pnnbao97/VieNeu-TTS).

    python scripts/make_voice.py                      # mọi câu trong scripts/voice-lines.json
    python scripts/make_voice.py --voice "Quốc Tuấn"  # đổi giọng
    python scripts/make_voice.py boss tipLike         # chỉ vài nhóm câu

Cần: pip install vieneu, và ffmpeg trong PATH. Chỉ cần chạy khi sửa lời hoặc đổi giọng.
Mỗi file được cắt khoảng lặng hai đầu và đưa về cùng một độ to.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from vieneu import Vieneu

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "game" / "voice"
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03"
FILTER = f"{TRIM},areverse,{TRIM},areverse,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.08"


def seconds(path):
    probe = ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]
    return float(subprocess.check_output(probe))


def main():
    config = json.loads((ROOT / "scripts" / "voice-lines.json").read_text(encoding="utf-8"))
    args = sys.argv[1:]
    voice = config["voice"]
    # Tempo above 1 reads a little faster, for a livelier MC. Pitch is unchanged.
    audio_filter = f"atempo={float(config.get('tempo', 1))},{FILTER}"
    if "--voice" in args:
        i = args.index("--voice")
        voice = args[i + 1]
        del args[i:i + 2]
    tts = Vieneu()
    names = [name for _, name in tts.list_preset_voices()]
    if voice not in names:
        raise SystemExit(f'Không có giọng "{voice}". Giọng hiện có: {names}')
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "lines.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))["lines"] if args and manifest_path.exists() else {}
    slow = []
    with tempfile.TemporaryDirectory() as tmp:
        for key, variants in config["lines"].items():
            if args and key not in args:
                continue
            manifest[key] = []
            for number, line in enumerate(variants, 1):
                target = OUT / f"{key}-{number}.mp3"
                # A take that drags usually has repeated or invented sounds: try again.
                limit = 1.0 + 0.42 * len(line["say"].split())
                best = None
                for attempt in range(4):
                    raw = Path(tmp) / f"{key}-{number}-{attempt}.wav"
                    mp3 = raw.with_suffix(".mp3")
                    tts.save(tts.infer(text=line["say"], voice=voice), raw)
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", audio_filter,
                                    "-ar", "48000", "-ac", "1", "-b:a", "96k", str(mp3)], check=True)
                    length = seconds(mp3)
                    if best is None or length < best[0]:
                        best = (length, mp3)
                    if length <= limit:
                        break
                target.write_bytes(best[1].read_bytes())
                if best[0] > limit:
                    slow.append(target.name)
                manifest[key].append({"file": f"/assets/game/voice/{target.name}", "text": line["show"],
                                      "seconds": round(best[0], 2)})
                print(f"{target.name}: {best[0]:.1f}s", flush=True)
    manifest_path.write_text(json.dumps({"voice": voice, "lines": manifest}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("Nên nghe lại vì đọc chậm hơn dự kiến:", ", ".join(slow) or "không có")


if __name__ == "__main__":
    main()
