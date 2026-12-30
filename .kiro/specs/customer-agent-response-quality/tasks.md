# Implementation Plan

## Overview

Fix the vague CORE RULES in `buildCustomerAgentSystemPrompt` (`lib/agent/system-prompt.ts`) by replacing them with explicit, structured instructions for response formatting, off-topic handling, conversational variation, KB answer structure, and empathy detection. Uses the exploratory bugfix workflow: write tests first to confirm the bug, then implement the fix, then verify.

## Tasks

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Vague CORE RULES Produce Low-Quality Responses
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the system prompt lacks explicit quality rules
  - **Scoped PBT Approach**: Call `buildCustomerAgentSystemPrompt` with standard options and assert the output contains explicit formatting, off-topic handling, conversational variation, KB structure, and empathy detection rules
  - Test that the system prompt output contains:
    - Explicit paragraph break rules (max 4 sentences per paragraph)
    - Sentence variation rules (no 2 consecutive sentences start with the same word)
    - Off-topic handling section that distinguishes off-topic from domain-unanswerable (does NOT use fallback for off-topic)
    - Opening pattern pool with 5+ distinct patterns and no-reuse-in-last-4 constraint
    - KB answer template structure (conversational opening, bulleted body for 3+ facts, closing line)
    - Empathy detection signals (frustration, confusion, urgency) and empathy-first response structure
    - Banned dismissive words list ("just", "simply", "obviously")
    - Banned filler phrases list ("Sure!", "Of course!", "Absolutely!", "Great question!")
  - Run test on UNFIXED code
  - **EXPECTED OUTCOME**: Test FAILS (this is correct - the current CORE RULES only contain vague directives like "Be helpful, warm, and conversational" and "Use natural language, not robotic responses")
  - Document counterexamples found: system prompt text lacks all explicit quality rules, confirming root cause
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Operational Prompt Structure Unchanged
  - **IMPORTANT**: Follow observation-first methodology
  - Observe the structure of `buildCustomerAgentSystemPrompt` output on UNFIXED code for various option combinations
  - Observe: prompt with RAG chunks contains "KNOWLEDGE BASE CONTEXT" header and chunk content
  - Observe: prompt with schema contains rendered schema block with table/column details
  - Observe: prompt with permissions contains READ/CREATE/UPDATE/DELETE status emojis (✅/❌)
  - Observe: prompt with fallback message references it for domain-relevant unanswerable questions
  - Observe: prompt with language setting contains language enforcement rule
  - Observe: prompt with toneDirective contains tone directive block
  - Observe: prompt with write permissions contains write confirmation rules
  - Observe: prompt always contains persona block (name, welcome message, fallback)
  - Observe: prompt always contains sensitive field masking rule ("••••••••")
  - Write property-based tests generating random `CustomerAgentPromptOptions` (varying persona names, tone directives, RAG chunk counts, schema sizes, permission combinations, languages) and verify:
    - KB context block is present and correctly formatted when RAG chunks are provided
    - Schema block is present and correctly rendered when schema is provided
    - Permission display shows correct emojis for each permission combination
    - Fallback message is referenced for domain-relevant unanswerable questions
    - Language enforcement rule is present when language option is set
    - Tone directive block is included when toneDirective is provided
    - Write confirmation rules are present when write permissions are enabled
    - Persona block contains configured name, welcome message, and fallback message
    - Sensitive field masking rule is always present
    - Escalation reference is present when escalation is configured
  - Verify tests PASS on UNFIXED code (confirms baseline operational behavior)
  - **EXPECTED OUTCOME**: Tests PASS (confirms these structural elements exist in unfixed code and serve as regression baseline)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 3. Fix for vague CORE RULES producing low-quality agent responses

  - [x] 3.1 Implement the fix - Replace vague CORE RULES with explicit detailed instructions
    - In `lib/agent/system-prompt.ts`, in the `buildCustomerAgentSystemPrompt` function, replace the current vague CORE RULES bullet list with structured, detailed behavioral sections
    - Add **RESPONSE FORMATTING** section: paragraph breaks every 3-4 sentences, alternating sentence lengths, bullets for 3+ related points, open-body-close structure for multi-paragraph responses, concise single-sentence answers when appropriate
    - Add **OFF-TOPIC HANDLING** section: distinguish off-topic questions (not KB-answerable, not DB query, not domain-related) from unanswerable domain questions; off-topic gets friendly 1-sentence acknowledgment + redirect naming a specific capability; reference prior topic if conversation history exists; explicitly do NOT use fallback message or escalation for off-topic
    - Add **CONVERSATIONAL VARIATION** section: pool of 5+ opening patterns (direct answer, empathetic lead-in, question recap, contextual bridge, topic continuation); never reuse same pattern in last 4 consecutive responses; include reference to customer's prior message; use transitional acknowledgment; ban filler phrases ("Sure!", "Of course!", "Absolutely!", "Great question!")
    - Add **KB ANSWER FORMATTING** section: 1-2 sentence conversational opening → bulleted/numbered list for 3+ facts → heading separation for 2+ topics → closing line offering further help; single-fact answers as concise prose; blank lines between opening, body, and closing
    - Add **EMPATHY DETECTION** section: detect frustration signals (complaints, confusion, urgency, disappointment, repeated failed attempts); respond with empathy acknowledgment naming the concern in first sentence; follow with solution; ban dismissive words ("just", "simply", "obviously")
    - Ensure all existing operational rules (KB-first answering, DB tool usage, fallback/escalation, language enforcement, masking, tone directive, write confirmation) remain intact and unchanged
    - _Bug_Condition: isBugCondition(input) where CORE RULES contain only vague guidance without explicit formatting, off-topic, variation, KB structure, or empathy rules_
    - _Expected_Behavior: System prompt contains explicit, structured sections for all 5 behavioral concerns (formatting, off-topic, variation, KB structure, empathy)_
    - _Preservation: KB context block, schema block, permission display, fallback message, language rule, tone directive, write rules, persona block, masking rule all unchanged_
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x] 3.2 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Explicit Quality Rules Present in System Prompt
    - **IMPORTANT**: Re-run the SAME test from task 1 - do NOT write a new test
    - The test from task 1 encodes the expected behavior (all 5 behavioral sections present with explicit rules)
    - When this test passes, it confirms the system prompt now contains explicit formatting, off-topic, variation, KB structure, and empathy rules
    - Run bug condition exploration test from step 1
    - **EXPECTED OUTCOME**: Test PASSES (confirms the vague CORE RULES have been replaced with explicit detailed instructions)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [x] 3.3 Verify preservation tests still pass
    - **Property 2: Preservation** - Operational Prompt Structure Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 - do NOT write new tests
    - Run preservation property tests from step 2
    - **EXPECTED OUTCOME**: Tests PASS (confirms KB block, schema block, permissions, fallback, language, tone directive, write rules, persona, and masking are all structurally preserved after the fix)
    - Confirm all tests still pass after fix (no regressions)

- [x] 4. Checkpoint - Ensure all tests pass
  - Run full test suite to confirm both exploration and preservation tests pass
  - Verify no other existing tests are broken by the prompt changes
  - Ensure all tests pass, ask the user if questions arise

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3"] },
    { "id": 3, "tasks": ["4"] }
  ]
}
```

## Notes

- The fix targets ONLY the CORE RULES text content within `buildCustomerAgentSystemPrompt` in `lib/agent/system-prompt.ts`
- No changes to function signatures, parameters, or return types
- No changes to KB retrieval logic, database tool calling, escalation rules, or any operational behavior
- The fix changes HOW information is formatted and presented, not WHAT information is returned
- Property-based tests should generate random `CustomerAgentPromptOptions` to cover edge cases (empty RAG chunks, no tone directive, no language set, all permissions disabled)
