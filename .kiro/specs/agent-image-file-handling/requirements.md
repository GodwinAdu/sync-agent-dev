# Requirements Document

## Introduction

This feature enables the customer agent to process image and document attachments sent by end-users through any channel. Images are passed directly to the gpt-4o-mini vision model as `image_url` content parts. Documents (PDF, DOCX, CSV, TXT) undergo server-side text extraction, with the extracted content injected as context before the user message. Metadata-only storage is used — attachment references are persisted in the existing `IConversationMessage.attachments` field without a dedicated file storage layer.

## Glossary

- **Attachment_Processor**: The server-side module responsible for validating, classifying, and processing file attachments before they reach the AI model.
- **Vision_Model**: The gpt-4o-mini model configured to accept multi-part content messages including `image_url` parts.
- **Text_Extractor**: The server-side service that converts document files (PDF, DOCX, CSV, TXT) into plain text.
- **Message_Builder**: The `buildMessageHistory()` function in `customer-agent.ts` that constructs the message array sent to the AI model.
- **AI_Response_Generator**: The `defaultAIResponseGenerator` function that sends messages to the AI model and returns a response.
- **Channel_Message**: The normalized inbound message from any channel, containing optional attachments with `type` and `url` fields.
- **Conversation_Message**: The persisted message record in `IConversationMessage`, containing optional attachments with `type`, `url`, and `placeholder` fields.

## Requirements

### Requirement 1: Attachment Validation

**User Story:** As a customer agent system, I want to validate incoming attachments against defined limits, so that oversized or excessive attachments do not degrade system performance.

#### Acceptance Criteria

1. WHEN a Channel_Message contains more than 5 attachments, THE Attachment_Processor SHALL reject the message and return a friendly error indicating the maximum of 5 attachments per message has been exceeded.
2. WHEN an individual attachment exceeds 10 MB in size, THE Attachment_Processor SHALL reject that attachment and return a friendly error indicating the 10 MB per-file limit has been exceeded.
3. WHEN the combined size of all attachments in a single message exceeds 20 MB, THE Attachment_Processor SHALL reject the message and return a friendly error indicating the 20 MB total limit has been exceeded.
4. THE Attachment_Processor SHALL accept files with MIME types matching PNG, JPG, JPEG, GIF, or WebP as valid image attachments.
5. THE Attachment_Processor SHALL accept files with MIME types matching PDF, DOCX, CSV, or TXT as valid document attachments.
6. WHEN an attachment has a MIME type that does not match any supported image or document type, THE Attachment_Processor SHALL reject that attachment and return a friendly message listing the supported file types.

### Requirement 2: Image Processing

**User Story:** As a customer agent system, I want to pass image attachments to the vision model as image_url content parts, so that the AI can analyze and describe visual content.

#### Acceptance Criteria

1. WHEN a message contains valid image attachments, THE Message_Builder SHALL construct a multi-part content array containing `image_url` content parts with the image URL for each image attachment.
2. WHEN a message contains both text and image attachments, THE Message_Builder SHALL include a `text` content part with the user message alongside the `image_url` content parts.
3. THE Message_Builder SHALL preserve the order of image attachments as received from the Channel_Message.
4. WHEN a message contains only image attachments and no text, THE Message_Builder SHALL construct a multi-part content array containing only the `image_url` content parts.

### Requirement 3: Document Processing

**User Story:** As a customer agent system, I want to extract text from document attachments and provide it as context to the AI, so that the agent can reference document content in its responses.

#### Acceptance Criteria

1. WHEN a message contains valid PDF attachments, THE Text_Extractor SHALL extract the text content from the PDF file.
2. WHEN a message contains valid DOCX attachments, THE Text_Extractor SHALL extract the text content from the DOCX file.
3. WHEN a message contains valid CSV attachments, THE Text_Extractor SHALL extract the text content from the CSV file.
4. WHEN a message contains valid TXT attachments, THE Text_Extractor SHALL extract the text content from the TXT file.
5. WHEN document text extraction succeeds, THE Message_Builder SHALL inject the extracted text as a text content part preceding the user message in the message array.
6. IF text extraction fails for a document attachment, THEN THE Message_Builder SHALL include a notice in the message context informing the AI that the document could not be read, along with the filename.

### Requirement 4: Metadata Storage

**User Story:** As a customer agent system, I want to persist attachment metadata in the existing conversation message record, so that attachment references are available for future retrieval without requiring a dedicated file storage layer.

#### Acceptance Criteria

1. WHEN a message with attachments is persisted, THE Conversation_Message SHALL store each attachment with `type` (MIME type), `url` (source URL), and `placeholder` (original filename) fields in the `attachments` array.
2. WHEN a message with attachments is persisted, THE Conversation_Message SHALL store the file size in bytes within the attachment metadata.
3. THE Conversation_Message SHALL retain the existing `attachments` field structure without introducing additional database collections or storage layers.

### Requirement 5: System Prompt Enhancement

**User Story:** As a customer agent system, I want the system prompt to include guidance on handling visual and document content, so that the AI produces contextually appropriate responses when attachments are present.

#### Acceptance Criteria

1. WHEN image attachments are present in a message, THE system prompt SHALL include instructions directing the AI to describe visual content in detail and reference specific elements observed in the images.
2. WHEN document attachments are present in a message, THE system prompt SHALL include instructions directing the AI to treat the extracted text as reference context and cite specific sections when answering questions.
3. THE system prompt additions SHALL be appended only when the current message contains attachments, avoiding unnecessary prompt length for text-only messages.

### Requirement 6: Multi-Part Message Integration

**User Story:** As a developer, I want `buildMessageHistory()` and `defaultAIResponseGenerator` to support multi-part content messages, so that image and document data flows correctly to the AI model.

#### Acceptance Criteria

1. WHEN attachments are present, THE Message_Builder SHALL produce message objects with a `content` field containing an array of content parts instead of a plain string.
2. WHEN no attachments are present, THE Message_Builder SHALL continue to produce message objects with a `content` field containing a plain string.
3. THE AI_Response_Generator SHALL accept messages where the `content` field is either a string or an array of content parts.
4. THE AI_Response_Generator SHALL pass multi-part content messages to the gpt-4o-mini model without modification to the content structure.
5. WHEN reconstructing message history from persisted Conversation_Messages that include attachments, THE Message_Builder SHALL rebuild the multi-part content array using the stored attachment metadata.
