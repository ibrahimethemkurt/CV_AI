import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { PDFParse } from "pdf-parse";
import path from "path";
import { pathToFileURL } from "url";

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

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const position = formData.get("position") as string || "Software Developer";
    const language = formData.get("language") as string || "Turkish";
    const pages = formData.get("pages") as string || "Free";
    const notes = formData.get("notes") as string || "";

    if (!file) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir PDF dosyası yükleyin." },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Configure PDF worker path to resolve dynamic import issues in Next.js bundler
    try {
      const workerPath = path.join(process.cwd(), "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs");
      const workerUrl = pathToFileURL(workerPath).href;
      PDFParse.setWorker(workerUrl);
    } catch (workerPathErr) {
      console.warn("Failed to set custom worker path, falling back:", workerPathErr);
    }

    // Parse PDF
    let pdfText = "";
    try {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      const textResult = await parser.getText();
      pdfText = textResult.text;
    } catch (parseError: unknown) {
      console.error("PDF Parsing error:", parseError);
      const errorMessage = parseError instanceof Error ? parseError.message : "Bilinmeyen hata";
      return NextResponse.json(
        { error: `PDF dosyası okunurken hata oluştu: ${errorMessage}` },
        { status: 400 }
      );
    }

    if (!pdfText || pdfText.trim().length === 0) {
      return NextResponse.json(
        { error: "PDF dosyasından metin çıkarılamadı. Dosyanın taranmış (resim) değil, aranabilir metin içerdiğinden emin olun." },
        { status: 400 }
      );
    }

    // Initialize Gemini and run generation with fallback
    const genAI = new GoogleGenerativeAI(apiKey);
    let result;
    
    const prompt = `
You are an expert resume optimizer and recruiter. Your task is to analyze the following CV content (extracted from a PDF) and rewrite it to be highly professional, ATS-friendly (optimized with standard industry keywords for the target position), and tailored to the candidate's specifications.

TARGET SPECIFICATIONS:
- Target Job Position/Field: "${position}"
- Output Language: "${language}" (You MUST write the entire CV content in this language. E.g., if Turkish, write everything in Turkish. If English, write everything in English).
- Target Page Length: "${pages}" (If "1 Page" or "2 Pages", make sure the descriptions, highlights, and summaries are concise enough to fit this target without losing impact. If "Free", write natural descriptions).
- Extra User Requests/Notes: "${notes}"

CV RAW TEXT CONTENT:
"""
${pdfText}
"""

INSTRUCTIONS:
1. Re-structure and rewrite the CV contents into the exact JSON format specified below.
2. Under "contactInfo", extract names, email, phone, location, LinkedIn, GitHub, and website. If any are missing, fill as empty string "" or omit. Make sure the title reflects the target position or is a polished version of the original.
3. Write a compelling, 3-4 sentence "summary" (professional summary / profile) tailored for the target position "${position}", highlighting key achievements and skills.
4. Rewrite the "experience" (Work Experience) descriptions:
   - For each job, provide a list of "highlights" (bullet points).
   - Use the STAR method (Situation, Task, Action, Result) for highlights. Use action verbs and include metrics/numbers where possible to show impact (e.g., "Increased sales by 15%", "Reduced load time by 30%").
   - Align the accomplishments with the requirements of the target position "${position}".
5. Clean up "education" details.
6. Categorize the candidate's "skills" (e.g., "Programming Languages", "Frameworks & Libraries", "Tools", "Soft Skills") under categories. Ensure keywords match the target position "${position}".
7. Clean up "projects", listing their name, brief description, technologies used, and URL if available.
8. Extract and list "languages" and "certifications" if present in the text.

You MUST respond with a single valid JSON object matching this structure:
{
  "contactInfo": {
    "fullName": "Candidate Full Name",
    "title": "Professional Title (e.g. Frontend Developer)",
    "email": "email@example.com",
    "phone": "+90 555...",
    "location": "City, Country",
    "linkedin": "linkedin URL or empty",
    "github": "github URL or empty",
    "website": "website URL or empty"
  },
  "summary": "Professional summary paragraph...",
  "experience": [
    {
      "company": "Company Name",
      "position": "Job Title",
      "startDate": "Start Date (e.g. MM/YYYY or Month YYYY)",
      "endDate": "End Date (e.g. MM/YYYY, Month YYYY or Present)",
      "location": "City, Country",
      "highlights": [
        "Bullet point accomplishment 1 with action verb and metric",
        "Bullet point accomplishment 2..."
      ]
    }
  ],
  "education": [
    {
      "school": "University Name",
      "degree": "Degree (e.g., Bachelor's, Master's)",
      "fieldOfStudy": "Field of Study (e.g., Computer Engineering)",
      "startDate": "Start Date",
      "endDate": "End Date",
      "location": "City, Country"
    }
  ],
  "skills": [
    {
      "category": "Skill Category Name",
      "items": ["Skill 1", "Skill 2", "Skill 3"]
    }
  ],
  "projects": [
    {
      "name": "Project Name",
      "description": "Short description of the project and your role in it",
      "technologies": ["React", "Node.js", "MongoDB"],
      "url": "optional project URL"
    }
  ],
  "languages": [
    {
      "language": "Language Name",
      "level": "Proficiency level (e.g. Professional, Native)"
    }
  ],
  "certifications": [
    "Certification Name (e.g., AWS Certified Solutions Architect)"
  ]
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
      console.warn("Gemini 2.5 Flash failed, trying fallback to 1.5 Flash:", apiError);
      const fallbackModel = genAI.getGenerativeModel({
        model: "gemini-1.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
        },
      });
      result = await fallbackModel.generateContent(prompt);
    }

    const responseText = result.response.text();
    
    let cvData;
    try {
      cvData = JSON.parse(responseText);
    } catch (parseError) {
      console.error("JSON parsing error from Gemini output:", responseText, parseError);
      return NextResponse.json(
        { error: "AI'dan gelen veri geçerli bir JSON formatında değildi. Lütfen tekrar deneyin." },
        { status: 502 }
      );
    }

    return NextResponse.json({ cvData });
  } catch (error: unknown) {
    console.error("Optimize API Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Bilinmeyen bir sunucu hatası oluştu.";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
