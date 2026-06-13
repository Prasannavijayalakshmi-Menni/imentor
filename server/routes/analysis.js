const log = require('../utils/logger');
// server/routes/analysis.js
const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const KnowledgeSource = require('../models/KnowledgeSource');
const AdminDocument = require('../models/AdminDocument');

// @route   GET /api/analysis/:documentFilename
// @desc    Get analysis data for a user's knowledge source or an admin subject
// @access  Private
router.get('/:documentFilename', authMiddleware, async (req, res) => {
    const userId = req.user._id;
    const { documentFilename } = req.params;

    if (!documentFilename) {
        return res.status(400).json({ message: 'Document filename parameter is required.' });
    }

    try {
        let sourceDocument = null;

        // 1. Check user-specific KnowledgeSource by its title
        sourceDocument = await KnowledgeSource.findOne({ userId, title: documentFilename }).select('analysis').lean();
        
        // 2. If not found, fallback to AdminDocument (Subjects) by its originalName
        if (!sourceDocument) {
            sourceDocument = await AdminDocument.findOne({ originalName: documentFilename }).select('analysis').lean();
        }

        if (!sourceDocument) {
            return res.status(404).json({ message: `Document or Subject '${documentFilename}' not found.` });
        }
        
        // Send the analysis sub-document, ensuring it's an object even if empty
        res.status(200).json(sourceDocument.analysis || { faq: "", topics: "", mindmap: "" });

    } catch (error) {
        log.error('DB', `Failed to fetch analysis for '${documentFilename}': ${error.message}`);
        res.status(500).json({ message: 'Server error while retrieving document analysis.' });
    }
});

const groqService = require('../services/groqService');
const { ANALYSIS_PROMPTS } = require('../config/promptTemplates');
const path = require('path');
const fs = require('fs').promises;

async function generateAnalysisFromText(text, analysisType) {
    const prompt = ANALYSIS_PROMPTS[analysisType].getPrompt(text);
    return await groqService.generateContentWithHistory([], prompt, 'You are an expert academic document analyst. Base your output strictly on the supplied document text.');
}

// @route   POST /api/analysis/generate
// @desc    On-the-fly generation for analysis (e.g. for Neo4j subjects without docs)
// @access  Private
router.post('/generate', authMiddleware, async (req, res) => {
    const { filename, analysis_type } = req.body;
    
    if (!filename || !analysis_type || !ANALYSIS_PROMPTS[analysis_type]) {
        return res.status(400).json({ message: 'Invalid filename or analysis type.' });
    }

    try {
        log.info('AI', `On-the-fly generating ${analysis_type} for: ${filename}`);

        const sourceDocument = await KnowledgeSource.findOne({ userId: req.user._id, title: filename });
        const adminDocument = sourceDocument ? null : await AdminDocument.findOne({ originalName: filename });
        const document = sourceDocument || adminDocument;

        if (!document) {
            return res.status(404).json({ message: `Document or Subject '${filename}' not found.` });
        }

        let sourceText = document.textContent || '';
        if (!sourceText && sourceDocument?.serverFilename && ['.txt', '.md'].includes(path.extname(sourceDocument.serverFilename).toLowerCase())) {
            try {
                const userFolder = (req.user.email || req.user.username || '').split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '_');
                const sourcePath = path.join(__dirname, '..', 'assets', userFolder, 'document', sourceDocument.serverFilename);
                sourceText = await fs.readFile(sourcePath, 'utf8');
            } catch (_) {
                // Older records may not have textContent; keep title-based fallback below.
            }
        }

        if (!sourceText) {
            sourceText = `Educational source title: "${filename}". No extracted document text was available for this older record.`;
        }

        const generatedContent = await generateAnalysisFromText(sourceText.substring(0, 60000), analysis_type);

        if (document && document.analysis) {
            document.analysis[analysis_type] = generatedContent;
            if (document.analysisUpdatedAt !== undefined) document.analysisUpdatedAt = new Date();
            await document.save().catch(saveErr => log.warn('DB', `Analysis save non-fatal for '${filename}': ${saveErr.message}`));
        }

        const resultObj = {};
        resultObj[analysis_type] = generatedContent;
        
        res.status(200).json(resultObj);
        
    } catch (error) {
        log.error('DB', `Failed to generate on-the-fly analysis for '${filename}': ${error.message}`);
        res.status(500).json({ message: 'Server error while generating analysis.' });
    }
});

module.exports = router;
