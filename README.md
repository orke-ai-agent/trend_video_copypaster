# Video Trending Copy Agent

Prompt-first Node.js API service that:

- accepts a video upload;
- extracts 10 evenly distributed screenshots;
- transcribes the spoken track;
- asks a vision model to explain what the video is, how it works, and what makes it effective;
- asks a script model to produce a unique script inspired by the source and the user's extra instructions;
- returns structured JSON and stores all research artifacts and logs per run.

## Stack

- Express for the API layer
- FFmpeg / FFprobe for local media slicing
- OpenAI `gpt-4o-mini-transcribe` for speech-to-text
- OpenAI `gpt-5.4-mini` for frame research
- OpenAI `gpt-5.1` for final script generation

## Docs

- [Internal intake and output guide](/Users/ruslan/ideas/VIDEO_TRENDING_COPY_AGENT/docs/INGEST_AND_OUTPUT.md)
- [API documentation](/Users/ruslan/ideas/VIDEO_TRENDING_COPY_AGENT/docs/API.md)

## Run

```bash
npm install
npm start
```

## Request

`POST /v1/video/research`

Multipart form fields:

- `video`: source video file
- `user_request`: optional extra instructions
- `make_unique`: optional boolean, defaults to `true`
- `increase_virality`: optional boolean, defaults to `true`
- `increase_retention`: optional boolean, defaults to `true`

Example:

```bash
curl -X POST http://127.0.0.1:8080/v1/video/research \
  -F "video=@/absolute/path/to/video.mp4" \
  -F "user_request=Keep the same pacing, but adapt it for AI productivity founders." \
  -F "make_unique=true" \
  -F "increase_virality=true" \
  -F "increase_retention=true"
```

## Output

The API returns JSON with:

- source video metadata
- verbatim transcript
- frame-based research summary
- chosen viral template
- final generated script package
- paths to stored artifacts

Every run writes artifacts and logs into `storage/runs/<run_id>/`.
