import { GoogleGenAI, Type } from "@google/genai";
import { DetectionResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeFrame(base64Image: string): Promise<DetectionResult> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              text: "Analyze this frame for signs of fire, smoke, or flood. Return a JSON object with boolean fields 'fire', 'smoke', 'flood', a 'confidence' (0-1), and a brief 'description'. Be extremely accurate and only trigger if you are sure.",
            },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Image,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fire: { type: Type.BOOLEAN },
            smoke: { type: Type.BOOLEAN },
            flood: { type: Type.BOOLEAN },
            confidence: { type: Type.NUMBER },
            description: { type: Type.STRING },
          },
          required: ["fire", "smoke", "flood", "confidence", "description"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return {
      ...result,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
}
