# API Documentation

## Overview

This service accepts a source video, researches it with multimodal OpenAI models, and returns a structured JSON package for creating a new script inspired by that video.

Base local URL:

`http://127.0.0.1:8080`

## Endpoints

### `GET /health`

Simple health check.

Response:

```json
{
  "status": "ok"
}
```

### `POST /v1/video/research`

Main endpoint for ingesting a source video and generating research plus a final script package.

Content type:

`multipart/form-data`

## Request Fields

### Required

- `video`

Accepted meaning:

- one uploaded source video file

### Optional

- `user_request`
- `make_unique`
- `increase_virality`
- `increase_retention`

Field behavior:

- `user_request`: extra instructions for the final script
- `make_unique`: defaults to `true`
- `increase_virality`: defaults to `true`
- `increase_retention`: defaults to `true`

## Example Request

```bash
curl -X POST http://127.0.0.1:8080/v1/video/research \
  -F "video=@/absolute/path/to/source-video.mp4" \
  -F "user_request=Adapt this for AI agencies and make the CTA more direct." \
  -F "make_unique=true" \
  -F "increase_virality=true" \
  -F "increase_retention=true"
```

## Processing Flow

1. Save uploaded file.
2. Read metadata with `ffprobe`.
3. Extract 10 evenly spaced screenshots.
4. Extract audio.
5. Chunk audio if needed.
6. Transcribe speech with OpenAI.
7. Analyze screenshots with `gpt-5.4-mini`.
8. Generate the final script package with `gpt-5.1`.
9. Save all artifacts and logs.
10. Return one JSON response.

## Success Response Shape

```json
{
  "runId": "string",
  "sourceFileName": "string",
  "metadata": {
    "durationSeconds": 0,
    "width": 0,
    "height": 0,
    "fps": 0,
    "hasAudio": true,
    "audioCodec": "string",
    "videoCodec": "string"
  },
  "transcript": {
    "fullText": "string",
    "language": "string",
    "segments": [
      {
        "index": 1,
        "startSeconds": 0,
        "endSeconds": 0,
        "text": "string"
      }
    ]
  },
  "frameAnalysis": {
    "video_type": "string",
    "core_topic": "string",
    "likely_goal": "string",
    "target_audience": "string",
    "visual_style": "string",
    "editing_style": "string",
    "pacing": "string",
    "emotional_arc": "string",
    "hook_observation": "string",
    "scene_progression": "string",
    "retention_drivers": ["string"],
    "virality_drivers": ["string"],
    "unique_mechanics": ["string"],
    "cta_or_payoff": "string",
    "concise_summary": "string",
    "frame_notes": [
      {
        "frame_index": 1,
        "note": "string"
      }
    ]
  },
  "finalScriptPackage": {
    "detected_topic": "string",
    "source_video_summary": "string",
    "style_profile": "string",
    "selected_hook_template": "string",
    "virality_levers": ["string"],
    "retention_levers": ["string"],
    "uniqueness_strategy": "string",
    "final_script": "string",
    "shot_list": ["string"],
    "on_screen_text": ["string"],
    "cta": "string"
  },
  "artifactPaths": {
    "runDir": "string",
    "transcript": "string",
    "frameAnalysis": "string",
    "finalScript": "string",
    "logs": "string"
  }
}
```

## Error Response Shape

```json
{
  "error": "Video research failed",
  "message": "string",
  "runId": "string"
}
```

## Artifact Contract

Each successful run writes files into:

`storage/runs/<run_id>/`

Expected artifacts:

- uploaded source video
- 10 screenshots
- extracted audio
- audio chunks
- transcript JSON
- frame analysis JSON
- final script JSON
- event logs in JSONL

## Logging

The service logs:

- incoming request metadata
- OpenAI transcription responses
- OpenAI frame-analysis request and response
- OpenAI final-script request and response
- HTTP success responses
- all caught errors

Primary per-run log file:

`storage/runs/<run_id>/logs/events.jsonl`

Global server request log:

`storage/server.jsonl`

## Notes For Integrators

- The transcript is stored verbatim as source research.
- The final script is designed to be unique by default.
- If the caller passes no extra request, the service still tries to produce a stronger, more viral, more retainable variant.
- The response is already JSON-shaped for downstream automation.
