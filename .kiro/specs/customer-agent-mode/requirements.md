# Requirements Document

## Introduction

This document defines the requirements for evolving SyncAgent from a pure AI database agent into a dual-purpose platform that also serves as a customer-facing support and engagement agent. The "Customer Agent Mode" enables developers to embed an AI-powered support agent in their applications that can answer customer questions, execute database operations on behalf of customers (with appropriate safeguards), route conversations to human agents, and operate across multiple communication channels. This combines the power of real-time database access with conversational customer support — a capability that existing tools like Tawk.to, Intercom, and Crisp cannot offer.

## Glossary

- **Customer_Agent**: The AI agent operating in customer-facing mode, capable of answering support questions and executing database operations on behalf of end-users
- **Knowledge_Base**: A collection of uploaded documents (PDFs, URLs, markdown) that the Customer_Agent uses via RAG (Retrieval-Augmented Generation) to answer product-related questions
- **Channel_Router**: The service responsible for receiving messages from external channels (WhatsApp, Email, SMS, Slack, Discord) and routing them into the unified conversation system
- **Human_Agent**: A human support representative who can take over conversations from the Customer_Agent
- **Handoff_Engine**: The system that detects when the Customer_Agent cannot resolve a conversation and routes it to a Human_Agent
- **Escalation_Rule**: A configurable condition (e.g., negative sentiment, specific keywords, repeated failures) that triggers a handoff to a Human_Agent
- **Conversation_Flow**: A developer-defined decision tree or scripted interaction path that the Customer_Agent follows for specific scenarios
- **Agent_Persona**: The configurable identity of the Customer_Agent including name, avatar, tone, and behavioral rules
- **Live_Inbox**: A real-time dashboard where Human_Agents view, manage, and respond to escalated conversations
- **Analytics_Engine**: The service that tracks conversation metrics, sentiment, resolution rates, and generates insights
- **Widget**: The existing vanilla JS chat widget served from /api/v1/widget, extended to support customer agent mode
- **Project**: The existing SyncAgent project model representing a developer's configured agent instance
- **Conversation**: The existing conversation model extended with channel, status, and assignment metadata

## Requirements

### Requirement 1: Hybrid Mode — Database-Aware Customer Support

**User Story:** As a developer, I want my customer-facing agent to query and modify the database on behalf of customers, so that customers get real-time answers and can perform actions without human intervention.

#### Acceptance Criteria

1. WHEN a Project is configured with customer agent mode enabled, THE Customer_Agent SHALL respond to end-user messages by searching the Knowledge_Base for relevant context and querying database tools, combining results from both sources into a single response
2. WHEN a customer asks a question that requires database data (e.g., "Where is my order?"), THE Customer_Agent SHALL query the relevant collection using the existing multi-tenant filter scoped to the customer's identity
3. WHEN a customer requests a write operation (e.g., "Cancel my subscription") and confirmWrites is enabled, THE Customer_Agent SHALL describe the intended change and wait for the customer to reply with an explicit confirmation before executing the database update
4. IF a customer requests a write operation and confirmWrites is disabled, THEN THE Customer_Agent SHALL reject the write request and inform the customer that the requested action is not available through the agent
5. WHILE customer agent mode is active, THE Customer_Agent SHALL enforce the Project's allowedOperations and blockedCollections restrictions for all database interactions
6. IF a customer requests a database operation that violates the Project's allowedOperations or blockedCollections restrictions, THEN THE Customer_Agent SHALL inform the customer that the requested action cannot be performed without revealing internal configuration details
7. WHEN the Customer_Agent executes a database operation on behalf of a customer, THE Conversation SHALL record the operation type, collection, and result status in the conversation metadata
8. IF a database operation fails during a customer interaction, THEN THE Customer_Agent SHALL present an error message indicating the operation could not be completed and offer to escalate to a Human_Agent

### Requirement 2: Multi-Channel Message Ingestion

**User Story:** As a developer, I want my customers to reach the support agent through WhatsApp, Email, SMS, Slack, and Discord, so that customers can use their preferred communication channel.

#### Acceptance Criteria

1. WHEN a message arrives via the WhatsApp Business API webhook, THE Channel_Router SHALL create a new Conversation if no open Conversation exists for the sender's phone number within the same Project, or append the message to the most recently updated open Conversation for that sender
2. WHEN an email is received at a configured support address, THE Channel_Router SHALL match the email to an existing open Conversation using the sender's email address and email thread headers, or create a new Conversation if no match is found, with the sender's email as the external user identifier
3. WHEN a message arrives via the SMS integration webhook, THE Channel_Router SHALL create a new Conversation if no open Conversation exists for the sender's phone number within the same Project, or append the message to the most recently updated open Conversation for that sender
4. WHEN a message arrives via a configured Slack channel or DM, THE Channel_Router SHALL create a new Conversation if no open Conversation exists for the Slack user ID within the same Project, or append the message to the most recently updated open Conversation for that sender
5. WHEN a message arrives via a configured Discord channel or DM, THE Channel_Router SHALL create a new Conversation if no open Conversation exists for the Discord user ID within the same Project, or append the message to the most recently updated open Conversation for that sender
6. THE Channel_Router SHALL normalize all incoming messages into the existing Conversation message format by extracting the text content as the message content field, setting the role to "user", recording the timestamp of receipt, and storing the source channel identifier and any channel-specific metadata in the Conversation metadata field
7. WHEN the Customer_Agent responds to a Conversation, THE Channel_Router SHALL deliver the response back through the same channel recorded in the Conversation metadata that the customer used to initiate the conversation
8. IF the Channel_Router fails to deliver an outbound response to the originating channel after 3 retry attempts, THEN THE Channel_Router SHALL mark the Conversation with a delivery failure status and record the failure reason in the Conversation metadata
9. IF an incoming message contains content not representable as plain text (such as images, audio, video, or file attachments), THEN THE Channel_Router SHALL store a reference to the attachment in the Conversation metadata and include a text placeholder indicating the attachment type in the message content

### Requirement 3: Knowledge Base and RAG Layer

**User Story:** As a developer, I want to upload product documentation so that the agent can answer customer questions from my docs without needing database queries.

#### Acceptance Criteria

1. WHEN a developer uploads a text-based PDF document (maximum 50 MB) through the dashboard, THE Knowledge_Base SHALL extract text content, chunk it, generate embeddings, and store the vectors for retrieval
2. WHEN a developer provides a URL, THE Knowledge_Base SHALL crawl the single linked page content (without following outbound links), chunk it, generate embeddings, and store the vectors for retrieval
3. WHEN a developer uploads markdown content (maximum 10 MB), THE Knowledge_Base SHALL chunk it, generate embeddings, and store the vectors for retrieval
4. WHEN a customer asks a question, THE Customer_Agent SHALL retrieve the top 5 most similar chunks from the Knowledge_Base (by cosine similarity) and include them as context before generating a response
5. WHEN the Knowledge_Base returns chunks used in generating a response, THE Customer_Agent SHALL include the source document title and document ID for each referenced chunk in the response metadata
6. THE Knowledge_Base SHALL support incremental updates without requiring full re-indexing of unchanged documents
7. IF a document upload fails parsing, THEN THE Knowledge_Base SHALL return an error indicating the failure reason and the list of supported formats (PDF, URL, Markdown)
8. IF a developer uploads a scanned or image-based PDF that yields no extractable text, THEN THE Knowledge_Base SHALL reject the upload with an error indicating that only text-based PDFs are supported

### Requirement 4: Conversation Flows and Decision Trees

**User Story:** As a developer, I want to define scripted conversation flows for common scenarios, so that the agent handles routine interactions consistently.

#### Acceptance Criteria

1. WHEN a developer creates a Conversation_Flow through the dashboard, THE System SHALL validate that the flow contains at least one trigger condition, at least one decision node, and at least one terminal node, and store the flow as a structured decision tree with nodes, conditions, and responses
2. WHEN a customer message matches a Conversation_Flow trigger condition based on keyword or phrase matching against the flow's configured trigger phrases, THE Customer_Agent SHALL follow the defined flow steps instead of generating a free-form response
3. IF a customer message matches trigger conditions for multiple Conversation_Flows, THEN THE Customer_Agent SHALL select the flow with the highest developer-assigned priority value
4. WHILE the Customer_Agent is executing a Conversation_Flow, THE Customer_Agent SHALL present the defined options or prompts at each decision node and track the customer's current position within the flow
5. WHEN a Conversation_Flow reaches a terminal node marked as "escalate", THE Handoff_Engine SHALL route the conversation to a Human_Agent
6. IF a customer provides input that does not match any branch in the active Conversation_Flow, THEN THE Customer_Agent SHALL fall back to free-form AI response generation and exit the active flow
7. IF a developer submits a Conversation_Flow with a circular reference or a node with no outgoing branches that is not marked as terminal, THEN THE System SHALL reject the flow and return an error message indicating the structural issue

### Requirement 5: Escalation Rules and Human Handoff

**User Story:** As a developer, I want to configure rules that automatically escalate conversations to human agents when the AI cannot resolve them, so that customers always get help.

#### Acceptance Criteria

1. WHEN a developer configures an Escalation_Rule (e.g., negative sentiment threshold, keyword match, repeated "I don't know" responses), THE Handoff_Engine SHALL evaluate the rule against each conversation turn and trigger on the first matching rule by configured priority order
2. WHEN an Escalation_Rule condition is met, THE Handoff_Engine SHALL change the Conversation status to "pending_handoff" and notify available Human_Agents via WebSocket within 2 seconds of detection
3. WHEN a Human_Agent accepts a conversation from the Live_Inbox, THE Conversation status SHALL change to "human_assigned" and subsequent messages SHALL route to the Human_Agent; IF another Human_Agent has already accepted the same conversation, THEN THE Live_Inbox SHALL display an error message indicating the conversation is already assigned
4. WHILE a Conversation is in "human_assigned" status, THE Customer_Agent SHALL not generate automatic responses for that Conversation
5. WHILE a Conversation is in "pending_handoff" status and the customer sends additional messages, THE Customer_Agent SHALL acknowledge receipt and inform the customer that a Human_Agent will respond shortly without generating a full AI resolution response
6. WHEN a Human_Agent marks a conversation as resolved, THE Conversation status SHALL change to "resolved" and the Customer_Agent SHALL resume handling new messages from that customer in that same Conversation
7. IF no Human_Agent accepts the conversation within the developer-configured timeout period (default: 5 minutes, configurable between 1 and 60 minutes), THEN THE Handoff_Engine SHALL notify the customer of the expected wait time and present a form to collect contact information for callback
8. WHEN a Human_Agent is handling a conversation, THE Live_Inbox SHALL display the full conversation history including AI responses and database operations performed

### Requirement 6: Agent Persona and Customization

**User Story:** As a developer, I want to customize the agent's name, avatar, tone, and behavior, so that the agent matches my brand identity.

#### Acceptance Criteria

1. WHEN a developer configures an Agent_Persona through the dashboard, THE Customer_Agent SHALL use the configured name and avatar in all customer-facing interactions including widget header, message attribution, and channel-delivered responses
2. WHEN a developer sets a tone directive (e.g., "professional", "friendly", "concise"), THE Customer_Agent SHALL incorporate the tone directive text into the system instruction for response generation
3. WHEN a developer configures business hours with a timezone and a new conversation is initiated outside those configured hours, THE Customer_Agent SHALL send the configured auto-reply message as the first response indicating the next available time based on the business hours schedule
4. WHILE a Conversation is ongoing and business hours end, THE Customer_Agent SHALL continue responding normally until the conversation is resolved or escalated
5. THE Agent_Persona configuration SHALL include fields for name (maximum 50 characters), avatar URL (must be a valid HTTPS URL), welcome message (maximum 500 characters), tone directive (maximum 200 characters), fallback message (maximum 500 characters), and business hours with timezone
6. WHEN a customer initiates a new conversation during business hours, THE Customer_Agent SHALL send the configured welcome message as the first response before addressing the customer's query
7. IF the Customer_Agent cannot find a relevant answer from the Knowledge_Base or database tools, THEN THE Customer_Agent SHALL respond with the configured fallback message

### Requirement 7: Live Agent Inbox and Dashboard

**User Story:** As a support team member, I want a real-time inbox to view and respond to escalated conversations, so that I can provide human support when the AI cannot resolve issues.

#### Acceptance Criteria

1. THE Live_Inbox SHALL display all conversations with status "pending_handoff" or "human_assigned" for the current Project within 2 seconds of a status change, delivered via WebSocket
2. WHEN a new conversation enters "pending_handoff" status, THE Live_Inbox SHALL emit an audio and visual notification to all connected Human_Agents
3. WHEN a Human_Agent sends a message through the Live_Inbox, THE Channel_Router SHALL deliver the message to the customer through the original conversation channel within 5 seconds
4. THE Live_Inbox SHALL display the Human_Agent's availability status (online, away, offline) to other team members
5. WHEN a Human_Agent changes their availability status to "offline", THE Handoff_Engine SHALL exclude that agent from routing decisions
6. THE Live_Inbox SHALL support assigning conversations to specific Human_Agents based on configurable routing rules (round-robin, skill-based, or manual)
7. THE Live_Inbox SHALL display for each conversation: the customer identifier, the source channel, the conversation status, the time elapsed since the last customer message, and the most recent 2 messages as a preview
8. IF the Channel_Router fails to deliver a Human_Agent's message to the customer's channel, THEN THE Live_Inbox SHALL display an error indicator on the failed message and offer the Human_Agent the option to retry delivery
9. IF a Human_Agent's WebSocket connection is lost, THEN THE Live_Inbox SHALL attempt to reconnect automatically and, upon reconnection, synchronize any conversations or notifications that arrived during the disconnection period

### Requirement 8: Conversation Analytics and Insights

**User Story:** As a developer, I want to see analytics about customer conversations, so that I can understand common issues and improve my product documentation.

#### Acceptance Criteria

1. THE Analytics_Engine SHALL compute and display the conversation resolution rate (percentage of conversations with status "resolved" that were never in "human_assigned" status) for a developer-selected time period of daily, weekly, or monthly granularity
2. THE Analytics_Engine SHALL compute and display the average response time (in seconds) from customer message timestamp to the next agent reply timestamp, for a developer-selected time period of daily, weekly, or monthly granularity
3. THE Analytics_Engine SHALL compute and display the average customer satisfaction score based on post-conversation ratings collected on a 1-to-5 integer scale, displayed per selected time period
4. WHEN a conversation transitions to "resolved" or "closed" status, THE Analytics_Engine SHALL classify the primary topic from the conversation content and aggregate topic frequency into a "Common Questions" report showing the top 20 topics
5. IF the computed sentiment score (on a scale of -1.0 to 1.0) for any conversation turn drops below the project's configured sentiment threshold (default: -0.5), THEN THE Analytics_Engine SHALL mark the conversation as "negative_sentiment_flagged" and surface it in a flagged conversations list on the analytics dashboard
6. WHEN a conversation remains in "open" or "pending_handoff" status for longer than the project's configured unresolved duration (default: 24 hours), THE Analytics_Engine SHALL generate an alert notification delivered to the project owner via email and dashboard notification
7. THE Analytics_Engine SHALL track the number of conversations handed off to humans, the average human resolution time (in minutes from "human_assigned" to "resolved"), and the handoff reason distribution, for a developer-selected time period of daily, weekly, or monthly granularity
8. WHEN a conversation transitions to "resolved" status, THE System SHALL prompt the customer for a post-conversation rating (1-to-5 scale) and SHALL only include conversations with submitted ratings in the satisfaction score calculation

### Requirement 9: Webhook and Event Notifications

**User Story:** As a developer, I want to receive webhook notifications for key conversation events, so that I can integrate customer support data into my own systems.

#### Acceptance Criteria

1. WHEN a new conversation is created, THE System SHALL fire a webhook event with type "conversation.created" to all configured webhook endpoints for the Project, including in the payload: event type, conversation ID, project ID, customer identifier, channel, and an ISO 8601 timestamp
2. WHEN a conversation is escalated to a Human_Agent, THE System SHALL fire a webhook event with type "conversation.escalated" including the escalation reason, the Escalation_Rule that triggered it, and the conversation ID
3. WHEN a conversation is resolved, THE System SHALL fire a webhook event with type "conversation.resolved" including resolution metadata (resolved_by, duration in seconds, satisfaction_score if available) and the conversation ID
4. WHEN the Customer_Agent executes a database operation on behalf of a customer, THE System SHALL fire a webhook event with type "conversation.db_operation" including the conversation ID, operation type (read, create, update, or delete), target collection name, and a boolean success indicator
5. THE System SHALL retry failed webhook deliveries up to 3 times with exponential backoff starting at 5 seconds (5s, 25s, 125s), where a delivery is considered failed if the endpoint returns an HTTP status code outside the 2xx range or the request times out after 10 seconds
6. THE System SHALL deliver webhook events only to endpoints that are active and whose configured event subscriptions include the fired event type
7. THE System SHALL include an HMAC signature header computed using the endpoint's secret in each webhook delivery so that the receiver can verify authenticity

### Requirement 10: Channel Configuration and Management

**User Story:** As a developer, I want to configure and manage communication channels through the dashboard, so that I can connect my preferred channels without writing code.

#### Acceptance Criteria

1. WHEN a developer provides WhatsApp Business API credentials through the dashboard, THE System SHALL validate the credentials within 30 seconds and, upon successful validation, activate the WhatsApp channel and display its status as "connected"
2. WHEN a developer configures an email forwarding address, THE System SHALL generate a unique inbound email address and activate the email channel
3. WHEN a developer provides Twilio SMS credentials through the dashboard, THE System SHALL validate the credentials within 30 seconds and, upon successful validation, activate the SMS channel and display its status as "connected"
4. WHEN a developer provides Slack Bot credentials through the dashboard, THE System SHALL validate the OAuth token within 30 seconds and, upon successful validation, activate the Slack channel and display its status as "connected"
5. WHEN a developer provides Discord Bot credentials through the dashboard, THE System SHALL validate the bot token within 30 seconds and, upon successful validation, activate the Discord channel and display its status as "connected"
6. THE System SHALL display the connection status (connected, disconnected, error) for each configured channel on the dashboard, updated in real-time via WebSocket
7. IF channel credentials become invalid or expire, THEN THE System SHALL mark the channel as disconnected, update the dashboard status in real-time, and notify the project owner via email and a dashboard alert
8. IF credential validation fails for any channel, THEN THE System SHALL not activate the channel, retain the channel status as "disconnected", and display an error message indicating the validation failure reason
9. WHEN a developer requests to disconnect a configured channel through the dashboard, THE System SHALL deactivate the channel, remove stored credentials, and update the channel status to "disconnected"
