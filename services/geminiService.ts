import { GoogleGenAI } from "@google/genai";
import { SimulationConfig, GenerationData } from '../types';

// Helper to get the client safely
const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API Key not found in environment.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateSimulationAnalysis = async (
  config: SimulationConfig,
  history: GenerationData[],
  studentHypothesis: string
): Promise<string> => {
  const ai = getAiClient();
  if (!ai) return "API Key missing. Unable to generate AI analysis.";

  const startFreq = history[0].frequencyA.toFixed(2);
  const endFreq = history[history.length - 1].frequencyA.toFixed(2);
  const generations = history.length;
  const isFixed = parseFloat(endFreq) === 1.0 || parseFloat(endFreq) === 0.0;

  const prompt = `
    You are a friendly 8th-grade biology teacher. 
    The student ran a genetic drift simulation with the following scenario: ${config.scenario}.
    
    Configuration:
    - Starting Pop Size: ${config.populationSize}
    - Generations: ${generations}
    - Result: ${isFixed ? 'One color took over completely (Fixation)' : 'Both colors still exist'}
    
    The Student's Hypothesis was: "${studentHypothesis}"

    Please write a short feedback paragraph (max 3 sentences).
    1. Address their hypothesis nicely (e.g., "Interesting prediction!").
    2. Explain what actually happened in the simulation.
    3. Connect it to the scenario (e.g., if Bottleneck, mention how the disaster reduced diversity).
    
    Keep language simple and encouraging. Avoid jargon.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Could not generate analysis.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Great job running the experiment! The AI teacher is currently on a break, but look at your graph—did the lines move how you expected?";
  }
};
