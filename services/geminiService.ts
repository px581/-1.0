
import { GoogleGenAI, Type } from "@google/genai";

export async function generateHealingContent(anxiety: string) {
  // Create a new instance right before the call to ensure the latest API key is used
  // process.env.API_KEY is automatically injected by the environment
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    // 1. Generate text using gemini-3-flash-preview for high empathy and speed
    const textResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `你是一位资深心理咨询师，用户目前最大的职场焦虑是：“${anxiety}”。请写一段大约100字以内的疗愈文字。要求：1. 极度共情，不要说教；2. 语气温暖、轻柔；3. 像在耳边低语，给对方力量；4. 强调“这不是你的错”。`,
      config: {
        temperature: 0.8,
        topP: 0.95,
      },
    });

    const healingText = textResponse.text || "亲爱的，别怕。虽然现在的压力让你感到沉重，但请记住，你已经在努力应对这些不属于你的重量了。深呼吸，这只是暂时的乌云，你的内心依然有光。";

    // 2. Generate image prompt based on the text
    const promptResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `基于这段疗愈文字：“${healingText}”，生成一个精美的治愈系插画Prompt。风格：Studio Ghibli, watercolor, soft morning light, peaceful scenery, high resolution.`,
    });
    
    const imagePrompt = promptResponse.text || "A serene landscape with soft sunlight, healing atmosphere, watercolor style.";

    // 3. Use gemini-2.5-flash-image for broader compatibility and stability
    const imageResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: imagePrompt }]
      },
      config: {
        imageConfig: {
          aspectRatio: "9:16"
        }
      }
    });

    let imageUrl = "";
    if (imageResponse.candidates?.[0]?.content?.parts) {
      for (const part of imageResponse.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }
    }

    return {
      text: healingText,
      imageUrl: imageUrl || "https://picsum.photos/1080/1920"
    };
  } catch (error: any) {
    console.error("Gemini API Error Detail:", error);
    throw error;
  }
}
