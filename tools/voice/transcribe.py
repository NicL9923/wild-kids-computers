"""The speech recognizers, as a worker the Node tools talk to.

Each request is one JSON line on stdin and gets one JSON line on stdout:

    {"model": "words" | "sounds", "windows": [["a.ogg", "b.ogg"], ["c.ogg"]], "gapMs": 600}
    {"texts": ["heard in the first window", "heard in the second"]}

The clips of a window are joined with `gapMs` of silence between them and transcribed together,
which is many times faster than one at a time. A request with `consonantMs` holds a consonant and
a vowel in each window, and runs that much of the consonant straight into the vowel. "words" is Whisper large-v3-turbo (MIT), run by
CTranslate2 (MIT) with 8-bit weights, several times faster on a CPU than PyTorch. "sounds" is a
wav2vec2 phoneme recognizer (Apache-2.0) for the letter sounds, because Whisper writes words, not
sounds. All comparing happens in Node (transcripts.ts), where it is unit-tested.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import ctranslate2
import numpy as np
import torch
from huggingface_hub import snapshot_download
from transformers import AutoModelForCTC, AutoProcessor, WhisperProcessor

# Pinned revisions, so a model update never changes a verdict unnoticed.
WORDS = ("mobiuslabsgmbh/faster-whisper-large-v3-turbo", "0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf")
TOKENIZER = ("openai/whisper-large-v3-turbo", "41f01f3fe87f28c78e2fbf8b568835947dd65ed9")
SOUNDS = ("facebook/wav2vec2-lv-60-espeak-cv-ft", "ae45363bf3413b374fecd9dc8bc1df0e24c3b7f4")
RATE = 16000
PAD = np.zeros(RATE // 4, np.float32)
BATCH = 4
# `WKC_VOICE_DEVICE=cuda` hears the words on an NVIDIA card, with the same model and 8-bit weights.
DEVICE = os.environ.get("WKC_VOICE_DEVICE", "cpu")
COMPUTE = "int8_float16" if DEVICE == "cuda" else "int8"
# Anything quieter than this is the silence around a clip.
SILENCE = 0.01
OVERLAP = RATE * 30 // 1000


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "pipe:1"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def join(paths: list[str], gap_ms: int) -> np.ndarray:
    gap = np.zeros(RATE * gap_ms // 1000, np.float32)
    parts = [PAD]
    # Most of a decode is starting ffmpeg, so the clips are decoded side by side.
    with ThreadPoolExecutor(4) as pool:
        for index, samples in enumerate(pool.map(decode, paths)):
            if index:
                parts.append(gap)
            parts.append(samples)
    parts.append(PAD)
    return np.concatenate(parts)


def sound(path: str, peak: float) -> np.ndarray:
    """A clip without the silence around it, at the given peak."""
    samples = decode(path)
    loud = np.flatnonzero(np.abs(samples) > SILENCE)
    if not loud.size:
        return np.zeros(OVERLAP, np.float32)
    samples = samples[loud[0] : loud[-1] + 1]
    return samples * np.float32(peak / np.abs(samples).max())


def run_into(consonant: str, vowel: str, consonant_ms: int) -> np.ndarray:
    """The start of a consonant crossfaded into a vowel, a little louder than it."""
    head = sound(consonant, 0.3)[: RATE * consonant_ms // 1000]
    tail = sound(vowel, 0.5)
    ramp = np.linspace(0, 1, OVERLAP, dtype=np.float32)
    middle = head[-OVERLAP:] * (1 - ramp) + tail[:OVERLAP] * ramp
    return np.concatenate([PAD, head[:-OVERLAP], middle, tail[OVERLAP:], PAD])


class Words:
    def __init__(self, threads: int, lang: str = "en") -> None:
        self.processor = WhisperProcessor.from_pretrained(TOKENIZER[0], revision=TOKENIZER[1])
        self.model = ctranslate2.models.Whisper(
            snapshot_download(WORDS[0], revision=WORDS[1]),
            device=DEVICE,
            compute_type=COMPUTE,
            intra_threads=threads,
        )
        tokens = ["<|startoftranscript|>", f"<|{lang}|>", "<|transcribe|>", "<|notimestamps|>"]
        self.prompt = self.processor.tokenizer.convert_tokens_to_ids(tokens)

    def transcribe(self, audio: list[np.ndarray]) -> list[str]:
        texts = []
        for start in range(0, len(audio), BATCH):
            batch = audio[start : start + BATCH]
            features = self.processor(batch, sampling_rate=RATE, return_tensors="np").input_features
            results = self.model.generate(
                ctranslate2.StorageView.from_array(np.ascontiguousarray(features, np.float32)),
                [self.prompt] * len(batch),
                beam_size=1,
                max_length=448,
            )
            texts.extend(
                self.processor.tokenizer.decode(result.sequences_ids[0], skip_special_tokens=True).strip()
                for result in results
            )
        return texts


class Sounds:
    def __init__(self) -> None:
        self.processor = AutoProcessor.from_pretrained(SOUNDS[0], revision=SOUNDS[1])
        self.model = AutoModelForCTC.from_pretrained(SOUNDS[0], revision=SOUNDS[1]).eval()

    def transcribe(self, audio: list[np.ndarray]) -> list[str]:
        texts = []
        for samples in audio:
            values = self.processor(samples, sampling_rate=RATE, return_tensors="pt").input_values
            with torch.no_grad():
                ids = self.model(values).logits.argmax(-1)
            texts.append(self.processor.batch_decode(ids)[0].strip())
        return texts


def main() -> None:
    threads = int(sys.argv[1])
    lang = sys.argv[2] if len(sys.argv) > 2 else "en"
    torch.set_num_threads(threads)
    loaded: dict[str, Words | Sounds] = {}
    # Anything a library prints must not break the protocol, so replies go to the real stdout.
    reply = sys.stdout
    sys.stdout = sys.stderr
    print(json.dumps({"ready": True}), file=reply, flush=True)
    for line in sys.stdin:
        request = json.loads(line)
        name = request["model"]
        if name not in loaded:
            loaded[name] = Words(threads, lang) if name == "words" else Sounds()
        consonant_ms = request.get("consonantMs")
        audio = [
            join(paths, request["gapMs"]) if consonant_ms is None else run_into(paths[0], paths[1], consonant_ms)
            for paths in request["windows"]
        ]
        print(json.dumps({"texts": loaded[name].transcribe(audio)}), file=reply, flush=True)


if __name__ == "__main__":
    main()
