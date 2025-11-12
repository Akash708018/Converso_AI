import { SarvamAIClient } from 'sarvamai';

// Force Node.js runtime for AI operations
export const runtime = 'nodejs';

/**
 * Debug endpoint to test Sarvam AI API directly
 * GET: /api/translate/debug?text=Hello
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const text = searchParams.get("text") || "Hello";
    const target = searchParams.get("target") || "hi-IN";
    const source = searchParams.get("source") || "en-IN";

    const apiKey = process.env.SARVAM_API_KEY;
    
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "SARVAM_API_KEY not set" }, null, 2),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create client directly
    const client = new SarvamAIClient({
      apiSubscriptionKey: apiKey,
    });

    const debugInfo = {
      apiKey: {
        exists: !!apiKey,
        length: apiKey?.length,
        preview: apiKey ? `${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 5)}` : null
      },
      request: {
        text,
        source,
        target
      },
      results: {}
    };

    // Test 1: Direct translation call with withRawResponse
    try {
      console.log('🔍 [DEBUG] Testing translation with withRawResponse...');
      const translatePromise = client.text.translate({
        input: text,
        source_language_code: source,
        target_language_code: target,
        mode: 'formal',
        model: 'sarvam-translate:v1'
      });

      const rawResponse = await translatePromise.withRawResponse();
      
      debugInfo.results.translation = {
        success: true,
        rawResponseStatus: rawResponse.rawResponse?.status,
        rawResponseStatusText: rawResponse.rawResponse?.statusText,
        hasData: !!rawResponse.data,
        dataType: typeof rawResponse.data,
        dataKeys: rawResponse.data && typeof rawResponse.data === 'object' ? Object.keys(rawResponse.data) : [],
        data: rawResponse.data,
        fullResponse: rawResponse,
        headers: rawResponse.rawResponse?.headers ? Object.fromEntries(rawResponse.rawResponse.headers.entries()) : null
      };

      // Also try unwrapped
      const unwrapped = await translatePromise;
      debugInfo.results.translation.unwrapped = unwrapped;

    } catch (translateError) {
      console.error('❌ [DEBUG] Translation error:', translateError);
      debugInfo.results.translation = {
        success: false,
        error: {
          name: translateError.name,
          message: translateError.message,
          statusCode: translateError.statusCode,
          body: translateError.body,
          stack: translateError.stack
        }
      };
    }

    // Test 2: Direct language identification call
    try {
      console.log('🔍 [DEBUG] Testing language identification with withRawResponse...');
      const langPromise = client.text.identifyLanguage({
        input: text
      });

      const rawResponse = await langPromise.withRawResponse();
      
      debugInfo.results.languageIdentification = {
        success: true,
        rawResponseStatus: rawResponse.rawResponse?.status,
        rawResponseStatusText: rawResponse.rawResponse?.statusText,
        hasData: !!rawResponse.data,
        dataType: typeof rawResponse.data,
        dataKeys: rawResponse.data && typeof rawResponse.data === 'object' ? Object.keys(rawResponse.data) : [],
        data: rawResponse.data,
        fullResponse: rawResponse,
        headers: rawResponse.rawResponse?.headers ? Object.fromEntries(rawResponse.rawResponse.headers.entries()) : null
      };

      // Also try unwrapped
      const unwrapped = await langPromise;
      debugInfo.results.languageIdentification.unwrapped = unwrapped;

    } catch (langError) {
      console.error('❌ [DEBUG] Language identification error:', langError);
      debugInfo.results.languageIdentification = {
        success: false,
        error: {
          name: langError.name,
          message: langError.message,
          statusCode: langError.statusCode,
          body: langError.body,
          stack: langError.stack
        }
      };
    }

    return new Response(
      JSON.stringify(debugInfo, null, 2),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error('❌ [DEBUG] Fatal error:', error);
    return new Response(
      JSON.stringify({
        error: error.message,
        name: error.name,
        stack: error.stack,
        statusCode: error.statusCode,
        body: error.body
      }, null, 2),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

