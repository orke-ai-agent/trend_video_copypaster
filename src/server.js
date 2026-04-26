import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import express from "express";
import multer from "multer";

import { config } from "./config.js";
import { ensureDir, logEvent } from "./logger.js";
import {
  analyzeFrames,
  generateFinalScript,
  transcribeAudioChunks
} from "./openai-service.js";
import {
  extractAudioTrack,
  extractEvenFrames,
  probeVideo,
  splitAudioForTranscription
} from "./video-tools.js";

const app = express();
ensureDir(config.storageDir);
ensureDir(path.join(config.storageDir, "incoming"));

const upload = multer({
  dest: path.join(config.storageDir, "incoming")
});

app.use(express.json({ limit: "2mb" }));

app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    const logPath = path.join(config.storageDir, "server.jsonl");
    logEvent(logPath, "http_exchange", {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt
    });
  });
  next();
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/v1/video/research", upload.single("video"), async (req, res) => {
  const runId = randomUUID().replaceAll("-", "");
  const runDir = path.join(config.storageDir, "runs", runId);
  const uploadsDir = path.join(runDir, "uploads");
  const framesDir = path.join(runDir, "frames");
  const audioDir = path.join(runDir, "audio");
  const logsDir = path.join(runDir, "logs");
  const artifactsDir = path.join(runDir, "artifacts");
  const logPath = path.join(logsDir, "events.jsonl");

  for (const dirPath of [uploadsDir, framesDir, audioDir, logsDir, artifactsDir]) {
    ensureDir(dirPath);
  }

  try {
    if (!req.file) {
      throw new Error("Field 'video' is required.");
    }

    const sourceFileName = req.file.originalname || "uploaded_video.mp4";
    const sourcePath = path.join(uploadsDir, sourceFileName);
    fs.renameSync(req.file.path, sourcePath);

    const userRequest = req.body.user_request || "";
    const makeUnique = req.body.make_unique !== "false";
    const increaseVirality = req.body.increase_virality !== "false";
    const increaseRetention = req.body.increase_retention !== "false";

    logEvent(logPath, "http_request", {
      endpoint: "/v1/video/research",
      sourceFileName,
      contentType: req.file.mimetype,
      userRequest,
      makeUnique,
      increaseVirality,
      increaseRetention
    });

    const metadata = await probeVideo(sourcePath);
    const frames = await extractEvenFrames(sourcePath, framesDir, metadata.durationSeconds);

    let transcript = {
      fullText: "",
      language: null,
      segments: []
    };

    if (metadata.hasAudio) {
      const audioTrackPath = await extractAudioTrack(sourcePath, path.join(audioDir, "source_audio.m4a"));
      const audioChunks = await splitAudioForTranscription(audioTrackPath, path.join(audioDir, "chunks"));
      transcript = await transcribeAudioChunks(audioChunks, logPath);
    } else {
      logEvent(logPath, "audio_missing", {
        message: "Video has no audio track. Transcript is empty."
      });
    }

    const frameAnalysis = await analyzeFrames({
      metadata,
      frames,
      logPath
    });

    const finalScriptPackage = await generateFinalScript({
      metadata,
      transcript,
      frameAnalysis,
      userRequest,
      makeUnique,
      increaseVirality,
      increaseRetention,
      logPath
    });

    const transcriptPath = path.join(artifactsDir, "transcript.json");
    const frameAnalysisPath = path.join(artifactsDir, "frame_analysis.json");
    const finalScriptPath = path.join(artifactsDir, "final_script.json");

    fs.writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2));
    fs.writeFileSync(frameAnalysisPath, JSON.stringify(frameAnalysis, null, 2));
    fs.writeFileSync(finalScriptPath, JSON.stringify(finalScriptPackage, null, 2));

    const responsePayload = {
      runId,
      sourceFileName,
      metadata,
      transcript,
      frameAnalysis,
      finalScriptPackage,
      artifactPaths: {
        runDir,
        transcript: transcriptPath,
        frameAnalysis: frameAnalysisPath,
        finalScript: finalScriptPath,
        logs: logPath
      }
    };

    logEvent(logPath, "http_response", {
      endpoint: "/v1/video/research",
      statusCode: 200,
      runId,
      response: responsePayload
    });

    res.json(responsePayload);
  } catch (error) {
    logEvent(logPath, "error", {
      runId,
      message: error.message,
      stack: error.stack
    });
    res.status(500).json({
      error: "Video research failed",
      message: error.message,
      runId
    });
  }
});

app.listen(config.appPort, config.appHost, () => {
  console.log(`Video Trending Copy Agent listening on http://${config.appHost}:${config.appPort}`);
});
