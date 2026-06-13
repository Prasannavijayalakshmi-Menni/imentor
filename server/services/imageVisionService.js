// server/services/imageVisionService.js
const log = require('../utils/logger');
const Groq = require('groq-sdk');

const SUPPORTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Analyze an image using Groq vision (llama-3.2-11b-vision) with Gemini fallback.
 * @param {string} base64Data - base64-encoded image (no data URL prefix)
 * @param {string} mimeType   - e.g. 'image/png'
 * @param {string} prompt     - what to ask about the image
 * @param {object} options    - { apiKey, geminiApiKey }
 * @returns {Promise<string>} AI response text
 */
async function analyzeImage(base64Data, mimeType, prompt = 'Describe this image in detail for an academic context.', options = {}) {
    if (!SUPPORTED_TYPES.includes(mimeType)) {
        throw new Error(`Unsupported image type: ${mimeType}. Supported: JPG, PNG, WEBP`);
    }

    // Try Groq vision first
    const groqKey = options.apiKey || process.env.GROQ_API_KEY;
    if (groqKey) {
        try {
            const groq = new Groq({ apiKey: groqKey });
            const completion = await groq.chat.completions.create({
                model: 'meta-llama/llama-4-scout-17b-16e-instruct',
                messages: [
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: prompt },
                            {
                                type: 'image_url',
                                image_url: { url: `data:${mimeType};base64,${base64Data}` }
                            }
                        ]
                    }
                ],
                max_tokens: 2048,
                temperature: 0.4,
            });
            const text = completion.choices[0]?.message?.content || '';
            log.success('AI', `[ImageVision] Groq vision response (${text.length} chars)`);
            return text;
        } catch (err) {
            log.warn('AI', `[ImageVision] Groq vision failed: ${err.message} — trying Gemini`);
        }
    }

    // Fallback to Gemini vision
    const geminiKey = options.geminiApiKey || process.env.GEMINI_API_KEY;
    if (geminiKey) {
        try {
            const geminiService = require('./geminiService');
            const result = await geminiService.generateContentWithVision(
                prompt,
                { mimeType, data: base64Data },
                { apiKey: geminiKey }
            );
            log.success('AI', `[ImageVision] Gemini vision response (${result.length} chars)`);
            return result;
        } catch (err) {
            log.warn('AI', `[ImageVision] Gemini vision failed: ${err.message}`);
        }
    }

    throw new Error('No vision-capable API key configured. Please set GROQ_API_KEY or GEMINI_API_KEY.');
}

/**
 * Generate a structured image context summary for injection into chat/tutor.
 * Returns an object with description + suggested actions.
 */
async function extractImageContext(base64Data, mimeType, options = {}) {
    const description = await analyzeImage(
        base64Data,
        mimeType,
        'You are an academic AI tutor. Analyze this image thoroughly. Extract:\n1. What the image shows (diagrams, text, charts, equations, etc.)\n2. Key academic concepts visible\n3. Any text, labels, or formulas present\n\nProvide a detailed academic description.',
        options
    );
    return {
        description,
        mimeType,
        hasImage: true,
        analyzedAt: new Date().toISOString(),
    };
}

module.exports = { analyzeImage, extractImageContext, SUPPORTED_TYPES };
