/**
 * Ollama shim — redirects to SGLang if enabled, otherwise falls back to Groq.
 */

const sglangService = require('./sglangService');
const groqService   = require('./groqService');

const SGLANG_ENABLED = process.env.SGLANG_ENABLED === 'true';

async function generateContentWithHistory(chatHistory, userQuery, systemPrompt, options = {}) {
    if (SGLANG_ENABLED) {
        return sglangService.generateContentWithHistory(chatHistory, userQuery, systemPrompt, options);
    }
    return groqService.generateContentWithHistory(chatHistory, userQuery, systemPrompt, {
        ...options,
        model: options.model || process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
        apiKey: options.apiKey || process.env.GROQ_API_KEY,
    });
}

async function streamChat(chatHistory, userQuery, systemPrompt, options = {}, onToken = null) {
    if (SGLANG_ENABLED) {
        return sglangService.streamChat(chatHistory, userQuery, systemPrompt, options, onToken);
    }
    // Groq fallback — stream via groqService
    const groqService2 = require('./groqService');
    const text = await groqService2.generateContentWithHistory(chatHistory, userQuery, systemPrompt, {
        ...options,
        model: options.model || process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
        apiKey: options.apiKey || process.env.GROQ_API_KEY,
    });
    // Emit full response as single token since groq non-streaming
    if (typeof onToken === 'function') {
        onToken({ type: 'token', content: text });
    }
    return { finalAnswer: text };
}

async function checkHealth() {
    if (SGLANG_ENABLED) return sglangService.checkHealth();
    return true; // Groq is always available if key is set
}

module.exports = {
    generateContentWithHistory,
    generateContent: (prompt, options = {}) => generateContentWithHistory([], prompt, null, options),
    streamChat,
    checkHealth,
    SGLANG_ENABLED,
};
