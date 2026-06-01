# Harness: Self-Healing AI Coding Agent Simulator

An advanced agentic software engineering simulator that generates code, runs isolated verification sandboxes, captures runtime execution tracebacks, and orchestrates an LLM-driven **Self-Healing Loop** to automatically repair compilation, import, syntax, and logical errors in **TypeScript** and **Python**.

---

## 🔄 Self-Healing Workflow

```mermaid
graph TD
    A[User Inputs Task Request] --> B[CodingAgent Drafts Initial Script]
    B --> C{Sandbox Isolation Selection}
    C -- Local --> D[Local Node/Python Subprocess]
    C -- Docker --> E[Resource-Capped Alpine Container]
    D --> F{Run Success?}
    E --> F
    F -- Yes (0) --> G[🎉 Mission Accomplished: Show Output]
    F -- No (Error) --> H[Capture Stderr / Traceback Logs]
    H --> I[Feed Error + Broken Code to CodingAgent]
    I --> J[Agent Analyzes & Heals Code]
    J --> K[Run Repaired Code in Sandbox]
    K --> F
```

---

## 🚀 Key Architectural Features

### 1. Robust API Failover (Gemini Cloud ⇆ Local Ollama)
To ensure high availability and prevent interruptions from rate limits, network outages, or API quotas, the core client implements a **transparent failover chain**:
* **Primary**: Cloud-hosted **Gemini API** (`gemini-2.5-flash`) powered by the modern `@google/genai` SDK.
* **Secondary (Fallback)**: Seamlessly reroutes prompt packets to a locally-hosted **Ollama** server running local models (e.g., `llama3`, `qwen2.5-coder`) on cache or API failure.

### 2. Dual-Isolated Execution Sandbox
The `ExecutionHarness` executes untrusted, agent-generated scripts inside two distinct isolation tiers:
* **Docker Container Sandbox (High Isolation)**: Mounts the workspace to clean Alpine-based images (`node:20-alpine` / `python:3.11-alpine`) with strict resource controls (`--memory=128m --cpus=0.5`).
* **Local Subprocess Sandbox (High Speed)**: Spawns sandboxed system subprocesses via `child_process.exec` with a strict `8000ms` watchdog timeout to immediately kill infinite loops.

### 3. Fault-Injection Simulation Engine
To prove the efficiency of the self-healing loops without waiting for accidental bugs:
* The orchestrator **intentionally injects a broken dependency import** (e.g., `import { nonExistentHelper } from './brokenFile'`) on Attempt 1.
* This triggers a sandbox crash, forcing the system to capture the stack trace, forward the context back to the AI Agent, compile a corrected build, and run attempt 2 successfully.

### 4. Professional ANSI Terminal UX
Provides a premium console dashboard interface using vibrant ANSI terminal escape colors to clearly visually separate Agent outputs, Sandbox telemetry, Error logs, and Healing milestones.

---

## 🛠 Tech Stack

* **Language**: TypeScript / Node.js
* **LLM Clients**: `@google/genai` SDK, Fetch HTTP Client (Ollama REST API)
* **Runtime Sandbox**: Docker CLI Daemon, Node.js `child_process`
* **Local Compilation**: `ts-node`, `typescript` compiler

---

## 📁 Repository Structure

```directory
Harness/
├── src/
│   ├── agent.ts        # CodingAgent class (handles initial drafts & healing logic)
│   ├── harness.ts      # ExecutionHarness class (Docker mountings & process watchdogs)
│   └── index.ts        # Harness CLI Orchestrator & Challenge Presets
├── package.json        # Script tasks & dependencies
├── tsconfig.json       # TypeScript configuration
└── .env                # Gemini API Keys and local model parameters
```

---

## ⚙️ Getting Started

### Prerequisites
* **Node.js 18+**
* **Ollama** running locally (if you plan to use fallback/offline mode).
* **Docker Desktop** running (if you plan to run scripts in Alpine containers).

### Setup and Running

1. Clone the repository and navigate to the directory:
   ```bash
   cd Harness
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create your `.env` configuration file:
   ```env
   GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
   OLLAMA_MODEL=qwen2.5-coder:7b
   ```

4. Run the Self-Healing CLI Engine:
   ```bash
   npm start
   ```

---

## 🛡️ Sandbox Isolation Settings Details

| Mode | Isolation Layer | Security Level | Best For |
|---|---|---|---|
| **Local** | System Subprocess | Basic (Timeout protected) | Quick local execution, low-footprint tests |
| **Docker** | Alpine Sandbox Container | Advanced (Resource capped) | Untrusted code, memory leak protection |
