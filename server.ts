import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
const MODEL_NAME = 'gemini-helium';

const ai = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health and Orli capability endpoint (never exposes secrets)
app.get('/api/orli/status', (_req, res) => {
  res.json({
    liveAiAvailable: Boolean(ai),
    model: ai ? MODEL_NAME : null,
  });
});

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface OrliChatRequestBody {
  workspace: 'personal' | 'business';
  question: string;
  language?: string;
  history?: ChatTurn[];
  contextSummary: Record<string, unknown>;
}

const ORLI_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    answer: {
      type: 'string',
      description: 'Clear, concise answer grounded strictly in the provided ledger figures. Never claim to move real money.',
    },
    facts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
        },
        required: ['label', 'value'],
      },
      description: 'Exact recorded facts and figures pulled directly from the ledger context.',
    },
    estimates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          basis: { type: 'string' },
        },
        required: ['label', 'value', 'basis'],
      },
      description: 'Calculated projections or estimates clearly distinguished from recorded facts.',
    },
    missingInfo: {
      type: 'array',
      items: { type: 'string' },
      description: 'Important missing information that would make this answer more accurate (empty array if none).',
    },
    proposedEntry: {
      type: 'object',
      properties: {
        hasProposal: { type: 'boolean' },
        workspace: { type: 'string', enum: ['personal', 'business'] },
        type: { type: 'string', enum: ['income', 'expense', 'sale', 'operating_cost'] },
        amount: { type: 'number' },
        category: { type: 'string' },
        description: { type: 'string' },
        date: { type: 'string' },
        paymentMode: { type: 'string', enum: ['Cash', 'UPI', 'Bank', 'Credit'] },
      },
      required: ['hasProposal'],
      description: 'Only set hasProposal to true when the user explicitly asks to record or log a transaction.',
    },
  },
  required: ['answer', 'facts', 'estimates', 'missingInfo', 'proposedEntry'],
};

app.post('/api/orli/chat', async (req, res) => {
  if (!ai) {
    res.status(503).json({
      liveAiAvailable: false,
      error: 'GEMINI_NOT_CONFIGURED',
      message: 'Live AI service is not configured on the server. Use the local demo assistant instead.',
    });
    return;
  }

  const body = req.body as Partial<OrliChatRequestBody>;
  if (
    !body ||
    typeof body.question !== 'string' ||
    !body.question.trim() ||
    !['personal', 'business'].includes(String(body.workspace)) ||
    typeof body.contextSummary !== 'object' ||
    body.contextSummary === null
  ) {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Valid workspace (personal or business), question, and ledger context are required.' });
    return;
  }

  const safeQuestion = body.question.trim().slice(0, 800);
  const rawLang = typeof body.language === 'string' ? body.language.trim().slice(0, 16) : 'en';
  const language = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(rawLang) ? rawLang : 'en';
  const safeHistory = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
        .map((m) => `${m.role === 'user' ? 'User' : 'Orli'}: ${m.text.slice(0, 400)}`)
        .join('\n')
    : '';

  const systemInstruction = [
    'You are Orli, the calm, precise financial assistant inside VELYO.LEDGER.',
    `Active workspace: ${body.workspace}.`,
    language === 'en'
      ? 'Respond in clear, plain English using Indian rupees (₹) and Indian number formatting (e.g., ₹1,24,500).'
      : `Respond in clear, natural language matching BCP 47 code "${language}" (keeping proper nouns, business names, and currency figures accurate).`,
    'Strict truthfulness rules:',
    '- Use ONLY the numbers present in the provided ledger context JSON. Do not invent transactions, balances, or supplier bills.',
    '- Separate exact recorded FACTS from calculated ESTIMATES (label assumptions clearly in basis).',
    '- Strictly stay inside the active workspace. Never reference, compare, or ask for data from the other workspace.',
    '- If the ledger has zero entries, explain clearly what the user should add first.',
    '- Never claim to move real money, send payments, or connect to live banks.',
    '- Keep answer concise (2–4 crisp sentences).',
    '- Only set proposedEntry.hasProposal=true if the user asks to log/record/add a specific transaction with an amount.',
  ].join('\n');

  const promptText = [
    'LEDGER CONTEXT (recorded prototype data for active workspace):',
    JSON.stringify(body.contextSummary),
    safeHistory ? `\nRECENT CONVERSATION:\n${safeHistory}` : '',
    `\nUSER QUESTION: ${safeQuestion}`,
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: promptText,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ORLI_RESPONSE_SCHEMA,
      },
    });

    const raw = interaction.output_text?.trim() || '';
    if (!raw) {
      throw new Error('Empty response received from AI model.');
    }

    const parsed = JSON.parse(raw);
    res.json({
      source: 'gemini',
      model: MODEL_NAME,
      payload: parsed,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to reach Gemini service.';
    console.error('Orli Gemini API error:', message);
    res.status(502).json({
      source: 'error',
      error: 'AI_UPSTREAM_ERROR',
      message,
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VELYO.LEDGER server listening on http://localhost:${PORT} (liveOrli=${Boolean(ai)})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
