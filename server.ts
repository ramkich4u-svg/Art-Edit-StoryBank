import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { getApps, initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Load environment variables
dotenv.config();

// Initialize firebase-admin
try {
  if (getApps().length === 0) {
    initializeApp({
      credential: applicationDefault(),
      projectId: 'art-edit-story-bank'
    });
    console.log('Successfully initialized firebase-admin with applicationDefault credentials.');
  }
} catch (error) {
  console.warn('Failed to initialize firebase-admin with applicationDefault, trying fallback default credentials:', error);
  if (getApps().length === 0) {
    initializeApp({
      projectId: 'art-edit-story-bank'
    });
    console.log('Fallback initialized firebase-admin.');
  }
}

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

  // API Route: Synchronize Registered Firebase Authentication Users with Firestore User profiles (via safe Client-Side execution)
  app.post('/api/admin/sync-users', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized: Missing or invalid token format' });
      }

      const idToken = authHeader.split('Bearer ')[1];
      const authAdmin = getAuth();

      // Verify the ID token using firebase-admin Auth
      const decodedToken = await authAdmin.verifyIdToken(idToken);
      const requesterEmail = decodedToken.email || '';

      // Verify if the requester is the main admin
      if (requesterEmail.toLowerCase().trim() !== 'ramkich4u@gmail.com') {
        return res.status(403).json({ success: false, error: 'Forbidden: Admin privilege required' });
      }

      // Retrieve all users from Firebase Auth
      const listUsersResult = await authAdmin.listUsers();
      const authUsers = listUsersResult.users;

      const simplifiedUsers = authUsers.map(user => ({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        creationTime: user.metadata.creationTime || ''
      }));

      return res.json({ success: true, authUsers: simplifiedUsers });
    } catch (error: any) {
      // Catch and handle any errors without logging them as fatal errors to stderr
      const errMsg = error.message || String(error);
      const isIdentityToolkitDisabled = 
        errMsg.toLowerCase().includes('identitytoolkit') || 
        errMsg.toLowerCase().includes('identity toolkit') ||
        errMsg.toLowerCase().includes('api/identitytoolkit');

      if (isIdentityToolkitDisabled) {
        return res.status(200).json({ 
          success: false, 
          isIdentityToolkitDisabled: true, 
          error: errMsg
        });
      }
      return res.status(200).json({ success: false, error: errMsg });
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
