/**
 * Test script for Sarvam AI Translation
 * Run with: node scripts/test-translation.js
 * 
 * Make sure SARVAM_API_KEY is set in your .env file
 * Note: This script requires the server to be running or environment variables to be loaded
 */

require('dotenv').config();

async function testTranslation() {
  console.log('🧪 Testing Sarvam AI Translation...\n');
  
  // Check API key
  const apiKey = process.env.SARVAM_API_KEY;
  console.log('🔑 API Key Status:');
  console.log('  - Exists:', !!apiKey);
  console.log('  - Length:', apiKey ? apiKey.length : 0);
  if (apiKey) {
    const preview = apiKey.length > 15 
      ? `${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 5)}`
      : '***';
    console.log('  - Preview:', preview);
  }
  console.log('');

  if (!apiKey || apiKey === 'your-sarvam-api-key-here' || apiKey.length < 10) {
    console.error('❌ SARVAM_API_KEY not set or appears to be a placeholder');
    console.error('💡 Please set SARVAM_API_KEY in your .env file');
    console.error('💡 Get your API key from: https://sarvam.ai');
    process.exit(1);
  }

  try {
    // Dynamically import the helper functions (ES6 module)
    const sarvamModule = await import('../helper/sarvam.js');
    const { getSarvamClient, translateText, identifyLanguage } = sarvamModule;
    
    console.log('1️⃣ Testing client initialization...');
    const client = getSarvamClient();
    if (!client) {
      console.error('❌ Failed to initialize Sarvam AI client');
      process.exit(1);
    }
    console.log('✅ Client initialized successfully\n');

    console.log('2️⃣ Testing language identification...');
    try {
      const langResult = await identifyLanguage('Hello, how are you?');
      if (langResult) {
        console.log('✅ Language identified:', langResult);
      } else {
        console.warn('⚠️ Language identification returned null');
      }
    } catch (langError) {
      console.error('❌ Language identification error:', langError.message);
    }
    console.log('');

    console.log('3️⃣ Testing translation (English to Hindi)...');
    try {
      const translated = await translateText('Hello, how are you?', 'hi-IN', 'en-IN');
      if (translated) {
        console.log('✅ Translation successful:');
        console.log('   Original: Hello, how are you?');
        console.log('   Translated:', translated);
      } else {
        console.error('❌ Translation returned null');
        console.error('   Check the server console logs for detailed error information');
      }
    } catch (transError) {
      console.error('❌ Translation error:', transError.message);
      if (transError.statusCode) {
        console.error('   Status Code:', transError.statusCode);
      }
      if (transError.body) {
        console.error('   Error Body:', JSON.stringify(transError.body, null, 2));
      }
    }
    console.log('');

    console.log('✅ Test script completed!');
    console.log('💡 For more detailed testing, use the API endpoint:');
    console.log('   GET http://localhost:3000/api/translate/test?text=Hello&target=hi-IN&source=en-IN');
    console.log('   Or visit it in your browser while the server is running');
    
  } catch (error) {
    console.error('❌ Test failed with error:');
    console.error('   Message:', error.message);
    console.error('   Name:', error.name);
    if (error.statusCode) {
      console.error('   Status Code:', error.statusCode);
    }
    if (error.body) {
      console.error('   Body:', JSON.stringify(error.body, null, 2));
    }
    console.error('   Stack:', error.stack);
    process.exit(1);
  }
}

testTranslation().catch(console.error);

