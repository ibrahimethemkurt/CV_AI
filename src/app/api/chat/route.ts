import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "API anahtarı bulunamadı. Lütfen .env.local dosyasında GEMINI_API_KEY değerini tanımlayın." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { currentCvData, userMessage, position, language, pages } = body;

    if (!currentCvData) {
      return NextResponse.json(
        { error: "Mevcut CV bilgisi bulunamadı." },
        { status: 400 }
      );
    }

    if (!userMessage || userMessage.trim().length === 0) {
      return NextResponse.json(
        { error: "Lütfen bir mesaj yazın." },
        { status: 400 }
      );
    }

    // Initialize Gemini and run generation with fallback
    const genAI = new GoogleGenerativeAI(apiKey);
    let result;

    const prompt = `
You are an expert resume assistant. You are helping a candidate edit and refine their resume interactively.
Below is the candidate's current resume in JSON format, along with metadata about their target position, language, and page constraints.
The user will ask for a change. You must apply the requested change precisely to the CV JSON data while maintaining professional recruiter-level standards and keeping the CV ATS-optimized.

METADATA CONSTRAINTS:
- Target Job Position/Field: "${position || ""}"
- Output Language: "${language || ""}"
- Target Page Length: "${pages || ""}"

CURRENT RESUME JSON STATE:
"""
${JSON.stringify(currentCvData, null, 2)}
"""

USER'S MODIFICATION REQUEST:
"${userMessage}"

INSTRUCTIONS:
1. Apply the user's modification request to the CV JSON data.
2. If the user requests to add, delete, or modify specific fields (like adding a new job experience, updating a date, rewriting a skill, adding a contact link, translating parts, etc.), do so carefully.
3. Ensure the output strictly conforms to the SAME JSON schema structure as the input. Do not add keys that are not part of the schema or delete essential ones.
4. Keep the output language, target position guidelines, and page limits in mind.
5. If the request is generic (e.g. "make it sound more technical"), apply it to the summary, experience descriptions, and projects section.

You MUST respond with a single valid updated JSON object matching this structure:
{
  "contactInfo": {
    "fullName": "...",
    "title": "...",
    "email": "...",
    "phone": "...",
    "location": "...",
    "linkedin": "...",
    "github": "...",
    "website": "..."
  },
  "summary": "...",
  "experience": [
    {
      "company": "...",
      "position": "...",
      "startDate": "...",
      "endDate": "...",
      "location": "...",
      "highlights": ["..."]
    }
  ],
  "education": [
    {
      "school": "...",
      "degree": "...",
      "fieldOfStudy": "...",
      "startDate": "...",
      "endDate": "...",
      "location": "..."
    }
  ],
  "skills": [
    {
      "category": "...",
      "items": ["..."]
    }
  ],
  "projects": [
    {
      "name": "...",
      "description": "...",
      "technologies": ["..."],
      "url": "..."
    }
  ],
  "languages": [
    {
      "language": "...",
      "level": "..."
    }
  ],
  "certifications": ["..."]
}

DO NOT include any markdown code blocks, backticks, or text outside the JSON. Only return a valid JSON parseable string.
`;

    try {
      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
        },
      });
      result = await model.generateContent(prompt);
    } catch (apiError) {
      console.warn("Gemini 2.5 Flash failed in chat, trying fallback to 1.5 Flash:", apiError);
      const fallbackModel = genAI.getGenerativeModel({
        model: "gemini-1.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
        },
      });
      result = await fallbackModel.generateContent(prompt);
    }

    const responseText = result.response.text();

    let updatedCvData;
    try {
      updatedCvData = JSON.parse(responseText);
    } catch (parseError) {
      console.error("JSON parsing error from Gemini output on chat update:", responseText, parseError);
      return NextResponse.json(
        { error: "AI'dan gelen güncelleme verisi geçerli bir JSON formatında değildi. Lütfen tekrar deneyin." },
        { status: 502 }
      );
    }

    return NextResponse.json({ updatedCvData });
  } catch (error: unknown) {
    console.error("Chat API Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Bilinmeyen bir sunucu hatası oluştu.";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
