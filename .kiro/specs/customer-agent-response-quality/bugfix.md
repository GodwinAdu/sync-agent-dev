# Bugfix Requirements Document

## Introduction

The customer agent's responses are robotic, poorly formatted, and lack natural conversational flow. When customers ask off-topic or random questions, the agent either ignores them or responds awkwardly. The root cause is in the `buildCustomerAgentSystemPrompt` function in `lib/agent/system-prompt.ts` — the CORE RULES section provides only vague, minimal guidance on tone and style (e.g., "Be helpful, warm, and conversational" and "Use natural language, not robotic responses") without explicit instructions on response formatting, conversational patterns, paragraph spacing, or graceful handling of off-topic questions. This results in an agent that reads like a scripted FAQ bot rather than a natural, professional conversational partner.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a customer sends a message THEN the system generates responses that are flat, unspaced, and robotic with monotonous sentence structures and no paragraph breaks between distinct ideas

1.2 WHEN a customer asks a random or off-topic question (e.g., "what's the weather like?" or "tell me a joke") THEN the system either ignores the question, gives a blunt refusal, or responds with an awkward non-answer that breaks conversational flow

1.3 WHEN a customer asks a follow-up question or has a multi-turn conversation THEN the system produces responses with no smooth transitions, no acknowledgment of conversational context, and no variation in opening phrases

1.4 WHEN a customer asks a knowledge-base-answerable question THEN the system dumps information in a dense, unformatted block without proper spacing, bullet structure, or readable hierarchy

1.5 WHEN a customer expresses frustration or emotion in their message THEN the system responds with the same flat tone without acknowledging their sentiment or adapting its warmth level

### Expected Behavior (Correct)

2.1 WHEN a customer sends a message that requires a response of 3 or more sentences, THEN the system SHALL separate distinct topics or ideas with a blank line (paragraph break) so that no single paragraph exceeds 4 consecutive sentences. WHEN a customer sends a message, the system SHALL vary sentence openings such that no 2 consecutive sentences begin with the same word, and sentence length alternates between short and longer within a response. WHEN presenting 3 or more related points, the system SHALL use markdown bullet points or numbered lists. WHEN a multi-paragraph response is needed, the system SHALL structure it with: an opening line that addresses the question, a body with the substantive answer, and a closing line that offers further assistance. WHEN only a single-sentence answer is needed, the system SHALL respond concisely without forcing unnecessary formatting.

2.2 WHEN a customer asks a question that is unrelated to the project's domain (not answerable from the knowledge base, not a database query, and not about the company's products or services) THEN the system SHALL respond with an acknowledgment of no more than 1 sentence that does not answer the off-topic question, followed by a redirect statement that names a specific capability the agent can help with and invites the customer to ask a relevant question (e.g., "Ha, I wish I could check the weather for you! I'm here to help with [project domain] though — anything I can look up for you?"). IF there is active conversation history with prior domain-relevant messages, the system SHALL reference the prior topic in its redirect rather than giving a generic statement. The system SHALL NOT use the fallback message or offer escalation for off-topic questions, since those are reserved for domain-relevant questions that cannot be answered.

2.3 WHEN a customer asks a follow-up question in a conversation with 2 or more prior exchanges, THEN the system SHALL produce a response that does not reuse the same opening phrase as any of the previous 4 consecutive responses, includes at least one reference to the customer's immediately preceding message content or topic, and uses a transitional acknowledgment that connects the new answer to the prior exchange rather than starting with a generic filler phrase. The system SHALL draw from a pool of at least 5 distinct opening patterns (direct answer, empathetic lead-in, question recap, contextual bridge, topic continuation) and SHALL NOT use the same pattern in two consecutive responses. The system SHALL NOT default to fixed filler phrases such as "Sure!", "Of course!", "Absolutely!", or "Great question!".

2.4 WHEN a customer asks a knowledge-base-answerable question THEN the system SHALL begin with a 1-2 sentence conversational opening acknowledging the topic before presenting the KB information. WHEN the answer contains 3 or more distinct pieces of information, the system SHALL format them as a bulleted or numbered list with one item per line. WHEN the answer spans 2 or more distinct topics, the system SHALL separate each with a markdown heading and at least one blank line between sections. WHEN the answer contains only a single fact or short explanation, the system SHALL present it as concise conversational prose without unnecessary formatting. The system SHALL end with a brief closing sentence offering further assistance, and SHALL include at least one blank line between the opening, informational body, and closing sentence.

2.5 WHEN a customer expresses frustration or emotion (indicated by negative sentiment language such as complaints, expressions of confusion, urgency, disappointment, or repeated failed attempts) THEN the system SHALL respond with an empathy acknowledgment statement in the first sentence that names or mirrors the customer's concern (e.g., "I understand that's frustrating" or "I'm sorry you're running into this issue"), followed by the solution or answer in subsequent sentences, using validating language that avoids dismissive phrasing such as "just", "simply", or "obviously".

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a customer asks a question answerable from the knowledge base THEN the system SHALL CONTINUE TO answer from the KB context first and not make up information

3.2 WHEN a customer requests a database operation THEN the system SHALL CONTINUE TO use the appropriate database tools and confirm writes when configured

3.3 WHEN a customer asks something not covered by KB or database THEN the system SHALL CONTINUE TO use the fallback message and offer to escalate to a human agent

3.4 WHEN a customer's message triggers an escalation rule THEN the system SHALL CONTINUE TO escalate to a human agent as configured

3.5 WHEN the agent is configured with a specific language THEN the system SHALL CONTINUE TO respond in that configured language

3.6 WHEN sensitive fields are present in query results THEN the system SHALL CONTINUE TO mask them as "••••••••"

3.7 WHEN the agent has a custom tone directive configured THEN the system SHALL CONTINUE TO follow that tone directive in all responses
