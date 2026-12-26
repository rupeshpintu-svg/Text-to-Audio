import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Modality } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Helper to initialize Gemini client with server environment key or user-provided key
function getGeminiClient(providedApiKey?: string): GoogleGenAI {
  const apiKey = (providedApiKey || process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error(
      "No Gemini API key available. Please configure GEMINI_API_KEY in the environment or provide a key in the application."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

/**
 * Converts raw PCM buffer (16-bit signed, mono, 24000Hz) into a valid RIFF/WAV Buffer
 */
function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1, bitDepth = 16): Buffer {
  // Check if buffer is already a WAV file (starts with 'RIFF')
  if (pcmBuffer.length >= 12 && pcmBuffer.toString("ascii", 0, 4) === "RIFF") {
    return pcmBuffer;
  }

  const byteRate = (sampleRate * numChannels * bitDepth) / 8;
  const blockAlign = (numChannels * bitDepth) / 8;
  const subChunk2Size = pcmBuffer.length;
  const chunkSize = 36 + subChunk2Size;

  const header = Buffer.alloc(44);

  // RIFF chunk descriptor
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(chunkSize, 4);
  header.write("WAVE", 8, "ascii");

  // "fmt " sub-chunk
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // Subchunk1Size for PCM
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);

  // "data" sub-chunk
  header.write("data", 36, "ascii");
  header.writeUInt32LE(subChunk2Size, 40);

  return Buffer.concat([header, pcmBuffer]);
}

// 1. Health check & configuration API
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    engine: "Gemini 3.8 TTS",
    models: [
      "gemini-3.8-live",
      "gemini-3.8-flash-tts",
      "gemini-3.8-flash-lite-tts",
      "gemini-3.1-flash-tts",
      "gemini-2.5-flash-tts",
      "gemini-3-flash-live",
    ],
    defaultModel: "gemini-3.8-flash-tts",
    hasServerKey: !!process.env.GEMINI_API_KEY,
  });
});

// 2. Generate Expressive TTS API (Gemini 3.8 TTS Engine)
app.post("/api/tts/generate", async (req, res) => {
  try {
    const {
      mode = "single",
      text,
      voice = "Charon",
      emotion = "Documentary Awe",
      intensity = "Expressive",
      cadence = "Documentary Gravitas",
      pitch = "Warm & Resonant",
      direction = "",
      documentaryStyle = "",
      model,
      // For dialogue mode
      speakers = [],
      dialogueLines = [],
      apiKey,
    } = req.body;

    const userApiKey =
      (req.headers["x-gemini-api-key"] as string) ||
      (req.headers["authorization"]?.replace(/^Bearer\s+/i, "")) ||
      apiKey ||
      process.env.GEMINI_API_KEY;

    const ai = getGeminiClient(userApiKey);

    // Determine optimal Gemini 3.8 TTS model
    // gemini-3.8-flash-tts for dual speaker screenplay, voice design, and rich vocal burst tags (<breath>, <pause>, |mhm|)
    // gemini-3.8-flash-lite-tts for fast, high-efficiency single speaker
    let selectedModel = model;
    if (!selectedModel) {
      if (mode === "dialogue") {
        selectedModel = "gemini-3.8-flash-tts";
      } else if (
        documentaryStyle ||
        (text && /<breath>|<pause>|<laugh>|<gasp>|\|mhm\||\|yeah\|/i.test(text))
      ) {
        selectedModel = "gemini-3.8-flash-tts";
      } else {
        selectedModel = "gemini-3.8-flash-lite-tts";
      }
    }

    let contentsParts: any[] = [];
    let speechConfig: any = {};
    let effectiveDirectorialPrompt = "";

    if (mode === "dialogue" && dialogueLines && dialogueLines.length > 0) {
      // Multi-speaker dialogue mode with gemini-3.8-flash-tts
      const spk1 = speakers[0] || { name: "Narrator", voice: "Charon" };
      const spk2 = speakers[1] || { name: "Observer", voice: "Kore" };

      contentsParts = dialogueLines.map(
        (line: { speaker: string; text: string; emotion?: string }) => {
          let lineStyle = line.emotion || "";
          if (!lineStyle && documentaryStyle) {
            lineStyle =
              line.speaker === spk1.name
                ? `${documentaryStyle}, cinematic documentary narrator`
                : "Curious, thoughtful participant";
          }
          return {
            text: `${line.speaker}: ${line.text}`,
            speechMetadata: {
              speaker: line.speaker,
              style: lineStyle || "Atmospheric and clear delivery",
            },
          };
        }
      );

      speechConfig = {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: [
            {
              speaker: spk1.name,
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: spk1.voice },
              },
            },
            {
              speaker: spk2.name,
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: spk2.voice },
              },
            },
          ],
        },
      };

      effectiveDirectorialPrompt = `Gemini 3.8 TTS Dialogue [${spk1.name} (${spk1.voice}) & ${spk2.name} (${spk2.voice})] | Style: ${documentaryStyle || direction || "Documentary dialogue"}`;
    } else {
      // Single speaker expressive / documentary mode
      if (!text || typeof text !== "string" || text.trim().length === 0) {
        return res.status(400).json({ error: "Text is required for TTS generation." });
      }

      // Build rich documentary or expressive style metadata
      let styleInstruction = "";
      if (documentaryStyle && documentaryStyle.trim().length > 0) {
        styleInstruction = documentaryStyle.trim();
        if (direction && direction.trim().length > 0) {
          styleInstruction += `. Stage cue: ${direction.trim()}`;
        }
      } else {
        const styleParts: string[] = [];
        if (emotion && emotion !== "Neutral") {
          styleParts.push(`${intensity.toLowerCase()} ${emotion.toLowerCase()} emotion`);
        }
        if (cadence && cadence !== "Natural") {
          styleParts.push(`${cadence.toLowerCase()} cadence`);
        }
        if (pitch && pitch !== "Balanced") {
          styleParts.push(`${pitch.toLowerCase()} pitch`);
        }
        if (direction && direction.trim().length > 0) {
          styleParts.push(direction.trim());
        }
        styleInstruction = styleParts.length > 0 ? styleParts.join(", ") : "Natural expressive delivery";
      }

      contentsParts = [
        {
          text: text.trim(),
          speechMetadata: {
            style: styleInstruction,
          },
        },
      ];

      speechConfig = {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      };

      effectiveDirectorialPrompt = `Gemini Voice (${selectedModel}) [Voice: ${voice}] | Style: ${styleInstruction}`;
    }

    // Call Gemini Voice model with automatic resilience
    let response: any;
    try {
      response = await ai.models.generateContent({
        model: selectedModel,
        contents: [
          {
            role: "user",
            parts: contentsParts,
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig,
        },
      });
    } catch (modelErr: any) {
      console.warn(`Initial call with ${selectedModel} failed (${modelErr?.message}). Trying fallback model.`);
      // If requested model isn't provisioned on user's API tier, fall back gracefully to studio flagship
      const fallback = selectedModel === "gemini-3.8-flash-tts" ? "gemini-2.5-flash" : "gemini-3.8-flash-tts";
      response = await ai.models.generateContent({
        model: fallback,
        contents: [
          {
            role: "user",
            parts: contentsParts,
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig,
        },
      });
    }

    const candidate = response?.candidates?.[0];
    const audioPart = candidate?.content?.parts?.find((p: any) => p.inlineData?.data);

    if (!audioPart?.inlineData?.data) {
      console.error("Gemini 3.8 TTS response without audio:", JSON.stringify(response));
      return res.status(500).json({
        error: "No audio data received from Gemini 3.8 TTS. Please try adjusting your text or style parameters.",
      });
    }

    const rawData = audioPart.inlineData.data;
    const rawBuffer = Buffer.from(rawData, "base64");

    // Unary default returns a complete WAV file with RIFF header; if raw PCM, wraps header safely
    const wavBuffer = pcmToWav(rawBuffer, 24000, 1, 16);
    const wavBase64 = wavBuffer.toString("base64");
    const audioDataUrl = `data:audio/wav;base64,${wavBase64}`;

    // Calculate duration in seconds
    const rawBytes = rawBuffer.length;
    const durationSeconds = +(rawBytes / 48000).toFixed(2);

    res.json({
      success: true,
      audioDataUrl,
      duration: durationSeconds,
      sampleRate: 24000,
      mimeType: "audio/wav",
      model: selectedModel,
      documentaryStyle: documentaryStyle || undefined,
      effectivePrompt: effectiveDirectorialPrompt,
    });
  } catch (error: any) {
    console.error("Gemini 3.8 TTS generation error:", error);
    res.status(500).json({
      error: error?.message || "Failed to generate speech with Gemini 3.8 TTS. Please check your input.",
    });
  }
});

// 3. AI Emotion Director & Documentary Tone Analysis API
// Uses gemini-3.8-flash to analyze text and recommend documentary sub-genres,
// emotional delivery, voice actor match, intensity, and vocal cues.
app.post("/api/tts/analyze-emotion", async (req, res) => {
  try {
    const { text, apiKey } = req.body;
    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return res.status(400).json({ error: "Text is required for emotion analysis." });
    }

    const userApiKey =
      (req.headers["x-gemini-api-key"] as string) ||
      (req.headers["authorization"]?.replace(/^Bearer\s+/i, "")) ||
      apiKey ||
      process.env.GEMINI_API_KEY;

    const ai = getGeminiClient(userApiKey);

    const analysisPrompt = `You are a world-class documentary director and voice coach for prestigious cinema (BBC Natural History, Ken Burns, Carl Sagan Cosmos, True Crime, National Geographic).
Analyze the following text and determine the ideal vocal delivery settings to evoke the perfect emotion and documentary atmosphere.

Text to perform:
"${text.trim()}"

Provide your directorial analysis strictly in JSON format with these exact keys:
{
  "detectedEmotion": string (e.g. "Nature & Wildlife Awe", "Cosmic & Deep Science", "Historical Archival", "True Crime & Dossier", "Oceanic Abyss", "Human Story & Memoir", "Joy & Elation", "Intimate Whisper"),
  "isDocumentaryTone": boolean (true if text fits documentary narration, nature, history, science, crime, or memoir),
  "documentaryStyle": string (e.g. "BBC Planet Earth wildlife documentary narration, profound reverent awe, hushed whispers of wonder, unhurried cinematic pauses"),
  "secondaryEmotion": string,
  "intensity": "Subtle" | "Moderate" | "Expressive" | "Dramatic",
  "recommendedVoice": "Charon" | "Kore" | "Fenrir" | "Zephyr" | "Puck",
  "voiceRationale": string (1-2 sentences explaining why this voice suits the piece),
  "cadence": "Documentary Gravitas" | "Hushed Wonder" | "Slow & Deliberate" | "Natural" | "Rapid & Animated" | "Hesitant & Breathless",
  "pitch": "Warm & Resonant" | "Deep & Grounded" | "Submerged & Cinematic" | "Bright & Cheerful" | "Delicate & Soft" | "Balanced",
  "directorNotes": string (concrete vocal instruction e.g. "Hushed reverence with a breath pause before the revelation, letting the majesty of the wilderness breathe"),
  "moodKeywords": string[] (3-5 emotional keywords)
}`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: analysisPrompt,
        config: {
          responseMimeType: "application/json",
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);

      return res.json({
        success: true,
        analysis: parsed,
      });
    } catch (aiError: any) {
      console.warn("Gemini 3.8 Flash analysis error (using heuristic director):", aiError?.message);

      // Intelligent documentary and sentiment heuristic fallback
      const lower = text.toLowerCase();
      let detectedEmotion = "Nature & Wildlife Awe";
      let isDocumentaryTone = true;
      let documentaryStyle = "BBC Planet Earth wildlife documentary narration, profound reverent awe, hushed whispers of wonder, unhurried cinematic pauses";
      let recommendedVoice = "Charon";
      let intensity = "Dramatic";
      let cadence = "Hushed Wonder";
      let pitch = "Warm & Resonant";
      let directorNotes = "Hushed reverence, gentle intake of breath before revelation, contemplative cadence.";
      let moodKeywords = ["Wildlife", "Reverence", "Cinematic", "Atmospheric"];

      if (/(stars|galaxy|universe|light-year|cosmos|supernova|quantum|gravity|astrophysics|nebula|constellation)/i.test(lower)) {
        detectedEmotion = "Cosmic & Deep Science";
        documentaryStyle = "Carl Sagan style astrophysical documentary narration, profound philosophical wonder, expansive resonant cadence, poetic gravitas";
        recommendedVoice = "Charon";
        intensity = "Expressive";
        cadence = "Documentary Gravitas";
        pitch = "Deep & Grounded";
        directorNotes = "Expansive philosophical depth, warm resonance, painting the infinite expanse of the universe.";
        moodKeywords = ["Cosmic", "Philosophical", "Infinite", "Wonder"];
      } else if (/(history|war|battle|empire|treaty|century|archives|letters|soldiers|ancestors|reign|dynasty)/i.test(lower)) {
        detectedEmotion = "Historical Archival";
        documentaryStyle = "Ken Burns historical documentary narration, dignified archival solemnity, measured cadence, poignant emotional weight";
        recommendedVoice = "Charon";
        intensity = "Expressive";
        cadence = "Slow & Deliberate";
        pitch = "Warm & Resonant";
        directorNotes = "Solemn, dignified cadence, deep chest resonance, honoring historical weight.";
        moodKeywords = ["Archival", "Solemn", "Historical", "Dignified"];
      } else if (/(crime|investigat|detective|radar|midnight|suspect|perpetrator|evidence|dossier|fled|unlit)/i.test(lower)) {
        detectedEmotion = "True Crime & Dossier";
        documentaryStyle = "Investigative true crime documentary narration, dark gritty suspense, measured pacing, chilling forensic precision";
        recommendedVoice = "Fenrir";
        intensity = "Dramatic";
        cadence = "Documentary Gravitas";
        pitch = "Deep & Grounded";
        directorNotes = "Calculated forensic delivery with steady low tension, subtle dramatic pause right before reveal.";
        moodKeywords = ["Investigative", "Forensic", "Suspense", "Measured"];
      } else if (/(ocean|deep|trench|abyss|submerged|whale|sea|water|depths|tide|underwater|bioluminescen)/i.test(lower)) {
        detectedEmotion = "Oceanic Abyss";
        documentaryStyle = "Deep ocean exploration documentary narrator, submerged hypnotic cadence, hushed atmospheric awe, quiet reverie";
        recommendedVoice = "Zephyr";
        intensity = "Subtle";
        cadence = "Slow & Deliberate";
        pitch = "Submerged & Cinematic";
        directorNotes = "Hushed exhalation, atmospheric and hypnotic pacing, evoking immense atmospheric pressure.";
        moodKeywords = ["Oceanic", "Submerged", "Hypnotic", "Abyss"];
      } else if (/(remember|mother|father|grandmother|childhood|scent|years ago|nostalgia|keepsake|photograph)/i.test(lower)) {
        detectedEmotion = "Human Story & Memoir";
        documentaryStyle = "Intimate biographical documentary narrator, heartfelt warmth, nostalgic reflection, sincere emotional connection";
        recommendedVoice = "Kore";
        intensity = "Expressive";
        cadence = "Natural";
        pitch = "Warm & Resonant";
        directorNotes = "Warm nostalgic presence, gentle smile in the eyes, reflective cadence.";
        moodKeywords = ["Memoir", "Nostalgic", "Heartfelt", "Authentic"];
      }

      return res.json({
        success: true,
        analysis: {
          detectedEmotion,
          isDocumentaryTone,
          documentaryStyle,
          secondaryEmotion: "Atmospheric Documentary",
          intensity,
          recommendedVoice,
          voiceRationale: `Voice chosen to deliver optimal documentary timbre and acoustic weight.`,
          cadence,
          pitch,
          directorNotes,
          moodKeywords,
        },
      });
    }
  } catch (error: any) {
    console.error("Gemini emotion analysis error:", error);
    res.status(500).json({
      error: error?.message || "Failed to analyze emotional tone.",
    });
  }
});

// Setup Vite middleware or static serving
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

setupServer();
