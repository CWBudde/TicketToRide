---
name: gfx-imagegen
description: Use when generating or regenerating the painted board art for the TicketToRide maps (apps/web/src/assets/maps/*.webp), or when asked to run imagegen "on the gfx machine". Claude cannot make images itself; this runs Codex's built-in image tool over ssh on the owner's gfx machine.
---

# Painted map art through Codex on the gfx machine

Adapted from the meko-pinball / Historyline skills. Run from the repo root with
`K=.claude/skills/gfx-imagegen`.

## Hard rules

- **Never run a local `codex`.** Images come only from Codex on the gfx machine via `$K/scripts/gen.sh`.
- Configuration: `art/pipeline/gfx.env` (git-ignored; template `gfx.env.example`). The remote base
  directory (`~/gfx-work/tickettoride`) must exist; `gen.sh` never creates it and writes only
  `build/review/gen-<date>/` inside it. Delete nothing there without the owner's approval.
- At most three Codex runs at once (shared machine); `gen.sh` waits for a slot. 1–3 min per image:
  run with `run_in_background`.
- Each try gets a new id (`ns-01`, `ns-01b`, `ns-02`); never `GEN_FORCE=1` for a retry. At most 4 tries.

## How the art lines up with the board

Every image covers the square world rectangle `ART_RECT` (`apps/web/src/components/Board/backdrop/art.ts`,
x −80…1080, y −140…1020) and is generated against a **layout guide** of the warped vector backdrop at
the same framing:

```sh
bun apps/web/scripts/art-guides.ts build/review/gen-<date>/guides
for f in build/review/gen-<date>/guides/*.svg; do rsvg-convert -w 1024 -h 1024 "$f" -o "${f%.svg}.png"; done
```

Attach the guide as image 1. Art is keyed by map id (hannover and hannover-fun share geography but not
the station layout), so a map whose station positions change needs new art; `artFor` falls back to the
vector backdrop when the layout no longer matches.

## Prompt

`art/prompts/style.txt` is the shared style block (dark slate palette with RGB targets, square
full-bleed canvas, the avoid line: no text, roads, rails, markers or frame). A prompt is that block, a
blank line, then the map's subject paragraph from `art/prompts/<map>.txt`, which names what each guide
colour is and how to paint the white ground:

```sh
cat art/prompts/style.txt - art/prompts/niedersachsen.txt </dev/null > build/review/gen-<date>/ns/ns-01-prompt.txt
```

## Measure, pick, install

```sh
sh $K/scripts/gen.sh ns-01 build/review/gen-<date>/ns/ns-01-prompt.txt build/review/gen-<date>/guides/niedersachsen-guide.png
```

Check the real canvas size (`file x.png`), that it is square and has no text or frame, and overlay it on
the guide to check alignment. Install a pick as WebP:

```sh
cwebp -q 82 build/review/gen-<date>/ns/ns-01.png -o apps/web/src/assets/maps/niedersachsen.webp
```

Keep a `review.md` per group (git-ignored under `build/`) with each try's change, stats and verdict.
