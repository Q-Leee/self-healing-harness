import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';

export interface HarnessResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  error?: string;
}

export class ExecutionHarness {
  private sandboxFile: string;

  constructor(filename = 'sandbox_run.ts') {
    // Save inside the user workspace for safety and accessibility
    this.sandboxFile = path.join(process.cwd(), filename);
  }

  /**
   * Runs the provided TypeScript code string inside the execution harness.
   * Spawns a ts-node sub-process, captures outcomes, and cleans up the sandbox file.
   */
  async run(code: string, timeoutMs = 8000): Promise<HarnessResult> {
    // 1. Write the code to the sandbox file
    fs.writeFileSync(this.sandboxFile, code, 'utf-8');

    return new Promise((resolve) => {
      // 2. Prepare command to execute TS code using local ts-node
      // We use npx to run ts-node directly from node_modules
      const cmd = `npx ts-node "${this.sandboxFile}"`;

      const child = exec(cmd, { timeout: timeoutMs }, (error, stdout, stderr) => {
        // 3. Post-execution cleanup: Delete the sandbox file
        this.cleanup();

        const typedError = error as Error & { code?: number; killed?: boolean };

        if (typedError) {
          // If the execution was killed due to timeout
          if (typedError.killed) {
            return resolve({
              success: false,
              stdout: stdout.trim(),
              stderr: stderr.trim(),
              exitCode: null,
              error: `Execution timed out after ${timeoutMs}ms (Potential infinite loop detected!)`,
            });
          }

          return resolve({
            success: false,
            stdout: stdout.trim(),
            stderr: stderr.trim() || typedError.message.trim(),
            exitCode: typedError.code !== undefined ? typedError.code : 1,
          });
        }

        // Execution succeeded with exit code 0
        resolve({
          success: true,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: 0,
        });
      });
    });
  }

  /**
   * Helper to delete the sandbox file if it exists.
   */
  private cleanup() {
    try {
      if (fs.existsSync(this.sandboxFile)) {
        fs.unlinkSync(this.sandboxFile);
      }
    } catch (err) {
      console.error('Failed to cleanup sandbox file:', err);
    }
  }
}
