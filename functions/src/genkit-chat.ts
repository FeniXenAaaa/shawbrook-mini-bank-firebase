import { genkit, z } from "genkit";
import { googleAI } from "@genkit-ai/googleai";
import { gemini20Flash } from "@genkit-ai/googleai";
import { onCallGenkit } from "firebase-functions/https";
import { defineSecret } from "firebase-functions/params";

const apiKey = defineSecret("GOOGLE_GENAI_API_KEY");

const ai = genkit({
  plugins: [googleAI()],
});

function sanitizeMessage(message: string): string {
  // Remove numbers, IBAN-like sequences, card numbers, etc.
  let sanitized = message.replace(/\b\d{4,}\b/g, "[REDACTED]");
  // Optionally remove emails
  sanitized = sanitized.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED]");
  return sanitized;
}

const chatFlow = ai.defineFlow({
    name: "chatFlow",
    inputSchema: z.string().describe("User message"),
    outputSchema: z.string(),
    streamSchema: z.string(),
  },
  async (message, { sendChunk }) => {
    const safeMessage = sanitizeMessage(message);

    const { response, stream } = ai.generateStream({
      model: gemini20Flash,
      prompt: safeMessage,
      config: { temperature: 0.7 },
    });

    for await (const chunk of stream) {
      sendChunk(chunk.text);
    }

    return (await response).text;
  }
);

export const chatWithAI = onCallGenkit({
  secrets: [apiKey],
}, chatFlow);
