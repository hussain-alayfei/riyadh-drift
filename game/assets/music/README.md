# Music of the game

`drift`, `riyadh` and `night` were written for this game in `tools/make_music.py` (pure code, no samples, nobody else's song).

## Add your own track

1. Put the file in this folder. `mp3`, `m4a`, `ogg` and `wav` all work. Use a simple name: `mysong.mp3`.
2. Open `tracks.json` and add one line inside the list, with a comma after the entry before it:

```json
{ "id": "mysong", "ar": "اسم الأغنية", "file": "mysong.mp3" }
```

That is all. The game plays the list from top to bottom, then starts again. The order in the file is the order in the game.

| Field | Needed | What it does |
|---|---|---|
| `file` | yes | name of the file in this folder |
| `ar` | no | name shown in the menu |
| `id` | no | short name for the code |
| `gain` | no | volume of this file, `0.9` if left out. A loud studio master sits well at `0.7` |
| `bpm`, `root`, `scale`, `loop`, `layer`, `layerLoop` | no | only for tracks that loop without a gap; `make_music.py` fills them in |

A file with `loop` (start and end in seconds) repeats for ever. It can also have a second file, `layer`, that is mixed in only during a drift;
it must have the same tempo and be a whole number of bars long.

A spelling mistake in `tracks.json` cannot stop the game: it runs without music and says why in the browser's console (F12).

## Make our three tracks again

`uv run --with numpy --with scipy python -X utf8 tools/make_music.py drift` (then `riyadh`, `night`, and last `list`, which writes `tracks.json` and keeps your own entries).
