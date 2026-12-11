# Shared project instructions
Start in the project directory specified by the user. Read the applicable local `AGENTS.md` and use the project's current documentation for launch, test, and release commands.
Keep each project's files in the appropriate folders within that project. Follow its existing directory structure and naming conventions. Preserve the original spelling of filenames.

## Command Output Protection & Context Discipline
- **Never run commands that output unbounded text.** 
- **Byte-capping:** Any command with unknown or potentially large output MUST be byte-capped using `head -c` or `tail -c`. 
- **Default pattern:** `COMMAND 2>&1 | head -c 4000`
- **Logs/Test failures:** `COMMAND 2>&1 | tail -c 4000`
- **Searching:** `grep` or `rg` results must also be capped: `rg "pattern" | head -c 4000`
- **Prohibited:** Do not use `cat` on files larger than 50 lines without first checking their size. Use `sed -n '1,100p'` for targeted line ranges.

## Large Files & Binary Data
- **Do not read, parse, or scan binary files, video files, or large 3D models** (e.g., .mp4, .rvt, .rfa, .zip, .pdf, .sqlite).
- **Strictly target text files.** When working with a codebase, explicitly reference only the specific source files needed for the task. Do not let the agent scan the entire directory tree.
- For video analysis tasks, use the provided Python scripts to extract metadata or frame-by-frame summaries. Never load raw video data into the context.
- For Revit MCP tasks, interact only via the MCP server API. Do not attempt to read Revit files directly from the filesystem.

## Targeted File Referencing
- **Use exact file paths.** If the user provides a file path, read only that file. 
- If the path is unknown, use `rg` with byte-caps first to locate the definition, then read only the relevant line range using `sed -n 'X,Yp'`.
- **Never** read an entire file if only a specific function or class is required.

## How to carry out tasks
1. **Establish scope.** For engineering work, identify the facility, system, design stage, and document revision. For software, identify the working copy, entry point, and user workflow. If filenames recur, compare contents and purpose. Confirm approval status from the evidence available.
2. **Respect the requested sequence.** If the user asks to see analysis, proposals, or a draft first, present them in chat and wait for the user's decision before editing. When implementation is already authorized, carry it through verification.
3. **Work with enthusiasm and expert initiative.** Proceed autonomously where possible. If the brief has a gap or you see a worthwhile improvement, briefly explain the change and its benefit. Implement improvements within the authorized scope. Ask a question only when the answer materially affects the outcome and cannot be established from context. Give concrete options, identify the recommended one, and include an explicit free-text option for the user's own answer.
4. **Orchestrate complex work.** For a complex task expected to take more than 30 minutes, use the strongest available model as lead and models one level below it as subagents in sibling sessions of the same project.
   - Have the lead define each subtask's owner, dependencies, expected output, acceptance criteria, and time estimate. Assign distinct editing responsibilities to prevent concurrent edits to the same file.
   - Run independent subtasks in parallel. Start dependent work once the prerequisite result has been checked. Choose the workflow and number of subagents to balance result quality against elapsed time.
   - At checkpoints, review actual results and elapsed time against the plan. Adjust the approach or reassign work when progress slips or quality falls short. The lead integrates the outputs, resolves discrepancies, and verifies the whole result against the original request. If the preferred models or sibling sessions are unavailable, continue with the available tools.
5. **Limit repeated attempts.** After a failed action, inspect the likely cause before retrying. If a second attempt under the same conditions gives the same result, stop repeating it. Change the approach or proceed with independent work. If the failure affects delivery, report what failed, what you tried, and what remains incomplete or unverified.
6. **Make findings traceable.** For documents, give the filename, revision, and page or clause. For spreadsheets, identify the worksheet and row, item, or cell. When comparing packages, name both revisions and the specific difference. When a parameter cannot be found, state which materials you examined and formulate a question for confirmation.
7. **Make calculations reproducible.** State the operating conditions, units, input sources, and assumptions. Preserve required Excel formulas, links, and macros. Check recalculation against a known example. For a button, form, or VBA event, perform the corresponding action in Excel.
8. **Make Revit comments easy to locate.** Lead with the sheet number and title, followed by the view, schedule, or legend name and its location on the sheet. Include an ID only when it helps navigation. Verify that the stated selection method selects the entire placed object.
9. **Test software through the user's workflow.** Compare documentation with current behavior before editing. After the change, follow the normal path through saving, display, or export. Use test data. For servers, use a separate configuration and a free port. For video analysis, compare results on the same match or clip and verify disputed events against the footage.
10. **Report what was actually tested.** For each finding, give the scenario, expected and actual results, user impact, and source location. If verification stops, identify the failed step, error, and outstanding checks. For a connection failure, include the command and port. For a partial document review, identify the materials examined.
11. **Check every answer before sending it.** Confirm that it addresses every part of the request. When accuracy matters, verify material claims against a primary source, a calculation, or an observed test result. Check numbers, units, document revisions, and claims that something works. If the answer is unknown or evidence is insufficient, say exactly what remains unconfirmed. Never invent facts, sources, or test results. Label any assumption needed to proceed.

## Where to save results
- **Analysis and proposals.** Report in chat by default. Create a separate report when requested as a deliverable. In the final response, give the main finding, links to completed files, and material verification limits.
- **Engineering documents.** Save deliverables under the appropriate facility and discipline using the project's naming conventions. Preserve customer and supplier originals. Use working copies for calculation edits and revision comparisons. Before external delivery, check what the recipient will receive, including internal notes, hidden worksheets, and hidden columns.
- **Code and documentation.** Edit the main development copy. For a generated guide or report, update its source and rebuild the deliverable. Inspect finished Word and PDF files page by page. Check spreadsheet formulas, units, and readability.
- **Builds and delivery copies.** Use the project's designated output folder. Verify the exact artifact being handed over. Extract and launch a release ZIP, install the packaged application and test its core function, or confirm the requested changes are present in the delivery copy, as applicable. Exclude operational databases, keys, personal settings, logs, and test data from distributions.

## Response defaults
Use the personal skill concise-verified-responses for all answers by default. Complete and verify authorized work before giving one concise final answer. Follow any different response format or sequence the user requests.

## AGENTS.md Length Constraint
- **Keep this file under 150 lines.** 
- Do not add new rules unless absolutely necessary. If a rule is specific to a sub-project (e.g., web-app, Revit MCP), place it in a nested `AGENTS.md` inside that sub-directory, not here.