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
  console.log(`${colors.magenta}${colors.bright}          🦾 HARNESS AI ENGINEER : SELF-HEALING SYSTEM 🦾        ${colors.reset}`);
  console.log(`${colors.cyan}${colors.bright}================================================================${colors.reset}\n`);
}

async function main() {
  printHeader();

  // Task that requires structured logic and typing
  const task = `
  Write a TypeScript program that:
  1. Defines an array of numbers from 1 to 5.
  2. Uses the .filter() method to keep only the even numbers.
  3. Sums the remaining even numbers and prints: "Sum of even numbers: [result]" using console.log().
  `;


  console.log(`${colors.blue}🎯 [TASK REQUESTED]${colors.reset}`);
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

  console.log(`${colors.yellow}🤖 [1/3] Asking Gemini to write the initial TypeScript code...${colors.reset}`);

  try {
    code = await agent.generateInitialCode(task);
    console.log(`${colors.green}✔ Initial code generated successfully!${colors.reset}\n`);
    console.log(`${colors.dim}--- Generated Code ---`);
    console.log(code);
    console.log(`----------------------${colors.reset}\n`);
  } catch (err: any) {
    console.error(`${colors.red}❌ Failed to generate initial code:${colors.reset}`, err.message);
    return;
  }

  while (attempt <= maxRetries && !success) {
    console.log(`${colors.blue}${colors.bright}🚀 [Attempt ${attempt}/${maxRetries}] Executing code in the Harness Sandbox...${colors.reset}`);

    let codeToRun = code;
    if (attempt === 1) {
      // 강제로 컴파일 에러를 일으키기 위해 잘못된 import를 주입합니다.
      codeToRun = "import { nonExistentHelper } from './brokenFile';\n\n" + code;
      console.log(`${colors.yellow}⚠️ [TEST SCENARIO] 하네스의 자기치유 작동을 보기 위해 1차 시도에 강제로 에러 코드를 주입했습니다!${colors.reset}`);
    }

    // Run inside our Harness
    const result = await harness.run(codeToRun);

    if (result.success) {
      success = true;
      console.log(`\n${colors.green}${colors.bright}🎉 [SUCCESS] The code compiled and ran without any errors!${colors.reset}`);
      console.log(`${colors.green}------------------ RUN OUTPUT ------------------${colors.reset}`);
      console.log(result.stdout);
      console.log(`${colors.green}------------------------------------------------${colors.reset}\n`);
      break;
    } else {
      console.log(`\n${colors.red}${colors.bright}💥 [FAIL] Execution failed!${colors.reset}`);
      console.log(`${colors.red}--- Captured Error Logs ---${colors.reset}`);
      console.log(`${colors.dim}${result.stderr || result.error || 'Unknown error'}${colors.reset}`);
      console.log(`${colors.red}--------------------------${colors.reset}\n`);

      if (attempt === maxRetries) {
        console.log(`${colors.bgRed}${colors.bright} 🛑 [GUARD LIMIT REACHED] Max retries (${maxRetries}) reached. Stopping execution. ${colors.reset}\n`);
        break;
      }

      console.log(`${colors.yellow}🔄 [SELF-HEALING] Feeding the broken code and error logs back to Gemini for repair...${colors.reset}`);
      try {
        const errorDetails = result.stderr || result.error || 'Runtime error without stderr output';
        code = await agent.healCode(task, codeToRun, errorDetails);
        console.log(`${colors.green}✔ Gemini provided a healed version of the code!${colors.reset}\n`);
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
    console.log(`${colors.bgGreen}${colors.bright} 🏁 [CONCLUSION] Mission accomplished! The Harness successfully guided the AI to write bug-free code. ${colors.reset}\n`);
  } else {
    console.log(`${colors.bgRed}${colors.bright} 🏁 [CONCLUSION] The self-healing loop failed to resolve the errors within the retry budget. ${colors.reset}\n`);
  }
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
});
