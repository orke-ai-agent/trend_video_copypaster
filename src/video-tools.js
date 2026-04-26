import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(new Error(`${command} failed with code ${code}: ${stderr}`));
    });
  });
}

export async function probeVideo(videoPath) {
  const { stdout } = await runCommand("ffprobe", [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_streams",
    "-show_format",
    videoPath
  ]);

  const payload = JSON.parse(stdout);
  const streams = payload.streams || [];
  const videoStream = streams.find((stream) => stream.codec_type === "video");
  const audioStream = streams.find((stream) => stream.codec_type === "audio");

  if (!videoStream) {
    throw new Error("Uploaded file does not contain a video stream.");
  }

  let fps = null;
  if (videoStream.avg_frame_rate && videoStream.avg_frame_rate !== "0/0") {
    const [numerator, denominator] = videoStream.avg_frame_rate.split("/").map(Number);
    fps = denominator ? numerator / denominator : null;
  }

  return {
    durationSeconds: Number(payload.format.duration),
    width: Number(videoStream.width),
    height: Number(videoStream.height),
    fps,
    hasAudio: Boolean(audioStream),
    audioCodec: audioStream?.codec_name || null,
    videoCodec: videoStream.codec_name || null
  };
}

export async function extractEvenFrames(videoPath, outputDir, durationSeconds) {
  fs.mkdirSync(outputDir, { recursive: true });
  const step = durationSeconds / 10;
  const frames = [];

  for (let index = 0; index < 10; index += 1) {
    const timestampSeconds = Math.min(durationSeconds, index * step + step / 2);
    const framePath = path.join(outputDir, `frame_${String(index + 1).padStart(2, "0")}.jpg`);

    await runCommand("ffmpeg", [
      "-y",
      "-ss",
      timestampSeconds.toFixed(3),
      "-i",
      videoPath,
      "-frames:v",
      "1",
      "-q:v",
      "2",
      framePath
    ]);

    frames.push({
      frameIndex: index + 1,
      timestampSeconds,
      path: framePath
    });
  }

  return frames;
}

export async function extractAudioTrack(videoPath, audioPath) {
  fs.mkdirSync(path.dirname(audioPath), { recursive: true });
  await runCommand("ffmpeg", [
    "-y",
    "-i",
    videoPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-c:a",
    "aac",
    audioPath
  ]);
  return audioPath;
}

export async function splitAudioForTranscription(audioPath, outputDir, chunkSeconds = 480) {
  fs.mkdirSync(outputDir, { recursive: true });
  const { stdout } = await runCommand("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "json",
    audioPath
  ]);

  const durationSeconds = Number(JSON.parse(stdout).format.duration);
  const chunkCount = Math.max(1, Math.ceil(durationSeconds / chunkSeconds));
  const chunks = [];

  for (let index = 0; index < chunkCount; index += 1) {
    const chunkPath = path.join(outputDir, `audio_chunk_${String(index + 1).padStart(2, "0")}.m4a`);
    await runCommand("ffmpeg", [
      "-y",
      "-ss",
      String(index * chunkSeconds),
      "-t",
      String(chunkSeconds),
      "-i",
      audioPath,
      "-c",
      "copy",
      chunkPath
    ]);
    chunks.push(chunkPath);
  }

  return chunks;
}
