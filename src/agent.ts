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
  async generateInitialCode(task: string): Promise<string> {
    const prompt = `
You are an expert software developer. Your task is to write a single, complete, and self-contained TypeScript file that solves the following request:

Request: "${task}"

### Requirements:
1. Provide a COMPLETE, fully functional TypeScript code block.
2. The code must execute correctly under "ts-node" in a Node.js environment.
3. Make sure to use standard console.log() statements inside the script to show the results of the code execution so we can verify it works.
4. DO NOT explain the code. Return ONLY the code wrapped in a single markdown code block, like this:
\`\`\`typescript
// Your complete code here
\`\`\`
`;

    return await this.executeWithFailover(prompt);
  }

  /**
   * Analyzes broken code and execution error logs, and attempts to repair (heal) the code.
   */
  async healCode(task: string, brokenCode: string, errorLog: string): Promise<string> {
    const prompt = `
You are a Self-Healing AI Developer Agent. The TypeScript code you generated has FAILED to execute correctly.
Your task is to analyze the error logs, fix all the bugs (syntax, compilation, import, or logical errors), and return the corrected code.

Original Task: "${task}"

### Broken Code:
\`\`\`typescript
${brokenCode}
\`\`\`

### Execution Error Log:
\`\`\`
${errorLog}
\`\`\`

### Requirements for the Fix:
1. Correct the errors identified in the Execution Error Log.
2. Ensure the code is self-contained, valid TypeScript, and runs perfectly under "ts-node".
3. Keep the console.log() verification prints.
4. DO NOT explain the changes or why it failed. Return ONLY the complete corrected code wrapped in a single markdown code block:
\`\`\`typescript
// Your fixed complete code here
\`\`\`
`;

    return await this.executeWithFailover(prompt);
  }

  /**
   * Orchestrates the Failover (Fallback) flow.
   * Primary: Gemini Cloud API
   * Secondary (Fallback): Local Ollama API
   */
  private async executeWithFailover(prompt: string): Promise<string> {
    // 1. Try Gemini Cloud first if initialized
    if (this.gemini) {
      try {
        const response = await this.gemini.models.generateContent({
          model: this.geminiModel,
          contents: prompt,
        });

        if (response.text) {
          return this.extractCodeBlock(response.text);
        }
      } catch (err: any) {
        console.log(`\n\x1b[33m⚠️ [FALLBACK WARNING] Gemini API failed (Rate Limit/Quota/Network error).\x1b[0m`);
        console.log(`   Error Details: ${err.message.substring(0, 100)}...`);
        console.log(`\x1b[32m🔄 [FAILOVER ACTIVE] Redirecting prompt to local Ollama server ('${this.ollamaModel}')...\x1b[0m\n`);
      }
    }

    // 2. Secondary/Fallback: Try local Ollama
    return await this.callLocalOllama(prompt);
  }

  /**
   * Helper to send request to local Ollama server
   */
  private async callLocalOllama(prompt: string): Promise<string> {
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
      return this.extractCodeBlock(rawText);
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
  private extractCodeBlock(text: string): string {
    const regex = /```(?:typescript|javascript|ts|js)?\n([\s\S]*?)```/g;
    const match = regex.exec(text);
    if (match && match[1]) {
      return match[1].trim();
    }
    
    // Fallback: If no code block found, clean up markdown symbols and return text
    return text.replace(/```/g, '').trim();
  }
}
