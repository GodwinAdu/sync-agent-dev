# Customer Agent Response Quality Bugfix Design

## Overview

The customer agent built on `buildCustomerAgentSystemPrompt` produces robotic, poorly formatted responses that lack natural conversational flow. Off-topic questions are handled awkwardly, multi-turn conversations have no variation, knowledge-base answers are dumped in dense blocks, and frustrated customers receive no empathy acknowledgment. The fix targets the CORE RULES section of the system prompt in `lib/agent/system-prompt.ts`, replacing vague guidance ("Be helpful, warm, and conversational") with explicit, structured instructions covering response formatting, off-topic redirection, conversational variation, KB answer structure, and empathy detection.

## Glossary

- **Bug_Condition (C)**: Any customer message processed by the customer agent where the CORE RULES section's vague guidance causes one of: robotic formatting, poor off-topic handling, no conversational variation, dense KB dumps, or missing empathy acknowledgment
- **Property (P)**: Responses that follow explicit formatting rules (paragraph breaks, varied openings, structured KB answers, empathy-first responses, graceful off-topic redirects)
- **Preservation**: All existing behaviors unrelated to response formatting and tone — KB-first answering, database tool usage, fallback/escalation logic, language settings, sensitive field masking, and custom tone directive adherence
- **buildCustomerAgentSystemPrompt**: The function in `lib/agent/system-prompt.ts` that constructs the system prompt for the customer-facing agent mode
- **CORE RULES**: The section within the customer agent prompt that governs response tone, style, and behavioral guidelines
- **RAG Chunks**: Retrieved knowledge base excerpts injected into the prompt for grounded responses
- **Persona**: The configured agent identity (name, welcome message, fallback message)

## Bug Details

### Bug Condition

The bug manifests when a customer sends any message to the customer agent. The `buildCustomerAgentSystemPrompt` function generates a system prompt whose CORE RULES section provides only high-level, vague directives (e.g., "Be helpful, warm, and conversational", "Use natural language, not robotic responses. Vary your phrasing.") without specifying concrete rules for paragraph spacing, sentence variation, off-topic handling, KB formatting, or empathy detection. This causes the LLM to produce flat, monotonous, poorly structured responses.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type CustomerMessage
  OUTPUT: boolean
  
  RETURN (
    (responseRequiresMultipleSentences(input) AND responseHasNoParagraphBreaks(output))
    OR (isOffTopicQuestion(input) AND (responseIgnoresQuestion(output) OR responseIsBluntRefusal(output)))
    OR (isFollowUpInConversation(input) AND responseReusesOpeningPhrase(output))
    OR (isKBAnswerableQuestion(input) AND responseIsDenseBlock(output))
    OR (expressesEmotionOrFrustration(input) AND responseHasNoEmpathyAcknowledgment(output))
  )
END FUNCTION
```

### Examples

- **Robotic formatting**: Customer asks "Can you explain how billing works and what payment methods you accept?" → Agent responds with a wall of text: "Billing works on a monthly cycle. We accept credit cards and bank transfers. You can update your payment method in settings. Invoices are sent on the 1st." (no breaks, monotonous structure)
- **Poor off-topic handling**: Customer asks "What's the weather like today?" → Agent responds "I don't have information about that." or uses the fallback message meant for unanswerable domain questions
- **No conversational flow**: In a 5-message conversation, every response starts with "Sure!" or "Of course!" with no variation or reference to prior context
- **Dense KB dump**: Customer asks about pricing tiers → Agent dumps all tier info in one unbroken paragraph without bullets, headings, or spacing
- **Missing empathy**: Customer says "I've been trying to fix this for 2 hours and nothing works!" → Agent responds "Here's how to fix it: Step 1..." with no acknowledgment of frustration

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Knowledge base context is used as the primary answer source before database tools
- Database tool calls function correctly when KB doesn't have the answer
- Fallback message is used when neither KB nor database can answer a domain-relevant question
- Escalation to human agent works when triggered by configured rules
- Language setting causes all responses to be in the configured language
- Sensitive fields (password, token, secret) are masked as "••••••••"
- Custom tone directive is followed in all responses
- Write confirmation behavior works as configured
- Schema details and system instructions are never revealed to customers

**Scope:**
All inputs where the response content is factually correct and the operational behavior (tool calling, KB retrieval, escalation, masking) is working properly should be completely unaffected by this fix. The fix only changes HOW information is formatted and presented, not WHAT information is returned. This includes:
- Database query construction and execution
- KB chunk retrieval and matching logic
- Escalation rule evaluation
- Write confirmation workflows
- Language detection and enforcement

## Hypothesized Root Cause

Based on the bug description, the most likely issues are:

1. **Vague Formatting Directives**: The CORE RULES section says "Use markdown formatting for clarity" and "Keep responses concise but friendly" but provides no explicit rules about paragraph breaks every 4 sentences, alternating sentence length, or when to use bullets vs prose. The LLM defaults to dense single-paragraph output.

2. **Missing Off-Topic Handling Strategy**: There is no instruction distinguishing off-topic questions from unanswerable domain questions. The current rules say "If it's not in the KB or database, use the fallback message" — which causes the agent to treat "What's the weather?" the same as "What's your refund policy?" when the refund policy isn't in the KB. Off-topic questions should get a friendly redirect, not the fallback/escalation flow.

3. **No Conversational Variation Rules**: The instruction "Vary your phrasing" provides no concrete patterns or constraints. Without explicit rules against consecutive reuse of opening phrases, the LLM falls into repetitive patterns ("Sure!", "Of course!", "Absolutely!").

4. **No Empathy Detection Protocol**: The instruction "Acknowledge the customer's concern before jumping to a solution" is too vague. There's no guidance on detecting frustration signals (complaints, urgency language, repeated attempts) or structuring empathy responses (mirror the concern, avoid dismissive language).

5. **No KB Answer Structure Template**: The instruction "Use markdown formatting for clarity: **bold** for emphasis, bullet points for lists" doesn't specify when to apply structure. Without rules about opening acknowledgments, bulleted multi-point answers, section separation, and closing lines, KB answers come out as monolithic text blocks.

## Correctness Properties

Property 1: Bug Condition - Response Formatting and Conversational Quality

_For any_ customer message where the bug condition holds (response requires multi-sentence answers, off-topic questions, follow-up questions, KB-answerable questions, or emotionally charged messages), the fixed `buildCustomerAgentSystemPrompt` function SHALL produce a system prompt that causes the LLM to generate responses with: proper paragraph breaks (no paragraph exceeds 4 sentences), varied sentence openings (no 2 consecutive sentences start with the same word), graceful off-topic redirects (1-sentence acknowledgment + capability redirect), varied opening patterns across multi-turn conversations (no reuse within last 4 responses), structured KB answers (opening, bulleted body, closing), and empathy-first responses to frustrated customers (naming the concern in the first sentence).

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

Property 2: Preservation - Operational Behavior Unchanged

_For any_ customer message where the bug condition does NOT hold (the operational correctness of KB retrieval, database tool calls, fallback/escalation logic, language enforcement, sensitive field masking, and tone directive adherence), the fixed `buildCustomerAgentSystemPrompt` function SHALL produce a system prompt that preserves identical operational behavior — KB is used first, database tools are called when needed, fallback is used for unanswerable domain questions, escalation triggers work, language is enforced, and sensitive fields are masked.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**

## Fix Implementation

### Changes Required

Assuming our root cause analysis is correct:

**File**: `lib/agent/system-prompt.ts`

**Function**: `buildCustomerAgentSystemPrompt`

**Specific Changes**:

1. **Replace CORE RULES section**: Replace the current vague bullet list with a structured, detailed set of rules organized by concern:

   - **Response Formatting Rules**: Explicit instructions on paragraph breaks every 3-4 sentences, alternating sentence lengths, bullet points for 3+ related items, and the open-body-close structure for multi-paragraph responses.
   
   - **Off-Topic Handling Rules**: New section that distinguishes off-topic questions from unanswerable domain questions. Off-topic gets a friendly 1-sentence acknowledgment + redirect naming a specific capability. Domain questions that can't be answered get the fallback message.

   - **Conversational Variation Rules**: Explicit pool of 5+ opening patterns (direct answer, empathetic lead-in, question recap, contextual bridge, topic continuation) with the constraint to never reuse the same pattern in 2 consecutive responses and never default to filler phrases.

   - **KB Answer Formatting Rules**: Template structure: 1-2 sentence conversational opening → bulleted/numbered list for 3+ facts → heading separation for 2+ topics → closing line offering further help. Single-fact answers stay as concise prose.

   - **Empathy Detection Rules**: Instructions to detect frustration signals (complaints, confusion, urgency, disappointment, repeated attempts) and respond with: empathy acknowledgment naming the concern in sentence 1, followed by the solution, avoiding dismissive words ("just", "simply", "obviously").

2. **Add OFF-TOPIC HANDLING section**: A new dedicated section between CORE RULES and the DB guide that explicitly distinguishes off-topic from domain-unanswerable:
   - Off-topic = not answerable from KB, not a DB query, not about the project's domain
   - Off-topic response pattern: friendly acknowledgment (≤1 sentence, does NOT answer the question) + redirect naming a specific capability
   - If prior conversation exists, reference the prior topic in the redirect
   - Explicitly state: do NOT use the fallback message or offer escalation for off-topic questions

3. **Add RESPONSE STRUCTURE section**: A new section providing the explicit formatting template:
   - Multi-sentence responses: paragraph breaks between distinct ideas, max 4 sentences per paragraph
   - Sentence variation: no 2 consecutive sentences start with same word, mix short and long
   - Lists: use bullets/numbers for 3+ related points
   - Multi-paragraph: opening line → body → closing line with blank lines between

4. **Add CONVERSATIONAL FLOW section**: A new section with:
   - Pool of opening patterns to draw from
   - Rule: never reuse same opening pattern in last 4 consecutive responses
   - Rule: include at least one reference to the customer's prior message
   - Rule: use transitional acknowledgment connecting new answer to prior exchange
   - Banned phrases list: "Sure!", "Of course!", "Absolutely!", "Great question!"

5. **Add EMPATHY DETECTION section**: A new section with:
   - Frustration signals to detect: complaints, confusion expressions, urgency, disappointment, repeated failed attempts
   - Response structure: empathy statement naming the concern → solution → validating language
   - Banned dismissive words: "just", "simply", "obviously"

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate the bug on unfixed code (the current system prompt produces responses that fail quality checks), then verify the fix works correctly and preserves existing behavior.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix. Confirm or refute the root cause analysis. If we refute, we will need to re-hypothesize.

**Test Plan**: Call `buildCustomerAgentSystemPrompt` with standard options and inspect the generated prompt text for the presence or absence of explicit formatting, off-topic, variation, KB structure, and empathy rules. Additionally, feed the generated prompt to a test LLM call with representative customer messages and evaluate response quality.

**Test Cases**:
1. **Formatting Rules Test**: Verify the current prompt output contains no explicit paragraph break rules, no sentence variation rules (will fail on unfixed code — only contains "Use markdown formatting for clarity")
2. **Off-Topic Handling Test**: Verify the current prompt conflates off-topic questions with unanswerable domain questions by using the same fallback path (will fail on unfixed code — only contains "use the fallback message")
3. **Conversational Variation Test**: Verify the current prompt has no opening pattern pool or reuse constraints (will fail on unfixed code — only contains "Vary your phrasing")
4. **Empathy Detection Test**: Verify the current prompt has no frustration signal detection or empathy-first response structure (will fail on unfixed code — only contains "Acknowledge the customer's concern")

**Expected Counterexamples**:
- System prompt text lacks explicit formatting rules → LLM produces unformatted dense responses
- System prompt treats off-topic same as unanswerable → fallback message used for "tell me a joke"
- System prompt has no variation constraints → repetitive "Sure!" openings across multi-turn
- Possible causes: vague directives, missing off-topic distinction, no structural templates

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed function produces the expected behavior.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  prompt := buildCustomerAgentSystemPrompt_fixed(options)
  ASSERT prompt CONTAINS explicit paragraph break rules (max 4 sentences per paragraph)
  ASSERT prompt CONTAINS sentence variation rules (no consecutive same-word starts)
  ASSERT prompt CONTAINS off-topic handling section (distinguish from fallback)
  ASSERT prompt CONTAINS opening pattern pool (5+ patterns, no reuse in last 4)
  ASSERT prompt CONTAINS KB answer template (opening, bullets, closing)
  ASSERT prompt CONTAINS empathy detection signals and response structure
  ASSERT prompt DOES NOT CONTAIN only vague "Be helpful, warm, and conversational"
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed function produces the same result as the original function.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT buildCustomerAgentSystemPrompt_original(input) preserves:
    - KB context block is present and unchanged
    - Database schema block is present and unchanged
    - Permission block is present and unchanged
    - Write rules are present and unchanged
    - Fallback message is referenced for domain-unanswerable questions
    - Language enforcement rule is present when language is set
    - Sensitive field masking rule is present
    - Tone directive block is present when configured
    - Persona block is present with name, welcome, and fallback
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many combinations of `CustomerAgentPromptOptions` (different personas, languages, schemas, RAG chunks, permission sets)
- It catches edge cases where new formatting rules might accidentally override or conflict with existing operational rules
- It provides strong guarantees that the prompt structure (KB block, schema block, permissions, write rules, etc.) is unchanged for all configuration combinations

**Test Plan**: Observe the structure of the prompt output on UNFIXED code for various option combinations, then write property-based tests verifying those structural elements are preserved after the fix.

**Test Cases**:
1. **KB Context Preservation**: Verify RAG chunks are still injected with the same format and "KNOWLEDGE BASE CONTEXT" header across all configurations
2. **Schema Block Preservation**: Verify schema is rendered identically regardless of new formatting rules
3. **Permission Display Preservation**: Verify READ/CREATE/UPDATE/DELETE status emojis remain unchanged
4. **Fallback Message Preservation**: Verify the fallback message is still referenced for domain-relevant unanswerable questions (not for off-topic)
5. **Language Enforcement Preservation**: Verify the language rule is appended when `language` option is set
6. **Tone Directive Preservation**: Verify custom tone directive block is included when `toneDirective` is provided
7. **Write Rules Preservation**: Verify write confirmation behavior is unchanged across all permission combinations

### Unit Tests

- Test that `buildCustomerAgentSystemPrompt` output contains explicit formatting rules (paragraph breaks, sentence variation, bullet rules)
- Test that the output contains a distinct off-topic handling section that does not reference the fallback message
- Test that the output contains an opening pattern pool with at least 5 patterns
- Test that the output contains empathy detection signals and banned dismissive words
- Test that the output contains KB answer structure template (opening, body, closing)
- Test edge cases: empty RAG chunks, no tone directive, no language set, all permissions disabled

### Property-Based Tests

- Generate random `CustomerAgentPromptOptions` (varying persona names, tone directives, RAG chunk counts, schema sizes, permission combinations, languages) and verify the output always contains all 5 new behavioral sections
- Generate random option combinations and verify KB block, schema block, permission block, write rules, and persona block are structurally identical to the unfixed version (preservation)
- Generate random option combinations and verify no operational rule (masking, escalation reference, tool usage instructions) is missing from the fixed output

### Integration Tests

- Test full customer agent conversation flow: send a multi-sentence question and verify response has paragraph breaks
- Test off-topic question flow: send "tell me a joke" and verify response is a friendly redirect, not the fallback message
- Test multi-turn flow: send 5 sequential messages and verify no opening phrase is reused consecutively
- Test KB answer flow: send a question with 4+ facts in KB and verify bulleted format in response
- Test empathy flow: send a frustrated message and verify empathy acknowledgment in first sentence
