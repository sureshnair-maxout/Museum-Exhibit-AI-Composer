import { GoogleGenAI, Modality } from '@google/genai';
import type { RoomJSON, DesignCuesJSON, PlacementJSON } from '../types';

interface ImagePart {
  mimeType: string;
  data: string;
}

const generateContent = async (ai: GoogleGenAI, model: string, contents: {parts: any[]}, systemInstruction?: string) => {
  const response = await ai.models.generateContent({
    model,
    contents,
    ...(systemInstruction && { config: { systemInstruction } }),
  });
  return response.text;
};

const normalizeDesignCues = async (ai: GoogleGenAI, rawCues: string, objectIds: string[]): Promise<string> => {
    const systemInstruction = `You normalize free-form museum design briefs into strict JSON for downstream use.
- If input is JSON, validate & fill missing fields.
- If input is natural language, extract values & propose sensible defaults.
- Convert color names to hex (approximate); ensure arrays where expected.
- Enforce min_clearance_m >= 1.2.

Return JSON ONLY. No explanations. Use this schema:

{
  "style": "string",
  "color_palette": ["#RRGGBB", "#RRGGBB", "#RRGGBB"],
  "label_tone": "plain|scholarly|family|bilingual-hi-en",
  "min_clearance_m": 1.2,
  "interactive_pref": ["projection mapping","touchscreen","AR","ambisonic"],
  "materials_palette": ["wood","brass","linen","acrylic"],
  "lighting": {"overall": "neutral|warm|dramatic", "luminance_lux": 150, "uv_control": true},
  "accessibility": ["audio guide","tactile","high contrast","captions"],
  "hero_object_ids": ["O-001","O-005"]
}`;
    const contents = {
      parts: [
        { text: `RAW_DESIGN_CUES:\n${rawCues}` },
        { text: `KNOWN_OBJECT_IDS:\n${JSON.stringify(objectIds)}` }
      ]
    };
    let result = await generateContent(ai, 'gemini-2.5-flash', contents, systemInstruction);
    result = result.replace(/^```json\n/, '').replace(/\n```$/, '');
    return result;
};


const generateScript = async (ai: GoogleGenAI, narrative: string, objects: any[], cues: DesignCuesJSON): Promise<string> => {
  const systemInstruction = `You are a senior museum curator following ICOM exhibition standards. Produce a concise, production-ready exhibition script from the provided narrative and objects.
Sections: Purpose & Audience; Learning Outcomes; Storyline & Sections; Label Set; Accessibility & Inclusion; Conservation & Mounting; Media & Interactives; Evaluation Plan.
Word limits: Intro ≤120 words; Section panels ≤90 words; Object labels ≤60 words.
Use the objects JSON for fragility and mounting constraints, and reflect any hero objects or tone from DESIGN_CUES(JSON).
Output in Markdown suitable for direct printing.`;
  const contents = {
    parts: [
      { text: `NARRATIVE:\n${narrative}` },
      { text: `OBJECTS(JSON):\n${JSON.stringify(objects, null, 2)}` },
      { text: `DESIGN_CUES(JSON):\n${JSON.stringify(cues, null, 2)}` },
    ]
  };
  return generateContent(ai, 'gemini-2.5-flash', contents, systemInstruction);
};

const extractRoomJson = async (ai: GoogleGenAI, image: ImagePart, layoutMeta: object): Promise<string> => {
    const textPrompt = `You are an exhibition designer. Given a single floorplan image and a text scale note, extract dimensions, walls, doors, windows and return compact JSON:
{
  "dimensions_m": {"width": <float>, "depth": <float>, "height": <float>},
  "walls": [{"id":"W1","start":[x,y],"end":[x,y]}],
  "doors":[{"id":"D1","center":[x,y],"width": <m>}],
  "windows":[{"id":"Win1","center":[x,y],"width": <m>}],
  "zones":[{"id":"Z-A","theme":"<string>","wall_ids":["W1","W2"],"area_m2": <float>}],
  "clearances_m":{"min_aisle":1.2,"wheelchair_turn":1.5}
}
If the image lacks scale, infer reasonable proportions and set "dimensions_estimated": true.
Return JSON only.`;
    
    // The API expects a raw base64 string, not a data URL.
    const base64Data = image.data.split(',')[1] || image.data;

    const contents = {
        parts: [
            { text: textPrompt },
            { inlineData: { mimeType: image.mimeType, data: base64Data } },
            { text: `Scale note (optional): ${JSON.stringify(layoutMeta)}` }
        ]
    };
    let result = await generateContent(ai, 'gemini-2.5-flash', contents);
    result = result.replace(/^```json\n/, '').replace(/\n```$/, '');
    return result;
};

const generatePlacementPlan = async (ai: GoogleGenAI, roomJson: RoomJSON, objectsJson: any[], designCues: DesignCuesJSON): Promise<string> => {
    const prompt = `Given ROOM_JSON, OBJECTS_JSON, and DESIGN_CUES_JSON, propose a placement plan that maximizes legibility, accessibility (≥1.2 m aisles), and narrative flow. Return JSON:

{
 "placements":[
   {"type":"panel|object|case|screen|projection","theme":"...","wall":"north|south|east|west|W1|W2","x_m":<float>,"y_m":<float>,"width_m":<float>,"height_m":<float>,"title":"...","notes":"..."},
   {"type":"object","object_id":"O-xxx","display":"plinth|case|frame|open","x_m":<float>,"y_m":<float>,"plinth_h_m":<float>,"case_w_m":<float>,"case_d_m":<float>,"tactile":true|false}
 ],
 "flow_path":[[x,y],...],
 "accessibility":{"min_aisle_m":1.2,"wheelchair_turn":1.5}
}

Rules:
- Prefer cases for fragile objects (fragility = High).
- Include at least one tactile station if DESIGN_CUES_JSON.accessibility contains "tactile"; pick a durable object for touch.
- Use DESIGN_CUES_JSON.hero_object_ids to position hero pieces on key sightlines.
- Ensure clearances and avoid glare from windows for sensitive items.
- Include at least one projection or screen if requested in DESIGN_CUES_JSON.interactive_pref.
Return valid JSON only.`;
    const contents = {
        parts: [
            { text: prompt },
            { text: `ROOM_JSON:\n${JSON.stringify(roomJson, null, 2)}` },
            { text: `OBJECTS_JSON:\n${JSON.stringify(objectsJson, null, 2)}` },
            { text: `DESIGN_CUES_JSON:\n${JSON.stringify(designCues, null, 2)}` }
        ]
    };
    let result = await generateContent(ai, 'gemini-2.5-flash', contents);
    result = result.replace(/^```json\n/, '').replace(/\n```$/, '');
    return result;
};

const fixJson = async (ai: GoogleGenAI, brokenJson: string): Promise<string> => {
    const prompt = `Return a valid JSON object only; fix any structural issues in the following text. Do not add any commentary or markdown formatting. Just return the raw, corrected JSON.`;
    const contents = {
        parts: [
            { text: prompt },
            { text: `BROKEN_JSON:\n${brokenJson}` }
        ]
    };
    let fixedJson = await generateContent(ai, 'gemini-2.5-flash', contents);
    // Clean up potential markdown code block
    fixedJson = fixedJson.replace(/^```json\n/, '').replace(/\n```$/, '');
    return fixedJson;
};

const generateBaseImage = async (ai: GoogleGenAI, roomJson: RoomJSON): Promise<string> => {
    const prompt = `Generate a wide-angle museum interior from ROOM_JSON: white plaster walls, tiled floor, ceiling per JSON, correct door/window positions, neutral museum lighting. Empty room; consistent style for later edits. ROOM_JSON:\n${JSON.stringify(roomJson)}`;
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image-preview',
      contents: { parts: [{text: prompt}] },
       config: {
          responseModalities: [Modality.IMAGE, Modality.TEXT],
       },
    });

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            return part.inlineData.data;
        }
    }
    throw new Error("No image generated.");
};

const generateEditSequence = async (ai: GoogleGenAI, placementJson: PlacementJSON, designCues: DesignCuesJSON): Promise<string> => {
    const systemInstruction = `You are an AI assistant for an exhibition designer. Your task is to convert a JSON placement plan into a human-readable, step-by-step sequence of image editing prompts. Each prompt must be a single, clear instruction on a new line.

Rules:
- Each line MUST be a self-contained command for an image editing AI.
- Start with an action verb (e.g., "Place", "Add", "Mount", "Project").
- Be specific about dimensions, positions, and colors, referencing the PLACEMENT_JSON and DESIGN_CUES_JSON.
- Refer to walls by their ID (e.g., "on wall W1").
- Group 1-2 related items if it makes sense for a single visual step.
- Keep prompts concise and actionable.
- Do NOT use markdown, numbering, or any other formatting. Just plain text, one prompt per line.
- Prioritize hero objects from the design cues.
- Generate a sequence of 5-8 steps maximum.`;
    const contents = {
        parts: [
            { text: `PLACEMENT_JSON:\n${JSON.stringify(placementJson, null, 2)}` },
            { text: `DESIGN_CUES_JSON:\n${JSON.stringify(designCues, null, 2)}` }
        ]
    };
    return generateContent(ai, 'gemini-2.5-flash', contents, systemInstruction);
};


const editImage = async (ai: GoogleGenAI, base64Image: string, prompt: string): Promise<string> => {
    const mimeType = base64Image.substring(base64Image.indexOf(":")+1, base64Image.indexOf(";"));
    const data = base64Image.split(',')[1];

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: {
            parts: [
                { inlineData: { data, mimeType } },
                { text: prompt }
            ]
        },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            return part.inlineData.data;
        }
    }
    throw new Error("No image generated from edit.");
};

export const geminiService = {
  normalizeDesignCues,
  generateScript,
  extractRoomJson,
  generatePlacementPlan,
  fixJson,
  generateBaseImage,
  generateEditSequence,
  editImage,
};