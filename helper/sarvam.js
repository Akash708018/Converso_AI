import { SarvamAIClient } from 'sarvamai';

// Initialize Sarvam AI client
// The API key will be set via environment variable SARVAM_API_KEY
// The SDK automatically reads from process.env.SARVAM_API_KEY or can be passed via apiSubscriptionKey option
export function getSarvamClient() {
  const apiKey = process.env.SARVAM_API_KEY;
  
  console.log('🔑 Checking SARVAM_API_KEY:', {
    exists: !!apiKey,
    length: apiKey ? apiKey.length : 0,
    preview: apiKey ? `${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 5)}` : 'N/A'
  });
  
  if (!apiKey) {
    console.warn('⚠️ SARVAM_API_KEY not set. Translation features will be disabled.');
    console.warn('💡 Please add SARVAM_API_KEY to your .env file');
    return null;
  }

  if (apiKey === 'your-sarvam-api-key-here' || apiKey === 'dummy-key' || apiKey.length < 10) {
    console.warn('⚠️ SARVAM_API_KEY appears to be a placeholder. Please set a valid API key.');
    return null;
  }

  try {
    // The SDK uses 'api-subscription-key' header
    // Pass the API key explicitly via apiSubscriptionKey option
    const client = new SarvamAIClient({
      apiSubscriptionKey: apiKey,
    });

    console.log('✅ Sarvam AI client created successfully');
    console.log('🔑 API key passed to client:', {
      hasKey: !!apiKey,
      keyLength: apiKey?.length,
      keyPreview: apiKey ? `${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 5)}` : 'N/A'
    });
    return client;
  } catch (error) {
    console.error('❌ Error creating Sarvam AI client:', error);
    return null;
  }
}

/**
 * Translate text from one language to another
 * @param {string} text - Text to translate
 * @param {string} targetLanguage - Target language code (e.g., 'hi-IN', 'en-IN', 'ta-IN')
 * @param {string} sourceLanguage - Source language code (e.g., 'auto', 'en-IN', 'hi-IN')
 * @param {Object} options - Additional translation options
 * @param {string} options.mode - Translation mode: 'formal' or 'informal' (default: 'formal')
 * @param {string} options.model - Model to use (default: 'sarvam-translate:v1')
 * @param {string} options.numeralsFormat - Numerals format: 'native' or 'western' (default: 'native')
 * @param {string} options.speakerGender - Speaker gender: 'Male' or 'Female' (default: 'Male')
 * @param {boolean} options.enablePreprocessing - Enable preprocessing (default: false)
 * @returns {Promise<string|null>} Translated text or null if translation fails
 */
export async function translateText(
  text, 
  targetLanguage, 
  sourceLanguage = 'auto',
  options = {}
) {
  try {
    console.log('🌐 Translation request:', { text, targetLanguage, sourceLanguage, options });
    
    const client = getSarvamClient();
    
    if (!client) {
      console.warn('⚠️ Sarvam AI client not available - API key may be missing');
      return null;
    }

    console.log('✅ Sarvam AI client initialized successfully');

    // Use defaults if options are not provided or empty
    const {
      mode = 'formal',
      model = 'sarvam-translate:v1',
      numeralsFormat = 'native',
      speakerGender = 'Male',
      enablePreprocessing = false
    } = options || {};

    const requestPayload = {
      input: text,
      source_language_code: sourceLanguage,
      target_language_code: targetLanguage,
      mode: mode,
      model: model,
      numerals_format: numeralsFormat,
      speaker_gender: speakerGender,
      enable_preprocessing: enablePreprocessing
    };

    console.log('📤 Sending translation request:', JSON.stringify(requestPayload, null, 2));

    try {
      // Call the API and get the raw response to inspect everything
      const translatePromise = client.text.translate(requestPayload);
      const fullResponse = await translatePromise.withRawResponse();
      
      const status = fullResponse.rawResponse?.status;
      const statusText = fullResponse.rawResponse?.statusText;
      const headers = fullResponse.rawResponse?.headers ? Object.fromEntries(fullResponse.rawResponse.headers.entries()) : null;
      
      console.log('📥 Full translation response (withRawResponse):', {
        hasData: !!fullResponse.data,
        hasRawResponse: !!fullResponse.rawResponse,
        dataType: typeof fullResponse.data,
        dataKeys: fullResponse.data && typeof fullResponse.data === 'object' ? Object.keys(fullResponse.data) : [],
        fullData: JSON.stringify(fullResponse.data, null, 2),
        rawResponseStatus: status,
        rawResponseStatusText: statusText,
        rawResponseHeaders: headers
      });

      // Check if we got a successful HTTP response
      if (status && status !== 200) {
        console.error('❌ Translation API returned non-200 status:', {
          status: status,
          statusText: statusText,
          headers: headers,
          data: fullResponse.data
        });
        throw new Error(`Translation API returned status ${status}: ${statusText || 'Unknown error'}`);
      }

      // Use the data from fullResponse (which is what we normally get when awaiting directly)
      const response = fullResponse.data;

      // HttpResponsePromise unwraps to the data directly when awaited
      // So response is TranslationResponse with properties: translated_text, source_language_code, request_id
      let translatedText = null;
      
      if (response) {
        // Check for translated_text (the correct field name according to TranslationResponse type)
        if (response.translated_text) {
          translatedText = response.translated_text;
        } 
        // Fallback to other possible structures (for backward compatibility)
        else if (response.output) {
          translatedText = response.output;
        } else if (response.text) {
          translatedText = response.text;
        } else if (typeof response === 'string') {
          translatedText = response;
        } else if (response.result) {
          translatedText = response.result;
        }
      }

      if (translatedText) {
        console.log('✅ Translation successful:', translatedText);
        return translatedText;
      }

      console.warn('⚠️ Translation response structure unexpected:', {
        response: response,
        fullResponseData: fullResponse.data,
        availableKeys: response && typeof response === 'object' ? Object.keys(response) : [],
        responseType: typeof response,
        isNull: response === null,
        isUndefined: response === undefined
      });
      return null;
    } catch (apiError) {
      // Log the full error to understand what's happening
      console.error('❌ Translation API call error:', {
        message: apiError.message,
        name: apiError.name,
        stack: apiError.stack,
        statusCode: apiError.statusCode,
        body: apiError.body,
        error: apiError
      });
      // Re-throw with more context
      const errorMessage = apiError.statusCode === 403 
        ? `API Key Error (403): ${apiError.body?.detail || apiError.message}. Please check your Sarvam AI API key and subscription.`
        : apiError.statusCode === 401
        ? `Authentication Error (401): Invalid API key. Please check your SARVAM_API_KEY.`
        : `Translation API Error (${apiError.statusCode || 'Unknown'}): ${apiError.message}`;
      throw new Error(errorMessage);
    }
  } catch (error) {
    console.error('❌ Translation error details:', {
      message: error.message,
      stack: error.stack,
      error: error,
      name: error.name,
      statusCode: error.statusCode,
      body: error.body
    });
    // Don't return null - throw the error so it can be handled properly
    throw error;
  }
}

/**
 * Identify the language of the input text
 * @param {string} text - Text to identify
 * @returns {Promise<{language: string, script: string}|null>} Language identification result
 */
export async function identifyLanguage(text) {
  try {
    console.log('🔍 Language identification request:', { text });
    
    const client = getSarvamClient();
    
    if (!client) {
      console.warn('⚠️ Sarvam AI client not available for language identification');
      return null;
    }

    try {
      // Call the API and get the raw response to inspect everything
      const langPromise = client.text.identifyLanguage({
        input: text,
      });
      const fullResponse = await langPromise.withRawResponse();
      
      const status = fullResponse.rawResponse?.status;
      const statusText = fullResponse.rawResponse?.statusText;
      const headers = fullResponse.rawResponse?.headers ? Object.fromEntries(fullResponse.rawResponse.headers.entries()) : null;
      
      console.log('📥 Full language identification response (withRawResponse):', {
        hasData: !!fullResponse.data,
        hasRawResponse: !!fullResponse.rawResponse,
        dataType: typeof fullResponse.data,
        dataKeys: fullResponse.data && typeof fullResponse.data === 'object' ? Object.keys(fullResponse.data) : [],
        fullData: JSON.stringify(fullResponse.data, null, 2),
        rawResponseStatus: status,
        rawResponseStatusText: statusText,
        rawResponseHeaders: headers
      });

      // Check if we got a successful HTTP response
      if (status && status !== 200) {
        console.error('❌ Language identification API returned non-200 status:', {
          status: status,
          statusText: statusText,
          headers: headers,
          data: fullResponse.data
        });
        throw new Error(`Language identification API returned status ${status}: ${statusText || 'Unknown error'}`);
      }

      // Use the data from fullResponse (which is what we normally get when awaiting directly)
      const response = fullResponse.data;

      // HttpResponsePromise unwraps to the data directly when awaited
      // So response is LanguageIdentificationResponse with properties: language_code, script_code, request_id
      if (response) {
        const result = {
          language: response.language_code || response.language || response.lang || null,
          script: response.script_code || response.script || response.script_type || null,
        };
        
        if (result.language) {
          console.log('✅ Language identified:', result);
          return result;
        }
      }

      console.warn('⚠️ Language identification response missing language data:', {
        response: response,
        fullResponseData: fullResponse.data,
        isNull: response === null,
        isUndefined: response === undefined
      });
      return null;
    } catch (apiError) {
      // Log the full error to understand what's happening
      console.error('❌ Language identification API call error:', {
        message: apiError.message,
        name: apiError.name,
        stack: apiError.stack,
        statusCode: apiError.statusCode,
        body: apiError.body,
        error: apiError
      });
      // Re-throw with more context
      const errorMessage = apiError.statusCode === 403 
        ? `API Key Error (403): ${apiError.body?.detail || apiError.message}. Please check your Sarvam AI API key and subscription.`
        : apiError.statusCode === 401
        ? `Authentication Error (401): Invalid API key. Please check your SARVAM_API_KEY.`
        : `Language Identification API Error (${apiError.statusCode || 'Unknown'}): ${apiError.message}`;
      throw new Error(errorMessage);
    }
  } catch (error) {
    console.error('❌ Language identification error:', {
      message: error.message,
      stack: error.stack,
      error: error,
      name: error.name,
      statusCode: error.statusCode,
      body: error.body
    });
    // Don't return null - throw the error so it can be handled properly
    throw error;
  }
}

/**
 * Map user preferred language to Sarvam AI language code
 * @param {string} userLang - User's preferred language code (e.g., 'hi', 'en', 'ta')
 * @returns {string} Sarvam AI language code (e.g., 'hi-IN', 'en-IN', 'ta-IN')
 */
export function mapToSarvamLanguageCode(userLang) {
  const languageMap = {
    'en': 'en-IN',
    'hi': 'hi-IN',
    'bn': 'bn-IN',
    'te': 'te-IN',
    'mr': 'mr-IN',
    'ta': 'ta-IN',
    'ur': 'ur-IN',
    'gu': 'gu-IN',
    'kn': 'kn-IN',
    'or': 'od-IN', // Note: Odia is 'od-IN' in Sarvam
    'pa': 'pa-IN',
    'as': 'as-IN',
    'ml': 'ml-IN',
    'ne': 'ne-IN',
    'sa': 'sa-IN',
    'sd': 'sd-IN',
    'ks': 'ks-IN',
  };

  return languageMap[userLang] || 'en-IN';
}
