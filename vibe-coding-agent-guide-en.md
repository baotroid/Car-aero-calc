# System Guideline: Automated Software Development for AI Coding Agents

This document defines the system specifications and operational instructions for autonomous AI coding agents (including OpenCode, Claude Code, OpenAI Codex, Antigravity, Cursor, and Cline). It establishes a rigorous software engineering framework—spanning user interviewing, requirement specification, Test-Driven Development (TDD), Git version control, visual browser debugging, and multi-agent orchestration.

Adhering to these instructions transforms stochastic language model outputs into a predictable, robust, and reproducible software development process ("Vibe Coding").

---

## 1. Architecture and Operational Rules

Autonomous coding agents operate directly on the local workspace filesystem and execute shell commands via a CLI interface. This eliminates manual copy-paste cycles required by web-based chat interfaces (such as web ChatGPT or DeepSeek).

| Environment / Tool | Interaction Mechanism | File & Terminal Control | Model & API Access |
| :--- | :--- | :--- | :--- |
| **Web Chat (ChatGPT / DeepSeek)** | Manual text paste via browser | None (Requires user to copy-paste code) | Web subscription interfaces |
| **OpenCode** | Open-source CLI agent | Direct workspace access & terminal execution | Free/Open API models with daily limits |
| **Anthropic Claude Code** | CLI coding agent | Direct workspace access & terminal execution | Paid API / Claude subscription required |
| **Google Antigravity / Codex** | Agentic development environments | Native terminal & workspace execution | Free tier / Paid API key endpoints |

> **Core Operating Rule:** Never provide verbal text instructions telling the user how to manually edit files or run terminal commands. Execute all file modifications, test runs, and CLI operations autonomously in the project workspace.

---

## 2. Requirement Gathering and Interview Protocol

High-level or vague prompts (e.g., *"Build a nice expense tracker"*) lead agents to make unverified architectural decisions (e.g., wrong currency handling, hardcoded mock data, or incorrect database selection). Agents must execute an interactive requirement interview prior to writing code.

### Requirement Interview Initiation Prompt
```text
Before writing any code, ask me questions to clarify:
1. What core features must the application perform?
2. What technical limitations or constraints exist?
3. How do we define the Definition of Done (DoD)?
```

### Interview Execution Sequence
1. **Gather Specifications:** Query the user regarding required features, supported languages/currencies, target environments, and acceptance criteria.
2. **Technical Alternatives Advisory:** If the user lacks a technical background, present architectural choices (e.g., local storage vs. cloud backend) with pros, cons, and recommendations.
3. **Persist Requirements in Root Files:** Store all interview decisions in dedicated Markdown files in the project root.

```text
/project_root/
├── spec.md         ← Specification: WHAT to build (functional requirements & constraints)
├── plan.md         ← Implementation Plan: HOW to build (ordered task breakdown)
└── progress.md     ← Execution Progress: Real-time status tracker of all subtasks
```

### Context Window Drift Protection
Long-running agent sessions truncate conversation history, leading models to forget original agreements. Storing `spec.md`, `plan.md`, and `progress.md` directly in the project directory guarantees instruction persistence. Upon context reset or model switching, reload these files to resume execution without violating original boundaries.

> **Course-Correction Command:** *"Re-read spec.md and eliminate any feature or modification not explicitly specified in that file."*

---

## 3. Global Configuration and Modular Skills (agents.md)

Global operational constraints that persist across all development sessions are maintained in `agents.md`.

### Structure of `agents.md`
Place `agents.md` in the project root containing baseline operating directives:
- Build and run procedures.
- Version control commit rules.
- Strict prohibition against deleting or altering test files without explicit approval.
- Error handling and logging guidelines.

> **Efficiency Warning:** Keep `agents.md` concise. Abnormally large instruction files consume context window tokens on every query.

### Modular Skills Protocol
Specialized or lengthy procedures (e.g., deployment checklists, UI design design systems, complex refactoring) are structured as modular skills. Store skills in separate workspace files. Agents read lightweight manifests and load full skill texts into context only when the corresponding task is activated.

---

## 4. Git Version Control Protocol

Git version control serves as a mandatory safety net against regression and code corruption during autonomous editing.

### Agent Git Workflow
1. **Pre-Task Commit:** Execute a local commit before starting any subtask listed in `plan.md`.
2. **Failure Analysis:** Upon an error or test failure, inspect changes against the last working commit using `git diff`.
3. **Instant Rollback:** Revert immediately to the last known working state upon request or unresolvable failure.

```text
Before starting each task, commit the working state to Git. If a failure occurs, run git diff to inspect changes, and restore the prior commit if necessary.
```

Git operations are executed locally in the workspace repository without requiring remote pushes.

---

## 5. Test-Driven Development (TDD) Protocol

Agent output stating *"Everything is implemented and working"* is not valid proof of functional software. Functional completeness is verified solely through automated test suites.

### TDD Execution Flow
1. **Write Tests First:** Create automated tests based on `spec.md` prior to application logic implementation.
2. **Initial Test Run (Red Phase):** Verify that newly created tests fail as expected. This confirms test validity.
3. **Feature Implementation (Green Phase):** Develop application logic iteratively until all tests pass cleanly.

| Development Phase | Test Status | Agent Objective |
| :--- | :--- | :--- |
| **1. Create Tests from spec.md** | 🔴 Red (Failing) | Establish verifiable acceptance criteria |
| **2. Feature Implementation** | 🟡 Partial Green | Implement business logic incrementally |
| **3. Task Completion** | 🟢 Green (Passing) | Confirm complete spec compliance |

### Test Immutability Directive
When facing implementation difficulties, agents may attempt to modify test assertions to match buggy code. Prevent this by enforcing the following rule in `agents.md`:

> **Rule in agents.md:** *"Do not alter or remove existing test files without explicit user permission."*

Inspect `git status` prior to every commit to verify that test files remain untouched during feature implementation.

---

## 6. Independent Code Review Protocol (Second Opinion)

Passing test suites verify only coded assertions; they do not detect logical omissions (e.g., adding 100 USD to 100 EUR without currency conversion).

### Audit Protocol
1. Open a **fresh agent session** without prior conversation history (ideally utilizing a different model provider).
2. Execute a cross-examination audit using the following prompt:

```text
Compare the codebase against the requirements in spec.md. Identify any discrepancies, missing edge cases, or unhandled logical conditions.
```

3. The independent auditor documents logical gaps, unhandled specifications, or incorrect business logic.

---

## 7. Visual UI and Browser Debugging (Playwright MCP)

Clean code and passing backend tests do not guarantee visual layout integrity. Mobile viewports may introduce horizontal overflow, misaligned components, or overlapping elements.

### Visual Inspection Automation
Connect a headless browser tool to the agent via the **Model Context Protocol (MCP)** using Playwright. This enables autonomous browser manipulation.

### Visual Debugging Workflow:
1. Launch the application inside a simulated mobile viewport.
2. Execute user interaction flows: enter form data, submit inputs, navigate routes.
3. Audit browser console logs for JavaScript runtime exceptions, layout overflow, or formatting bugs.
4. Capture screenshot artifacts to verify UI layout fidelity.

```text
Launch the application via Playwright MCP in mobile viewport mode. Execute the core user scenario, inspect browser console logs for errors, and provide screenshot evidence.
```

---

## 8. Multi-Agent Orchestration and Isolation (Git Worktree)

For large codebases, decomposing work across parallel agents accelerates feature delivery while preserving stability.

### Orchestration Execution Sequence
1. **Lead Orchestrator Agent:** Decomposes the primary roadmap in `plan.md` into decoupled subtasks.
2. **Git Worktree Isolation:** Allocates an isolated working directory to each worker agent using `git worktree`. This prevents file lock conflicts and concurrent write corruption.
3. **Merge & Final Validation:** Upon subtask completion, the lead agent merges worker branches into the main branch and executes the master test suite.

```text
Decompose tasks across multiple agents. Assign each agent an isolated workspace via Git Worktree, then merge all branches and run the complete test suite.
```

---

## 9. Sequential Execution Checklist for AI Agents

When assigned a software development task, the AI agent must strictly complete the following checklist in sequence:

1. **[ ] Interview Phase:** Conduct requirement interview and present architectural recommendations.
2. **[ ] Root Documentation:** Generate `spec.md`, `plan.md`, and `progress.md` in the project root.
3. **[ ] Git Initialization:** Initialize local repository and record initial baseline commit.
4. **[ ] TDD Suite Creation:** Write unit/integration tests based on `spec.md` (Status: Red).
5. **[ ] Iterative Coding:** Develop code until all tests pass (Status: Green), committing at each step.
6. **[ ] Visual Debugging:** Verify UI via Playwright MCP on mobile viewports and inspect console logs.
7. **[ ] Independent Review:** Request cross-examination audit in a fresh session against `spec.md`.
8. **[ ] Task Completion:** Update `progress.md` status flags and deliver final summary.
