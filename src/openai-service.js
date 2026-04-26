import fs from "node:fs";
import OpenAI from "openai";

import { config } from "./config.js";
import { logEvent } from "./logger.js";
import { loadPrompt } from "./prompts.js";

const client = new OpenAI({
  apiKey: config.openaiApiKey
});

function imageToDataUrl(imagePath) {
  const bytes = fs.readFileSync(imagePath);
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

export async function transcribeAudioChunks(audioChunks, logPath) {
  const fullTextParts = [];
  const segments = [];
  let language = null;
  let offsetSeconds = 0;

  for (const [index, chunkPath] of audioChunks.entries()) {
    const response = await client.audio.transcriptions.create({
      file: fs.createReadStream(chunkPath),
      model: config.openaiTranscribeModel,
      response_format: "verbose_json"
    });

    logEvent(logPath, "openai_transcription_response", {
      chunkIndex: index + 1,
      model: config.openaiTranscribeModel,
      response
    });

    if (response.text?.trim()) {
      fullTextParts.push(response.text.trim());
    }

    if (!language && response.language) {
      language = response.language;
    }

    for (const segment of response.segments || []) {
      segments.push({
        index: segments.length + 1,
        startSeconds: Number(segment.start || 0) + offsetSeconds,
        endSeconds: Number(segment.end || 0) + offsetSeconds,
        text: (segment.text || "").trim()
      });
    }

    if (segments.length > 0) {
      offsetSeconds = segments[segments.length - 1].endSeconds;
    }
  }

  return {
    fullText: fullTextParts.join("\n").trim(),
    language,
    segments
  };
}

export async function analyzeFrames({ metadata, frames, logPath }) {
  const content = [
    {
      type: "input_text",
      text: JSON.stringify({
        task: "Analyze the screenshots from one source short-form video.",
        metadata,
        frameTimestampsSeconds: frames.map((frame) => ({
          frameIndex: frame.frameIndex,
          timestampSeconds: frame.timestampSeconds
        }))
      })
    }
  ];

  for (const frame of frames) {
    content.push({
      type: "input_image",
      image_url: imageToDataUrl(frame.path)
    });
  }

  logEvent(logPath, "openai_frame_request", {
    model: config.openaiFrameModel,
    frameCount: frames.length,
    promptName: "frame_analysis.txt"
  });

  const response = await client.responses.create({
    model: config.openaiFrameModel,
    reasoning: { effort: "low" },
    input: [
      {
        role: "system",
        content: [{ type: "input_text", text: loadPrompt("frame_analysis.txt") }]
      },
      {
        role: "user",
        content
      }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "frame_analysis",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            video_type: { type: "string" },
            core_topic: { type: "string" },
            likely_goal: { type: "string" },
            target_audience: { type: "string" },
            visual_style: { type: "string" },
            editing_style: { type: "string" },
            pacing: { type: "string" },
            emotional_arc: { type: "string" },
            hook_observation: { type: "string" },
            scene_progression: { type: "string" },
            retention_drivers: { type: "array", items: { type: "string" } },
            virality_drivers: { type: "array", items: { type: "string" } },
            unique_mechanics: { type: "array", items: { type: "string" } },
            cta_or_payoff: { type: "string" },
            concise_summary: { type: "string" },
            frame_notes: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  frame_index: { type: "integer" },
                  note: { type: "string" }
                },
                required: ["frame_index", "note"]
              }
            }
          },
          required: [
            "video_type",
            "core_topic",
            "likely_goal",
            "target_audience",
            "visual_style",
            "editing_style",
            "pacing",
            "emotional_arc",
            "hook_observation",
            "scene_progression",
            "retention_drivers",
            "virality_drivers",
            "unique_mechanics",
            "cta_or_payoff",
            "concise_summary",
            "frame_notes"
          ]
        }
      }
    }
  });

  logEvent(logPath, "openai_frame_response", {
    model: config.openaiFrameModel,
    responseText: response.output_text
  });

  return JSON.parse(response.output_text);
}

export async function generateFinalScript({
  metadata,
  transcript,
  frameAnalysis,
  userRequest,
  makeUnique,
  increaseVirality,
  increaseRetention,
  logPath
}) {
  logEvent(logPath, "openai_script_request", {
    model: config.openaiScriptModel,
    promptName: "final_script.txt",
    flags: {
      makeUnique,
      increaseVirality,
      increaseRetention
    }
  });

  const response = await client.responses.create({
    model: config.openaiScriptModel,
    reasoning: { effort: "medium" },
    input: [
      {
        role: "system",
        content: [{ type: "input_text", text: loadPrompt("final_script.txt") }]
      },
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: JSON.stringify({
              sourceVideoMetadata: metadata,
              verbatimTranscript: transcript,
              frameAnalysis,
              userRequest,
              makeUnique,
              increaseVirality,
              increaseRetention
            })
          }
        ]
      }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "final_script_package",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            detected_topic: { type: "string" },
            source_video_summary: { type: "string" },
            style_profile: { type: "string" },
            selected_hook_template: { type: "string" },
            virality_levers: { type: "array", items: { type: "string" } },
            retention_levers: { type: "array", items: { type: "string" } },
            uniqueness_strategy: { type: "string" },
            final_script: { type: "string" },
            shot_list: { type: "array", items: { type: "string" } },
            on_screen_text: { type: "array", items: { type: "string" } },
            cta: { type: "string" }
          },
          required: [
            "detected_topic",
            "source_video_summary",
            "style_profile",
            "selected_hook_template",
            "virality_levers",
            "retention_levers",
            "uniqueness_strategy",
            "final_script",
            "shot_list",
            "on_screen_text",
            "cta"
          ]
        }
      }
    }
  });

  logEvent(logPath, "openai_script_response", {
    model: config.openaiScriptModel,
    responseText: response.output_text
  });

  return JSON.parse(response.output_text);
}
