import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Default Categories list to match against
const DEFAULT_CATEGORIES = [
  'Health', 'Education', 'Business', 'Technology', 'Agriculture', 'Environment', 
  'Lifestyle', 'Fashion', 'Home Decor', 'Tourism', 'Government Schemes', 'Finance', 
  'Sports', 'Entertainment', 'Food', 'Career', 'Women', 'Children', 'Senior Citizens', 'Others'
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Body parser limit increased for large story content
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // API Route: AI analysis for a story
  app.post('/api/ai/analyze', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(200).json({
          success: false,
          error: 'Gemini API key is not configured in your settings. Please add it to enable AI suggestions.',
          summary: '',
          keywords: [],
          suggestedCategory: 'Others',
          similarityWarning: ''
        });
      }

      const { title, content, existingStories } = req.body;

      if (!title || !content) {
        return res.status(400).json({ success: false, error: 'Title and content are required for analysis.' });
      }

      const ai = new GoogleGenAI({ apiKey });

      // Build a prompt that asks for structured JSON output
      const prompt = `You are an expert editorial assistant. Analyze the following story and generate structured metadata.

Story Title: ${title}
Story Content:
${content.substring(0, 4000)}

Existing Stories in the bank for similarity warning (compare and detect if a story about a very similar topic already exists):
${JSON.stringify(existingStories || [])}

Please return your response strictly as a JSON object with the following schema:
{
  "summary": "A concise 2-3 sentence summary/description of the story content.",
  "keywords": ["array", "of", "4-6", "relevant", "keywords", "or", "tags"],
  "suggestedCategory": "Must be exactly one of the following categories: ${DEFAULT_CATEGORIES.join(', ')}",
  "similarityWarning": "If there is a story in the existing list with a very similar topic or title, explain the similarity and warn the user. Otherwise, return an empty string \\"\\""
}

Do not include any markdown styling like \`\`\`json or trailing comments. Return raw JSON text only.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const responseText = response.text || '{}';
      try {
        const result = JSON.parse(responseText);
        return res.json({
          success: true,
          summary: result.summary || '',
          keywords: Array.isArray(result.keywords) ? result.keywords : [],
          suggestedCategory: DEFAULT_CATEGORIES.includes(result.suggestedCategory) ? result.suggestedCategory : 'Others',
          similarityWarning: result.similarityWarning || ''
        });
      } catch (parseError) {
        console.error('Error parsing AI response:', responseText, parseError);
        return res.status(500).json({ success: false, error: 'Failed to parse AI suggestions response.' });
      }

    } catch (error: any) {
      console.error('Gemini API Error:', error);
      return res.status(500).json({ success: false, error: error.message || 'An error occurred during AI analysis.' });
    }
  });

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Vite integration
  if (process.env.NODE_ENV !== 'production') {
    console.log('Running in development mode. Initializing Vite middleware...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('Running in production mode. Serving static assets...');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start full-stack server:', err);
});
