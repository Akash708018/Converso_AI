import { translateText, identifyLanguage, getSarvamClient } from "../../../../helper/sarvam";

// Force Node.js runtime for AI operations
export const runtime = 'nodejs';

/**
 * Test endpoint handler for Sarvam AI integration (no authentication required for testing)
 * GET: ?text=Hello&target=hi-IN&source=en-IN
 * POST: { text: "Hello", target: "hi-IN", source: "en-IN" }
 */
async function handleTest(request, isPost = false) {
  try {
    let text, target, source;
    
    if (isPost) {
      const body = await request.json();
      text = body.text || "Hello, how are you?";
      target = body.target || "hi-IN";
      source = body.source || "en-IN";
    } else {
      const { searchParams } = new URL(request.url);
      text = searchParams.get("text") || "Hello, how are you?";
      target = searchParams.get("target") || "hi-IN";
      source = searchParams.get("source") || "en-IN";
    }

    console.log('🧪 Test translation request:', { text, target, source, method: isPost ? 'POST' : 'GET' });

    // Check API key status
    const apiKey = process.env.SARVAM_API_KEY;
    const apiKeyStatus = {
      exists: !!apiKey,
      length: apiKey?.length || 0,
      isPlaceholder: apiKey === 'your-sarvam-api-key-here' || apiKey === 'dummy-key',
      isValid: !!(apiKey && apiKey.length >= 10 && apiKey !== 'your-sarvam-api-key-here')
    };

    // Check if client can be initialized
    const client = getSarvamClient();
    if (!client) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Sarvam AI client not available",
          message: "Please check if SARVAM_API_KEY is set in .env file",
          apiKeyStatus: apiKeyStatus,
          instructions: [
            "1. Get your API key from https://sarvam.ai",
            "2. Add it to your .env file: SARVAM_API_KEY=your-actual-api-key",
            "3. Restart your server"
          ]
        }, null, 2),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Test language identification
    console.log('🧪 Testing language identification...');
    let langDetection = null;
    let langError = null;
    try {
      langDetection = await identifyLanguage(text);
      console.log('✅ Language identification result:', langDetection);
    } catch (err) {
      console.error('❌ Language identification failed:', err);
      // Extract status code from error - could be in statusCode, body, or message
      let statusCode = err.statusCode;
      if (!statusCode && err.body) {
        // Check if body has statusCode
        statusCode = err.body.statusCode;
      }
      if (!statusCode && err.message) {
        // Try to extract from message like "403" or "Status code: 403"
        const statusMatch = err.message.match(/(?:Status code: )?(\d{3})/);
        if (statusMatch) {
          statusCode = parseInt(statusMatch[1]);
        }
      }
      
      langError = {
        message: err.message,
        name: err.name,
        statusCode: statusCode,
        body: err.body,
        detail: err.body?.detail || (err.message.includes('Subscription not found') ? 'Subscription not found' : err.message)
      };
    }

    // Test translation
    console.log('🧪 Testing translation...');
    let translatedText = null;
    let translationError = null;
    
    try {
      translatedText = await translateText(text, target, source);
      console.log('✅ Translation result:', translatedText);
    } catch (err) {
      console.error('❌ Translation failed:', err);
      // Extract status code from error - could be in statusCode, body, or message
      let statusCode = err.statusCode;
      if (!statusCode && err.body) {
        // Check if body has statusCode
        statusCode = err.body.statusCode;
      }
      if (!statusCode && err.message) {
        // Try to extract from message like "403" or "Status code: 403"
        const statusMatch = err.message.match(/(?:Status code: )?(\d{3})/);
        if (statusMatch) {
          statusCode = parseInt(statusMatch[1]);
        }
      }
      
      translationError = {
        message: err.message,
        name: err.name,
        statusCode: statusCode,
        body: err.body,
        detail: err.body?.detail || (err.message.includes('Subscription not found') ? 'Subscription not found' : err.message)
      };
    }

    // If translation failed, perform a low-level call to inspect status/body
    let lowLevel = null;
    if (!translatedText) {
      try {
        const payload = {
          input: text,
          source_language_code: source,
          target_language_code: target
        };
        const full = await client.text.translate(payload).withRawResponse();
        lowLevel = {
          requestPayload: payload,
          status: full.rawResponse?.status,
          statusText: full.rawResponse?.statusText,
          headers: full.rawResponse?.headers ? Object.fromEntries(full.rawResponse.headers.entries()) : null,
          dataKeys: full.data && typeof full.data === 'object' ? Object.keys(full.data) : [],
          data: full.data
        };
      } catch (e) {
        lowLevel = {
          error: {
            message: e.message,
            name: e.name,
            statusCode: e.statusCode,
            body: e.body
          }
        };
      }
    }

    const response = {
      success: !!translatedText && !translationError,
      test: {
        input: text,
        sourceLanguage: source,
        targetLanguage: target
      },
      languageDetection: langDetection || null,
      languageDetectionError: langError || null,
      translation: translatedText || null,
      translationError: translationError || null,
      lowLevel, // surface raw call debug when translation failed
      apiKeyStatus: {
        ...apiKeyStatus,
        preview: apiKey && apiKey.length > 15
          ? `${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 5)}`
          : 'N/A'
      },
      // Add helpful error summary
      errorSummary: translationError || langError ? (() => {
        const error = translationError || langError;
        const statusCode = error?.statusCode;
        const detail = error?.detail || error?.message || '';
        
        let suggestion = "An error occurred. Please check the error details above.";
        
        if (statusCode === 403 || detail.includes('Subscription not found')) {
          suggestion = "❌ API Key Error (403): Your API key is not associated with an active subscription.\n\n" +
            "To fix this:\n" +
            "1. Go to https://sarvam.ai and sign in to your account\n" +
            "2. Check if you have an active subscription\n" +
            "3. If you don't have a subscription, you may need to:\n" +
            "   - Sign up for a subscription plan\n" +
            "   - Or use a different API key that has an active subscription\n" +
            "4. Generate a new API key from your dashboard if needed\n" +
            "5. Update your .env file with the new key: SARVAM_API_KEY=your-new-key\n" +
            "6. Restart your server";
        } else if (statusCode === 401 || detail.includes('Unauthorized') || detail.includes('Invalid')) {
          suggestion = "❌ Authentication Error (401): Invalid API key.\n\n" +
            "To fix this:\n" +
            "1. Verify your SARVAM_API_KEY in your .env file\n" +
            "2. Make sure there are no extra spaces or quotes around the key\n" +
            "3. Get a fresh API key from https://sarvam.ai\n" +
            "4. Restart your server after updating the key";
        } else if (statusCode === 429) {
          suggestion = "❌ Rate Limit Error (429): Too many requests.\n\n" +
            "You've exceeded your API rate limit. Please wait a moment and try again.";
        }
        
        return {
          message: error?.message,
          statusCode: statusCode,
          detail: detail,
          suggestion: suggestion
        };
      })() : null,
      timestamp: new Date().toISOString()
    };

    return new Response(
      JSON.stringify(response, null, 2),
      { 
        status: translatedText ? 200 : 500, 
        headers: { "Content-Type": "application/json" } 
      }
    );
  } catch (error) {
    console.error('❌ Test endpoint error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        name: error.name,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
        statusCode: error.statusCode,
        body: error.body
      }, null, 2),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

// Export GET and POST handlers
export async function GET(request) {
  return handleTest(request, false);
}

export async function POST(request) {
  return handleTest(request, true);
}

