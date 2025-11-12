import { connectDB } from "../../../helper/db";
import { verifyToken } from "../../../helper/jwt";
import { translateText, identifyLanguage, mapToSarvamLanguageCode } from "../../../helper/sarvam";
import User from "../../../models/user";

// Force Node.js runtime for AI operations
export const runtime = 'nodejs';

/**
 * POST /api/translate
 * Translate text using Sarvam AI
 * Body: { 
 *   text: string, 
 *   targetLanguage?: string, 
 *   sourceLanguage?: string, 
 *   autoDetect?: boolean,
 *   mode?: 'formal' | 'informal',
 *   model?: string,
 *   numeralsFormat?: 'native' | 'western',
 *   speakerGender?: 'Male' | 'Female',
 *   enablePreprocessing?: boolean
 * }
 */
export async function POST(request) {
  try {
    // Verify authentication
    const accessToken = request.cookies.get("access_token")?.value;
    
    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: "Not authenticated" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const decoded = verifyToken(accessToken);
    if (!decoded) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const { 
      text, 
      targetLanguage, 
      sourceLanguage, 
      autoDetect,
      mode,
      model,
      numeralsFormat,
      speakerGender,
      enablePreprocessing
    } = await request.json();

    if (!text) {
      return new Response(
        JSON.stringify({ error: "Text is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // If targetLanguage is not provided, use user's preferred language
    let targetLang = targetLanguage;
    if (!targetLang) {
      await connectDB();
      const user = await User.findById(decoded.id);
      if (user && user.preferred_language) {
        targetLang = mapToSarvamLanguageCode(user.preferred_language);
      } else {
        targetLang = 'en-IN'; // Default to English
      }
    } else {
      // Map to Sarvam format if needed
      targetLang = mapToSarvamLanguageCode(targetLang) || targetLang;
    }

    // Auto-detect source language if requested
    let sourceLang = sourceLanguage || 'auto';
    if (autoDetect || sourceLanguage === 'auto') {
      const langDetection = await identifyLanguage(text);
      if (langDetection && langDetection.language) {
        sourceLang = langDetection.language;
      }
    } else if (sourceLanguage) {
      sourceLang = mapToSarvamLanguageCode(sourceLanguage) || sourceLanguage;
    }

    // Prepare translation options (only include defined values)
    const translationOptions = {};
    if (mode) translationOptions.mode = mode;
    if (model) translationOptions.model = model;
    if (numeralsFormat) translationOptions.numeralsFormat = numeralsFormat;
    if (speakerGender) translationOptions.speakerGender = speakerGender;
    if (enablePreprocessing !== undefined) translationOptions.enablePreprocessing = enablePreprocessing;

    // Perform translation (pass options only if any are provided)
    const hasOptions = Object.keys(translationOptions).length > 0;
    const translatedText = await translateText(
      text, 
      targetLang, 
      sourceLang,
      hasOptions ? translationOptions : undefined
    );

    if (!translatedText) {
      return new Response(
        JSON.stringify({ error: "Translation failed" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        originalText: text,
        translatedText,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
        options: translationOptions,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Translation API error:', error);
    return new Response(
      JSON.stringify({
        error: process.env.NODE_ENV === 'development' ? error.message : 'Translation failed'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}


