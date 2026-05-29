import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';

export interface HarnessResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  error?: string;
  isolationUsed: 'local' | 'docker';
}

export class ExecutionHarness {
  private sandboxFileTs: string;
  private sandboxFilePy: string;

  constructor() {
    // Save inside the user workspace for safety and accessibility
    this.sandboxFileTs = path.join(process.cwd(), 'sandbox_run.ts');
    this.sandboxFilePy = path.join(process.cwd(), 'sandbox_run.py');
  }

  /**
   * Checks if the Docker daemon is running and responsive.
   */
  async checkDockerAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      exec('docker ps', { timeout: 3000 }, (error) => {
        if (error) {
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }

  /**
   * Runs the provided code string inside the execution harness.
   * Spawns a sub-process (local or Docker), captures outcomes, and cleans up the sandbox file.
   */
  async run(
    code: string,
    language: 'typescript' | 'python',
    requestedIsolation: 'local' | 'docker' = 'local',
    timeoutMs = 8000
  ): Promise<HarnessResult> {
    const isTs = language === 'typescript';
    const sandboxFile = isTs ? this.sandboxFileTs : this.sandboxFilePy;
    const filename = isTs ? 'sandbox_run.ts' : 'sandbox_run.py';

    // 1. Write the code to the sandbox file
    fs.writeFileSync(sandboxFile, code, 'utf-8');

    // 2. Decide isolation mode (checking Docker availability if requested)
    let isolationUsed: 'local' | 'docker' = 'local';
    if (requestedIsolation === 'docker') {
      const dockerOK = await this.checkDockerAvailable();
      if (dockerOK) {
        isolationUsed = 'docker';
      } else {
        console.log('\n\x1b[33m⚠️  [DOCKER WARNING] Docker daemon is not active. Falling back to Local Process Isolation Mode...\x1b[0m');
      }
    }

    return new Promise((resolve) => {
      let cmd = '';

      if (isolationUsed === 'docker') {
        // Prepare Docker execution command
        // We mount process.cwd() to /usr/src/app in a clean container
        // constraints: 128m RAM, 0.5 CPU, auto-cleanup container (--rm)
        const image = isTs ? 'node:20-alpine' : 'python:3.11-alpine';
        const execCmd = isTs ? `npx ts-node ${filename}` : `python ${filename}`;
        
        // Wrap local directory paths correctly for Docker volume mounting on Windows
        const hostDir = process.cwd().replace(/\\/g, '/');
        
        cmd = `docker run --rm -v "${hostDir}:/usr/src/app" -w /usr/src/app --memory=128m --cpus=0.5 ${image} ${execCmd}`;
      } else {
        // Prepare Local execution command
        cmd = isTs ? `npx ts-node "${sandboxFile}"` : `python "${sandboxFile}"`;
      }

      const child = exec(cmd, { timeout: timeoutMs }, (error, stdout, stderr) => {
        // 3. Post-execution cleanup: Delete the sandbox file
        this.cleanup(sandboxFile);

        const typedError = error as Error & { code?: number; killed?: boolean };

        if (typedError) {
          // If the execution was killed due to timeout
          if (typedError.killed) {
            return resolve({
              success: false,
              stdout: stdout.trim(),
              stderr: stderr.trim(),
              exitCode: null,
              isolationUsed,
              error: `Execution timed out after ${timeoutMs}ms (Potential infinite loop detected!)`,
            });
          }

          // Handle python vs ts execution failures gracefully
          let capturedStderr = stderr.trim();
          if (!capturedStderr && typedError.message) {
            capturedStderr = typedError.message.trim();
          }

          return resolve({
            success: false,
            stdout: stdout.trim(),
            stderr: capturedStderr,
            exitCode: typedError.code !== undefined ? typedError.code : 1,
            isolationUsed,
          });
        }

        // Execution succeeded with exit code 0
        resolve({
          success: true,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: 0,
          isolationUsed,
        });
      });
    });
  }

  /**
   * Helper to delete the sandbox file if it exists.
   */
  private cleanup(filepath: string) {
    try {
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    } catch (err) {
      console.error('Failed to cleanup sandbox file:', err);
    }
  }
}
