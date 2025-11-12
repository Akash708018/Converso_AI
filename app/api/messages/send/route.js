import { connectDB } from "../../../../helper/db";
import Message from "../../../../models/message";
import Conversation from "../../../../models/conversation";
import User from "../../../../models/user";
import { verifyToken } from "../../../../helper/jwt";
import { translateText, identifyLanguage, mapToSarvamLanguageCode } from "../../../../helper/sarvam";

// Force Node.js runtime for JWT and database operations
export const runtime = 'nodejs';

// Helper function to update conversation
async function updateConversation(senderId, receiverId, message) {
  try {
    // Find or create conversation
    let conversation = await Conversation.findOne({
      participants: { $all: [senderId, receiverId] }
    });

    if (!conversation) {
      conversation = new Conversation({
        participants: [senderId, receiverId],
        last_message: {
          content: message.content,
          sender: message.sender,
          timestamp: message.timestamp,
          message_type: message.messageType
        }
      });
      console.log('📝 Created new conversation via API');
    } else {
      conversation.last_message = {
        content: message.content,
        sender: message.sender,
        timestamp: message.timestamp,
        message_type: message.messageType
      };
      console.log('📝 Updated existing conversation via API');
    }

    // Increment unread count for receiver
    conversation.incrementUnreadCount(receiverId);
    await conversation.save();
    console.log('✅ Conversation updated successfully via API');

  } catch (error) {
    console.error('❌ Error updating conversation via API:', error);
    throw error;
  }
}

export async function POST(request) {
  await connectDB();

  try {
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

    const { receiverId, content, messageType = "text", translate = false } = await request.json();

    if (!receiverId || !content) {
      return new Response(
        JSON.stringify({ error: "Receiver ID and content are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Validate receiver exists and get sender info
    const receiver = await User.findById(receiverId);
    if (!receiver) {
      return new Response(
        JSON.stringify({ error: "Receiver not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    const sender = await User.findById(decoded.id);
    if (!sender) {
      return new Response(
        JSON.stringify({ error: "Sender not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Always translate to receiver's preferred language (if set)
    let translatedContent = null;
    let originalLang = 'en-IN'; // Use consistent format
    let translatedLang = 'en-IN';

    console.log('🌐 Translation check:', {
      translateFlag: translate,
      receiverLang: receiver.preferred_language,
      hasReceiverLanguage: !!receiver.preferred_language
    });

    // Get target language (receiver's preferred language) - always translate to receiver's language
    const targetLang = receiver.preferred_language 
      ? mapToSarvamLanguageCode(receiver.preferred_language)
      : 'en-IN';
    
    translatedLang = targetLang;

    // Always attempt translation if receiver has a preferred language (or translate flag is set)
    if (receiver.preferred_language || translate) {
      try {
        console.log('🔄 Starting translation process...');
        console.log('🎯 Target language (receiver):', targetLang);

        // Identify source language from the message content
        console.log('🔍 Detecting source language for:', content.substring(0, 50));
        const langDetection = await identifyLanguage(content);
        
        if (langDetection && langDetection.language) {
          originalLang = langDetection.language;
          console.log('✅ Detected source language:', originalLang);
        } else {
          // Fallback to sender's preferred language if detection fails
          originalLang = sender.preferred_language 
            ? mapToSarvamLanguageCode(sender.preferred_language)
            : 'en-IN';
          console.log('⚠️ Language detection failed, using sender preferred language:', originalLang);
        }

        // Translate if target language is different from detected language
        if (originalLang !== targetLang) {
          console.log(`🔄 Translating from ${originalLang} to ${targetLang}...`);
          translatedContent = await translateText(content, targetLang, originalLang);
          if (translatedContent) {
            console.log(`✅ Message translated successfully: "${content}" -> "${translatedContent}"`);
          } else {
            console.warn(`⚠️ Translation returned null for ${originalLang} to ${targetLang}`);
          }
        } else {
          console.log(`ℹ️ No translation needed: source (${originalLang}) and target (${targetLang}) are the same`);
        }
      } catch (translationError) {
        // Log the error but don't fail the message send
        const errorMessage = translationError.message || translationError.toString();
        const statusCode = translationError.statusCode;
        
        console.error('❌ Translation error:', {
          statusCode,
          message: errorMessage,
          receiverLang: receiver.preferred_language
        });
        
        if (statusCode === 403) {
          console.error('⚠️ Translation failed (403): API key subscription issue. Message will be sent without translation.');
        } else if (statusCode === 401) {
          console.error('⚠️ Translation failed (401): Invalid API key. Message will be sent without translation.');
        } else {
          console.error('⚠️ Translation failed, saving message without translation:', errorMessage);
        }
        // Continue without translation - message will be sent in original language
      }
    } else {
      console.log('ℹ️ Translation skipped: receiver has no preferred language set');
    }

    const message = new Message({
      sender: decoded.id,
      receiver: receiverId,
      content,
      messageType,
      translatedContent,
      originalLanguage: originalLang,
      translatedLanguage: translatedLang
    });

    await message.save();
    await message.populate("sender", "username user_id");
    await message.populate("receiver", "username user_id");

    console.log('💾 Message saved to database via API:', {
      messageId: message._id,
      content: message.content,
      translatedContent: message.translatedContent,
      originalLanguage: message.originalLanguage,
      translatedLanguage: message.translatedLanguage,
      hasTranslation: !!message.translatedContent
    });

    // Update conversation
    try {
      await updateConversation(decoded.id, receiverId, message);
    } catch (convError) {
      console.error('⚠️ Conversation update failed via API, but message was saved:', convError);
      // Don't fail the entire operation if conversation update fails
    }

    return new Response(
      JSON.stringify({ 
        message: "Message sent successfully", 
        data: message,
        conversationUpdated: true
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('❌ API Error sending message:', error);
    return new Response(
      JSON.stringify({ 
        error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
