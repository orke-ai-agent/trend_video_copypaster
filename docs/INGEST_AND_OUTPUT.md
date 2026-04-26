# Internal Intake And Output Guide

This is the shortest practical note for us when using this agent.

## What We Upload

Send one source video file to `POST /v1/video/research` in multipart form-data.

Required:

- `video`: the original `.mp4`, `.mov`, `.m4v`, or another ffmpeg-readable video file

Optional:

- `user_request`: extra wishes for adaptation, niche, audience, language, tone, CTA, or angle
- `make_unique`: `true` or `false`
- `increase_virality`: `true` or `false`
- `increase_retention`: `true` or `false`

## What The Agent Does

1. Saves the uploaded source video into a per-run folder.
2. Reads video metadata with `ffprobe`.
3. Splits the video timeline into 10 equal zones.
4. Takes 10 screenshots, one from each zone.
5. Extracts the audio track.
6. Splits long audio into transcription-safe chunks.
7. Sends the audio to OpenAI transcription and stores the verbatim spoken text.
8. Sends the 10 screenshots plus metadata to `gpt-5.4-mini`.
9. Gets a structured explanation of what the video is, what style it uses, and why it may retain attention.
10. Sends transcript + frame analysis + user wishes to `gpt-5.1`.
11. Gets a structured final script package designed as a unique version of the source concept.

## What We Get Back

The API response contains:

- `runId`
- `sourceFileName`
- `metadata`
- `transcript`
- `frameAnalysis`
- `finalScriptPackage`
- `artifactPaths`

## What Is Stored On Disk

Every run is stored in:

`storage/runs/<run_id>/`

Inside each run folder:

- `uploads/`: original uploaded video
- `frames/`: 10 extracted screenshots
- `audio/`: extracted audio and chunks
- `artifacts/transcript.json`: verbatim transcript
- `artifacts/frame_analysis.json`: vision research output
- `artifacts/final_script.json`: final generated script package
- `logs/events.jsonl`: all requests, responses, and errors

## Final Output We Care About Most

The key payload for downstream use is `finalScriptPackage`.

It includes:

- `detected_topic`
- `source_video_summary`
- `style_profile`
- `selected_hook_template`
- `virality_levers`
- `retention_levers`
- `uniqueness_strategy`
- `final_script`
- `shot_list`
- `on_screen_text`
- `cta`

## Default Product Behavior

- The agent unique-fies by default even if the user does not explicitly ask.
- The agent aims to strengthen virality and retention by default.
- The spoken transcript is stored separately and preserved as source research.
- The final output is JSON-first so another service can consume it directly.

## Good User Requests

Examples of strong `user_request` inputs:

- `Adapt this for SaaS founders and make the CTA softer.`
- `Keep the tension curve but rewrite it for fitness coaches.`
- `Make it more aggressive, faster, and more viral.`
- `Keep the structure, but change the examples for e-commerce brands.`
- `Return the final script in Spanish.`

## Practical Note

If we later want multiple output modes, this same pipeline can support:

- simple research only
- research + unique rewrite
- research + near-structure clone
- research + niche adaptation

The current version is already shaped for those modes, mostly through prompt changes rather than hardcoded logic.
