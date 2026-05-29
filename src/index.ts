import { CodingAgent } from './agent';
import { ExecutionHarness } from './harness';
import * as readline from 'readline';

// ANSI coloring utilities for premium console experience
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  blue: '\x1b[34m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  bgBlue: '\x1b[44m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
};

function printHeader() {
  console.log(`\n${colors.cyan}${colors.bright}================================================================${colors.reset}`);
  console.log(`${colors.magenta}${colors.bright}      🦾 HARNESS AI ENGINEER : SELF-HEALING SYSTEM v2.0 🦾     ${colors.reset}`);
  console.log(`${colors.cyan}${colors.bright}================================================================${colors.reset}\n`);
}

/**
 * Promise-based utility to ask console questions
 */
const ask = (query: string): Promise<string> => {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  return new Promise((resolve) => rl.question(query, (ans) => {
    rl.close();
    resolve(ans.trim());
  }));
};

async function main() {
  printHeader();

  // 1. Select Language
  console.log(`${colors.cyan}🌐 STEP 1: Select Programming Language${colors.reset}`);
  console.log(`  1. TypeScript (TS)`);
  console.log(`  2. Python (PY)`);
  const langChoice = await ask(`${colors.yellow}Choose language [1-2, default: 1]: ${colors.reset}`);
  const language: 'typescript' | 'python' = langChoice === '2' ? 'python' : 'typescript';
  console.log(`${colors.green}✔ Selected Language: ${language.toUpperCase()}${colors.reset}\n`);

  // 2. Select Isolation Mode
  console.log(`${colors.cyan}🔒 STEP 2: Select Execution Sandbox Isolation${colors.reset}`);
  console.log(`  1. Local Process Isolation (Fast)`);
  console.log(`  2. Secure Docker Container (Highly Isolated)`);
  const isoChoice = await ask(`${colors.yellow}Choose isolation [1-2, default: 1]: ${colors.reset}`);
  const isolation: 'local' | 'docker' = isoChoice === '2' ? 'docker' : 'local';
  console.log(`${colors.green}✔ Selected Isolation: ${isolation.toUpperCase()}${colors.reset}\n`);

  // 3. Select Challenge / Task
  console.log(`${colors.cyan}🎯 STEP 3: Choose Preset Challenge or Custom Task${colors.reset}`);
  const challenges = {
    '1': {
      title: 'String Compressor',
      ts: 'Write a TypeScript function "compressString(str: string): string" that compresses a string (e.g., "aabcccccaaa" -> "a2b1c5a3"). If the compressed string is not shorter than the original, return the original. Use console.log() to print the compressed result of "aabcccccaaa" and "abcdef".',
      py: 'Write a Python function "compress_string(s: str) -> str" that compresses a string (e.g., "aabcccccaaa" -> "a2b1c5a3"). If the compressed string is not shorter than the original, return the original. Use print() to display the compressed result of "aabcccccaaa" and "abcdef".'
    },
    '2': {
      title: 'Prime Factorization',
      ts: 'Write a TypeScript function "primeFactors(n: number): Map<number, number>" that returns the prime factors of a number and their powers in a Map. Print the prime factors of 12 and 1000 using console.log().',
      py: 'Write a Python function "prime_factors(n: int) -> dict" that returns the prime factors of a number and their powers in a dictionary. Print the prime factors of 12 and 1000 using print().'
    },
    '3': {
      title: 'Custom Task Input'
    }
  };

  console.log(`  1. Challenge A: ${challenges['1'].title}`);
  console.log(`  2. Challenge B: ${challenges['2'].title}`);
  console.log(`  3. Custom Prompt...`);
  const taskChoice = await ask(`${colors.yellow}Select task [1-3, default: 1]: ${colors.reset}`);
  
  let task = '';
  if (taskChoice === '2') {
    task = language === 'typescript' ? challenges['2'].ts : challenges['2'].py;
  } else if (taskChoice === '3') {
    task = await ask(`${colors.yellow}Type your custom coding task description:\n> ${colors.reset}`);
    if (!task) {
      task = language === 'typescript' ? challenges['1'].ts : challenges['1'].py;
    }
  } else {
    task = language === 'typescript' ? challenges['1'].ts : challenges['1'].py;
  }
  
  console.log(`\n${colors.blue}🎯 [TASK REQUESTED]${colors.reset}`);
  console.log(`${colors.dim}${task.trim()}${colors.reset}\n`);

  let agent: CodingAgent;
  try {
    agent = new CodingAgent();
  } catch (err: any) {
    console.log(`${colors.red}❌ Error initializing CodingAgent:${colors.reset} ${err.message}`);
    process.exit(1);
  }

  const harness = new ExecutionHarness();
  const maxRetries = 4;
  let attempt = 1;
  let code = '';
  let success = false;

  console.log(`${colors.yellow}🤖 [1/3] Prompting agent to draft the initial ${language.toUpperCase()} script...${colors.reset}`);

  try {
    code = await agent.generateInitialCode(task, language);
    console.log(`${colors.green}✔ Initial code generated successfully!${colors.reset}\n`);
    console.log(`${colors.dim}--- Generated Code ---`);
    console.log(code);
    console.log(`----------------------${colors.reset}\n`);
  } catch (err: any) {
    console.error(`${colors.red}❌ Failed to generate initial code:${colors.reset}`, err.message);
    return;
  }

  while (attempt <= maxRetries && !success) {
    console.log(`${colors.blue}${colors.bright}🚀 [Attempt ${attempt}/${maxRetries}] Executing in Harness Sandbox...${colors.reset}`);

    let codeToRun = code;
    if (attempt === 1) {
      // Injected test error to demonstrate self-healing loop
      if (language === 'typescript') {
        codeToRun = "import { nonExistentHelper } from './brokenFile';\n\n" + code;
        console.log(`${colors.yellow}⚠️  [TEST SCENARIO] Injected an invalid import to trigger Self-Healing for TypeScript!${colors.reset}`);
      } else {
        codeToRun = "import non_existent_helper_module\n\n" + code;
        console.log(`${colors.yellow}⚠️  [TEST SCENARIO] Injected an invalid import to trigger Self-Healing for Python!${colors.reset}`);
      }
    }

    // Execute inside the Harness
    const result = await harness.run(codeToRun, language, isolation);

    if (result.success) {
      success = true;
      console.log(`\n${colors.green}${colors.bright}🎉 [SUCCESS] The code executed cleanly under ${result.isolationUsed.toUpperCase()} isolation!${colors.reset}`);
      console.log(`${colors.green}------------------ RUN OUTPUT ------------------${colors.reset}`);
      console.log(result.stdout);
      console.log(`${colors.green}------------------------------------------------${colors.reset}\n`);
      break;
    } else {
      console.log(`\n${colors.red}${colors.bright}💥 [FAIL] Sandbox run failed!${colors.reset}`);
      console.log(`${colors.red}--- Captured Errors (${result.isolationUsed.toUpperCase()} mode) ---${colors.reset}`);
      console.log(`${colors.dim}${result.stderr || result.error || 'Unknown error'}${colors.reset}`);
      console.log(`${colors.red}--------------------------------------------${colors.reset}\n`);

      if (attempt === maxRetries) {
        console.log(`${colors.bgRed}${colors.bright} 🛑 [GUARD LIMIT REACHED] Max retries (${maxRetries}) reached. Stopping execution. ${colors.reset}\n`);
        break;
      }

      console.log(`${colors.yellow}🔄 [SELF-HEALING] Feeding broken code and tracebacks back to agent for repair...${colors.reset}`);
      try {
        const errorDetails = result.stderr || result.error || 'Runtime error without traceback stderr output';
        code = await agent.healCode(task, codeToRun, errorDetails, language);
        console.log(`${colors.green}✔ Agent successfully healed and refactored the code!${colors.reset}\n`);
        console.log(`${colors.dim}--- Healed Code ---`);
        console.log(code);
        console.log(`-------------------${colors.reset}\n`);
      } catch (err: any) {
        console.error(`${colors.red}❌ Failed to get a healed response:${colors.reset}`, err.message);
        break;
      }

      attempt++;
    }
  }

  if (success) {
    console.log(`${colors.bgGreen}${colors.bright} 🏁 [CONCLUSION] Mission accomplished! The Harness successfully routed the errors, prompted the agent, and validated bug-free code. ${colors.reset}\n`);
  } else {
    console.log(`${colors.bgRed}${colors.bright} 🏁 [CONCLUSION] The self-healing loop failed to resolve the errors within the budget. ${colors.reset}\n`);
  }
  process.exit(success ? 0 : 1);
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
