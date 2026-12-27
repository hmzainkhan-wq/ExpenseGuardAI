# ExpenseGuard AI
MS AI • Agentic AI • Project 3

## Project description

Expense reviewers must reconcile reimbursement requests with receipt data, policy limits and past payments. ExpenseGuard AI uses a LangGraph supervisor to delegate receipt verification, policy compliance and risk assessment. Pydantic validates claim inputs, model outputs and reviewer decisions. SQLite checkpoints preserve pending reviews across restarts. A human must approve, reduce and approve, or reject the request before the workflow can finish. Only authorized claims reach the simulated payment tool. The data consists of fictional employee claims, manually entered receipt fields, policy limits and prior reimbursements.

## Run the full project

Use Python 3.12. For model mode, install Ollama and start its desktop app or run `ollama serve` in another terminal. Download the model once with `ollama pull llama3.2:1b`. The model weights are external. No API key is required. Run these commands from the extracted folder.

Windows PowerShell

    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe app.py

macOS or Linux

    python3.12 -m venv .venv
    source .venv/bin/activate
    python -m pip install -r requirements.txt
    python app.py

Open http://127.0.0.1:5050/ and leave the terminal running. Use the root URL. The Python server connects the dashboard to LangGraph. The separate hosted preview uses browser storage and JavaScript rules only. The interface uses local Inter fonts, Lucide icons and a custom Flask frontend in place of the original Streamlit prototype.

## Viva demonstration

1. The first launch loads ten synthetic fixtures through the rules workflow. Six await review. Check Cafe Indigo for a duplicate. Reject it with a note. Open Brew Lab and edit PKR 4,200 to PKR 3,000, then confirm.
2. Use New expense with a fresh receipt ID, a valid purpose and equal claim and receipt totals. Select Ollama in the header for new claims. Inspect View workflow to distinguish model routing from automatic routing. The last remaining specialist and mandatory review are deterministic. An unavailable or malformed model response triggers a visible rules fallback.
3. Stop and restart the Python server while the new claim is pending. Open the saved claim, approve it with a note and inspect History. Submit the same merchant and receipt again. The duplicate blocks payment. A unique database constraint also protects against two pending claims approved sequentially.
4. The receipt tool checks fields only. There is no OCR. Risk flags include prior paid receipt matches, near-limit amounts and optional model context signals. Model output cannot waive a rule. Edit authorizes the displayed adjusted amount on confirmation. No real funds move.

## Architecture

Each case uses its UUID as the SQLite checkpoint thread. START routes to the supervisor. It selects an outstanding specialist and receives a structured result, repeating until all three checks finish. A LangGraph interrupt suspends the review node. A typed Command resumes the same thread. Rejections terminate directly. Authorized decisions reach a deterministic execution node that writes to the simulated ledger. The local browser exchanges JSON with /api/cases, /api/submit and /api/decide.

## Verification and limits

Run these with the virtual environment Python (Windows users can substitute .\.venv\Scripts\python.exe).

    python -m pytest -q test_engine.py
    python evaluate.py
    python live.py

The final command requires the running model and fails if it falls back to rules. See live-result.json for one recorded real inference run. The supervisor selected two workers and all three specialists returned typed advisory classifications. This tests connectivity and control flow. A single run cannot establish accuracy. Early free-text responses made unsupported claims, so the final system constrains model output to contextual labels and derives amounts and policy outcomes from code.

In results.json, the eight labeled synthetic meal fixtures passed receipt and policy checks against expected labels. Duplicate precision and recall were 1.0 on three positives and five negatives. All eight paused before payment. This is a small regression set, not a general fraud benchmark. test-results.txt records the separate automated suite, including mocked inference, restart, duplicate protection and web API tests.

This is a local single-operator teaching project. Use synthetic data only. The reviewer and submitter share a session. No production authentication, real payment integration or separate identity verification is provided. Do not expose the Flask development server or commit database files. Keep the bundled font and icon licenses with the source.
