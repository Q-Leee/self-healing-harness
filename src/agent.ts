import { GoogleGenAI } from '@google/genai';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export class CodingAgent {
  // 1. Gemini Cloud Configuration
  private gemini: GoogleGenAI | null = null;
  private geminiModel = 'gemini-2.5-flash';

  // 2. Local Ollama Configuration
  private ollamaUrl = 'http://localhost:11434/api/chat';
  private ollamaModel: string;

  constructor() {
    // Initialize Gemini SDK if API key exists
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY_HERE') {
      try {
        this.gemini = new GoogleGenAI({ apiKey });
      } catch (e) {
        console.warn('⚠️ Failed to initialize Gemini SDK client. Will force Ollama.');
      }
    } else {
      console.log('📝 GEMINI_API_KEY missing or placeholder. Running in Ollama-only mode.');
    }

    // Initialize Ollama configuration
    this.ollamaModel = process.env.OLLAMA_MODEL || 'llama3';
  }

  /**
   * Generates initial code based on the user task description.
   */
  async generateInitialCode(task: string, language: 'typescript' | 'python'): Promise<string> {
    const isTs = language === 'typescript';
    const langLabel = isTs ? 'TypeScript' : 'Python';
    const executionCmd = isTs ? 'ts-node' : 'python';
    const logStatement = isTs ? 'console.log()' : 'print()';

    const prompt = `
You are an expert software developer. Your task is to write a single, complete, and self-contained ${langLabel} file that solves the following request:

Request: "${task}"

### Requirements:
1. Provide a COMPLETE, fully functional ${langLabel} code block.
2. The code must execute correctly under "${executionCmd}" in a Node.js/Python environment.
3. Make sure to use standard ${logStatement} statements inside the script to show the results of the code execution so we can verify it works.
4. DO NOT explain the code. Return ONLY the code wrapped in a single markdown code block, like this:
\`\`\`${language}
// Your complete code here
\`\`\`
`;

    return await this.executeWithFailover(prompt, language);
  }

  /**
   * Analyzes broken code and execution error logs, and attempts to repair (heal) the code.
   */
  async healCode(
    task: string,
    brokenCode: string,
    errorLog: string,
    language: 'typescript' | 'python'
  ): Promise<string> {
    const isTs = language === 'typescript';
    const langLabel = isTs ? 'TypeScript' : 'Python';
    const executionCmd = isTs ? 'ts-node' : 'python';

    const prompt = `
You are a Self-Healing AI Developer Agent. The ${langLabel} code you generated has FAILED to execute correctly.
Your task is to analyze the error logs, fix all the bugs (syntax, compilation, import, or logical errors), and return the corrected code.

Original Task: "${task}"

### Broken Code:
\`\`\`${language}
${brokenCode}
\`\`\`

### Execution Error Log:
\`\`\`
${errorLog}
\`\`\`

### Requirements for the Fix:
1. Correct the errors identified in the Execution Error Log.
2. Ensure the code is self-contained, valid ${langLabel}, and runs perfectly under "${executionCmd}".
3. Keep the verification print outputs.
4. DO NOT explain the changes or why it failed. Return ONLY the complete corrected code wrapped in a single markdown code block:
\`\`\`${language}
// Your fixed complete code here
\`\`\`
`;

    return await this.executeWithFailover(prompt, language);
  }

  /**
   * Orchestrates the Failover (Fallback) flow.
   * Primary: Gemini Cloud API
   * Secondary (Fallback): Local Ollama API
   */
  private async executeWithFailover(prompt: string, language: 'typescript' | 'python'): Promise<string> {
    // 1. Try Gemini Cloud first if initialized
    if (this.gemini) {
      try {
        const response = await this.gemini.models.generateContent({
          model: this.geminiModel,
          contents: prompt,
        });

        if (response.text) {
          return this.extractCodeBlock(response.text, language);
        }
      } catch (err: any) {
        console.log(`\n\x1b[33m⚠️  [FALLBACK WARNING] Gemini API failed (Rate Limit/Quota/Network error).\x1b[0m`);
        console.log(`   Error Details: ${err.message.substring(0, 100)}...`);
        console.log(`\x1b[32m🔄 [FAILOVER ACTIVE] Redirecting prompt to local Ollama server ('${this.ollamaModel}')...\x1b[0m\n`);
      }
    }

    // 2. Secondary/Fallback: Try local Ollama
    return await this.callLocalOllama(prompt, language);
  }

  /**
   * Helper to send request to local Ollama server
   */
  private async callLocalOllama(prompt: string, language: 'typescript' | 'python'): Promise<string> {
    try {
      const response = await fetch(this.ollamaUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.ollamaModel,
          messages: [{ role: 'user', content: prompt }],
          options: { temperature: 0.1 },
          stream: false
        })
      });

      if (!response.ok) {
        throw new Error(`Ollama HTTP Error: ${response.statusText}`);
      }

      const data: any = await response.json();
      const rawText = data.message?.content || '';
      return this.extractCodeBlock(rawText, language);
    } catch (err: any) {
      throw new Error(
        `Both Gemini API and local Ollama failed.\n` +
        `- Gemini Quota/Rate Limit active.\n` +
        `- Local Ollama server failed to respond (Is Ollama running locally?).\n` +
        `Error: ${err.message}`
      );
    }
  }

  /**
   * Helper function to extract code blocks from markdown responses.
   */
  private extractCodeBlock(text: string, language: 'typescript' | 'python'): string {
    // Matches ```typescript, ```python, ```ts, ```py, etc. and extracts contents
    const regex = /```(?:typescript|javascript|ts|js|python|py)?\n([\s\S]*?)```/g;
    const match = regex.exec(text);
    if (match && match[1]) {
      return match[1].trim();
    }
    
    // Fallback: If no code block found, clean up markdown symbols and return text
    return text.replace(/```/g, '').trim();
  }
}
