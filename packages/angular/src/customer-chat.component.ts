import {
  Component,
  Input,
  Output,
  EventEmitter,
  ViewEncapsulation,
  OnInit,
  OnDestroy,
  signal,
  computed,
  effect,
  ElementRef,
  ViewChild,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import {
  computeTheme,
  type ThemeColors,
  type SyncAgentConfig,
  type GuestIdentity,
  type GuestFormConfig,
  type Message,
} from "@syncagent/js";
import { CustomerChatService } from "./customer-chat.service";
import { PusherService, type PusherMessage } from "./pusher.service";

/** Display message used internally for rendering the chat panel */
export interface DisplayMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  systemType?: "escalation" | "resolution" | "info";
}

/**
 * Pre-built customer support chat widget for Angular.
 *
 * Provides a complete chat experience including guest identification,
 * real-time messaging with AI and human agents, escalation display,
 * and satisfaction rating — all as a single drop-in component.
 *
 * Configuration resolution order:
 * 1. `config` input (from server config or manual object)
 * 2. `endpoint`, or `apiKey` with an optional `connectionString`
 * 3. Throws error if nothing provided
 *
 * ## Accessibility (WCAG AA)
 *
 * The template MUST include the following ARIA attributes:
 *
 * - Container: `role="region"` with `aria-label="Customer chat"`
 * - Chat panel (message list): `role="log"` with `aria-live="polite"` and `aria-label="Chat messages"` and `aria-relevant="additions"`
 * - Header: `aria-label="Chat header"`
 * - Toggle button (floating mode): `aria-label="Open chat"/"Close chat"` with `aria-expanded`
 * - Close button: `aria-label="Close chat"`
 * - Message input form: `role="form"` with `aria-label="Message input"`
 * - Message input field: `aria-label="Type your message"` with `aria-disabled` when loading
 * - Send button: `aria-label="Send message"` with `aria-disabled` when cannot submit
 * - Rating container: `role="group"` with `aria-label="Rate your experience"`
 * - Rating stars container: `role="radiogroup"` with `aria-label="Rating from 1 to 5 stars"`
 * - Each star: `role="radio"` with `aria-checked`, `aria-label="N star(s)"`, roving tabindex
 * - Escalation banner: `role="status"` with `aria-live="polite"` and `aria-label="Escalation status"`
 * - Loading indicator: `role="status"` with `aria-label="Loading response"`
 * - Guest form fields: proper `<label>` elements or `aria-label` attributes
 * - Decorative icons: `aria-hidden="true"`
 *
 * Keyboard navigation:
 * - Tab: moves through interactive elements (toggle, close, input, send, stars)
 * - Enter/Space: activates buttons and submits forms
 * - Arrow Left/Right: navigates between rating stars (roving tabindex)
 * - Enter on input: submits message
 *
 * Focus management:
 * - On guest form → chat transition: focus moves to Message_Input within 100ms
 * - All interactive elements have visible focus indicators (2px outline, 3:1 contrast)
 * - Focus indicators use the accent color from the theme via CSS custom property
 *
 * @example
 * ```html
 * <syncagent-customer-chat
 *   endpoint="/api/syncagent"
 *   [accentColor]="'#6366f1'"
 *   (escalated)="onEscalated()"
 *   (resolved)="onResolved($event)"
 * />
 * ```
 */
@Component({
  selector: "syncagent-customer-chat",
  standalone: true,
  imports: [CommonModule, FormsModule],
  encapsulation: ViewEncapsulation.None,
  providers: [CustomerChatService, PusherService],
  template: `
    <!-- Floating mode: toggle button -->
    <button
      *ngIf="mode === 'floating'"
      type="button"
      class="syncagent-cc-toggle"
      [style.position]="'fixed'"
      [style.bottom]="'20px'"
      [style.right]="position === 'bottom-right' ? '20px' : 'auto'"
      [style.left]="position === 'bottom-left' ? '20px' : 'auto'"
      [style.width]="'56px'"
      [style.height]="'56px'"
      [style.border-radius]="'50%'"
      [style.background-color]="theme().accent"
      [style.color]="theme().userBubbleText"
      [style.border]="'none'"
      [style.cursor]="'pointer'"
      [style.display]="'flex'"
      [style.align-items]="'center'"
      [style.justify-content]="'center'"
      [style.box-shadow]="'0 4px 12px rgba(0, 0, 0, 0.15)'"
      [style.z-index]="9999"
      [style.outline]="'none'"
      [attr.aria-label]="isOpen() ? 'Close chat' : 'Open chat'"
      [attr.aria-expanded]="isOpen()"
      (click)="togglePanel()"
    >
      <!-- Chat icon when closed -->
      <svg *ngIf="!isOpen()" width="24" height="24" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
      </svg>
      <!-- Close icon when open -->
      <svg *ngIf="isOpen()" width="24" height="24" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>

    <!-- Chat panel container -->
    <div
      *ngIf="mode === 'inline' || isOpen()"
      class="syncagent-cc-container"
      [class]="className || ''"
      [style.position]="mode === 'floating' ? 'fixed' : 'relative'"
      [style.bottom]="mode === 'floating' ? '88px' : 'auto'"
      [style.right]="mode === 'floating' && position === 'bottom-right' ? '20px' : 'auto'"
      [style.left]="mode === 'floating' && position === 'bottom-left' ? '20px' : 'auto'"
      [style.width]="mode === 'floating' ? '380px' : '100%'"
      [style.height]="mode === 'floating' ? '520px' : '100%'"
      [style.border-radius]="'12px'"
      [style.box-shadow]="mode === 'floating' ? '0 8px 32px rgba(0, 0, 0, 0.12)' : 'none'"
      [style.display]="'flex'"
      [style.flex-direction]="'column'"
      [style.overflow]="'hidden'"
      [style.background-color]="theme().background"
      [style.border]="'1px solid ' + theme().border"
      [style.z-index]="mode === 'floating' ? 9998 : 'auto'"
      [style.font-family]="'-apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif'"
      role="region"
      aria-label="Customer support chat"
    >
      <!-- Header -->
      <div
        class="syncagent-cc-header"
        [style.display]="'flex'"
        [style.align-items]="'center'"
        [style.justify-content]="'space-between'"
        [style.padding]="'16px 20px'"
        [style.background-color]="theme().accent"
        [style.border-radius]="'12px 12px 0 0'"
        [style.flex-shrink]="0"
      >
        <div [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'2px'" [style.min-width]="0" [style.flex]="1">
          <h2
            class="syncagent-cc-title"
            [style.font-size]="'15px'"
            [style.font-weight]="700"
            [style.color]="theme().userBubbleText"
            [style.margin]="0"
            [style.line-height]="'1.3'"
            [style.overflow]="'hidden'"
            [style.text-overflow]="'ellipsis'"
            [style.white-space]="'nowrap'"
          >{{ title }}</h2>
          <p
            class="syncagent-cc-subtitle"
            [style.font-size]="'12.5px'"
            [style.font-weight]="400"
            [style.color]="theme().userBubbleText"
            [style.opacity]="0.85"
            [style.margin]="0"
            [style.line-height]="'1.4'"
            [style.overflow]="'hidden'"
            [style.text-overflow]="'ellipsis'"
            [style.white-space]="'nowrap'"
          >{{ subtitle }}</p>
        </div>
        <!-- Close button (floating mode only) -->
        <button
          *ngIf="mode === 'floating'"
          type="button"
          class="syncagent-cc-close-btn"
          [style.display]="'flex'"
          [style.align-items]="'center'"
          [style.justify-content]="'center'"
          [style.width]="'28px'"
          [style.height]="'28px'"
          [style.border-radius]="'50%'"
          [style.border]="'none'"
          [style.background]="'rgba(255, 255, 255, 0.2)'"
          [style.color]="theme().userBubbleText"
          [style.cursor]="'pointer'"
          [style.font-size]="'16px'"
          [style.line-height]="1"
          [style.flex-shrink]="0"
          [style.margin-left]="'12px'"
          [style.outline]="'none'"
          aria-label="Close chat"
          (click)="closePanel()"
        >✕</button>
      </div>

      <!-- Guest Form (shown when not identified) -->
      <div
        *ngIf="!chatService.isIdentified()"
        class="syncagent-cc-guest-form"
        [style.flex]="1"
        [style.display]="'flex'"
        [style.flex-direction]="'column'"
        [style.padding]="'24px 20px'"
        [style.gap]="'16px'"
        [style.overflow-y]="'auto'"
        [style.background-color]="theme().background"
      >
        <div [style.text-align]="'center'" [style.margin-bottom]="'8px'">
          <h3
            [style.font-size]="'16px'"
            [style.font-weight]="600"
            [style.color]="theme().text"
            [style.margin]="'0 0 4px 0'"
          >{{ guestForm?.title || 'Welcome!' }}</h3>
          <p
            [style.font-size]="'13px'"
            [style.color]="theme().textSecondary"
            [style.margin]="0"
          >{{ guestForm?.subtitle || 'Please introduce yourself to get started.' }}</p>
        </div>

        <!-- Name field -->
        <div class="syncagent-cc-field" [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'4px'">
          <label
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            for="syncagent-guest-name"
          >Name *</label>
          <input
            id="syncagent-guest-name"
            type="text"
            [placeholder]="guestForm?.namePlaceholder || 'Your name'"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + (guestErrors()['name'] ? '#ef4444' : theme().inputBorder)"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [ngModel]="guestName()"
            (ngModelChange)="guestName.set($event)"
            aria-required="true"
            [attr.aria-invalid]="!!guestErrors()['name']"
            [attr.aria-describedby]="guestErrors()['name'] ? 'syncagent-name-error' : null"
          />
          <span
            *ngIf="guestErrors()['name']"
            id="syncagent-name-error"
            [style.font-size]="'12px'"
            [style.color]="'#ef4444'"
            role="alert"
          >{{ guestErrors()['name'] }}</span>
        </div>

        <!-- Email field -->
        <div class="syncagent-cc-field" [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'4px'">
          <label
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            for="syncagent-guest-email"
          >Email *</label>
          <input
            id="syncagent-guest-email"
            type="email"
            [placeholder]="guestForm?.emailPlaceholder || 'your@email.com'"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + (guestErrors()['email'] ? '#ef4444' : theme().inputBorder)"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [ngModel]="guestEmail()"
            (ngModelChange)="guestEmail.set($event)"
            aria-required="true"
            [attr.aria-invalid]="!!guestErrors()['email']"
            [attr.aria-describedby]="guestErrors()['email'] ? 'syncagent-email-error' : null"
          />
          <span
            *ngIf="guestErrors()['email']"
            id="syncagent-email-error"
            [style.font-size]="'12px'"
            [style.color]="'#ef4444'"
            role="alert"
          >{{ guestErrors()['email'] }}</span>
        </div>

        <!-- Phone field -->
        <div class="syncagent-cc-field" [style.display]="'flex'" [style.flex-direction]="'column'" [style.gap]="'4px'">
          <label
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            for="syncagent-guest-phone"
          >Phone</label>
          <input
            id="syncagent-guest-phone"
            type="tel"
            [placeholder]="guestForm?.phonePlaceholder || 'Phone number (optional)'"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + theme().inputBorder"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [ngModel]="guestPhone()"
            (ngModelChange)="guestPhone.set($event)"
          />
        </div>

        <!-- Submit button -->
        <button
          type="button"
          class="syncagent-cc-guest-submit"
          [style.padding]="'12px 20px'"
          [style.font-size]="'14px'"
          [style.font-weight]="600"
          [style.color]="theme().userBubbleText"
          [style.background-color]="theme().accent"
          [style.border]="'none'"
          [style.border-radius]="'8px'"
          [style.cursor]="'pointer'"
          [style.margin-top]="'8px'"
          [style.outline]="'none'"
          aria-label="Start chat"
          (click)="handleGuestSubmit()"
        >{{ guestForm?.buttonText || 'Start Chat' }}</button>
      </div>

      <!-- Chat Panel (shown when identified) -->
      <ng-container *ngIf="chatService.isIdentified()">
        <!-- Message list -->
        <div
          class="syncagent-cc-messages"
          [style.flex]="1"
          [style.overflow-y]="'auto'"
          [style.padding]="'16px'"
          [style.display]="'flex'"
          [style.flex-direction]="'column'"
          [style.gap]="'12px'"
          [style.background-color]="theme().background"
          role="log"
          aria-live="polite"
          aria-label="Chat messages"
          aria-relevant="additions"
        >
          <!-- Welcome message -->
          <div
            *ngIf="effectiveWelcomeMessage()"
            class="syncagent-cc-welcome"
            [style.padding]="'12px 16px'"
            [style.border-radius]="'4px 16px 16px 16px'"
            [style.background-color]="theme().assistantBubble"
            [style.color]="theme().assistantBubbleText"
            [style.font-size]="'14px'"
            [style.line-height]="'1.6'"
            [style.max-width]="'85%'"
            [style.align-self]="'flex-start'"
            aria-label="Welcome message"
          >{{ effectiveWelcomeMessage() }}</div>

          <!-- Messages -->
          <ng-container *ngFor="let msg of displayMessages(); trackBy: trackMessage">
            <!-- User message -->
            <div
              *ngIf="msg.role === 'user'"
              class="syncagent-cc-msg-user"
              [style.padding]="'10px 16px'"
              [style.border-radius]="'16px 4px 16px 16px'"
              [style.background-color]="theme().userBubble"
              [style.color]="theme().userBubbleText"
              [style.font-size]="'14px'"
              [style.line-height]="'1.6'"
              [style.max-width]="'80%'"
              [style.align-self]="'flex-end'"
              [style.word-break]="'break-word'"
            >{{ msg.content }}</div>

            <!-- Assistant message -->
            <div
              *ngIf="msg.role === 'assistant'"
              class="syncagent-cc-msg-assistant"
              [style.padding]="'10px 16px'"
              [style.border-radius]="'4px 16px 16px 16px'"
              [style.background-color]="theme().assistantBubble"
              [style.color]="theme().assistantBubbleText"
              [style.font-size]="'14px'"
              [style.line-height]="'1.6'"
              [style.max-width]="'85%'"
              [style.align-self]="'flex-start'"
              [style.word-break]="'break-word'"
            >{{ msg.content }}</div>

            <!-- System message -->
            <div
              *ngIf="msg.role === 'system'"
              class="syncagent-cc-msg-system"
              [style.padding]="'8px 14px'"
              [style.border-radius]="'8px'"
              [style.background-color]="darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)'"
              [style.border]="'1px solid ' + theme().border"
              [style.color]="theme().textSecondary"
              [style.font-size]="'12.5px'"
              [style.line-height]="'1.5'"
              [style.text-align]="'center'"
              [style.align-self]="'center'"
              [style.max-width]="'90%'"
              [style.font-style]="'italic'"
              role="status"
            >
              <span *ngIf="msg.systemType === 'escalation'">&#x1F504; </span>
              <span *ngIf="msg.systemType === 'resolution'">&#x2713; </span>
              {{ msg.content }}
            </div>
          </ng-container>

          <!-- Loading indicator -->
          <div
            *ngIf="chatService.isLoading()"
            class="syncagent-cc-loading"
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.gap]="'4px'"
            [style.padding]="'10px 16px'"
            [style.border-radius]="'4px 16px 16px 16px'"
            [style.background-color]="theme().assistantBubble"
            [style.align-self]="'flex-start'"
            [style.max-width]="'80px'"
            role="status"
            aria-label="Loading response"
          >
            <span class="syncagent-cc-dot" [style.width]="'8px'" [style.height]="'8px'" [style.border-radius]="'50%'" [style.background-color]="theme().textSecondary" [style.opacity]="0.6"></span>
            <span class="syncagent-cc-dot" [style.width]="'8px'" [style.height]="'8px'" [style.border-radius]="'50%'" [style.background-color]="theme().textSecondary" [style.opacity]="0.8"></span>
            <span class="syncagent-cc-dot" [style.width]="'8px'" [style.height]="'8px'" [style.border-radius]="'50%'" [style.background-color]="theme().textSecondary" [style.opacity]="1"></span>
          </div>
        </div>

        <!-- Escalation Banner -->
        <div
          *ngIf="chatService.isEscalated() && !chatService.isResolved()"
          class="syncagent-cc-escalation"
          [style.display]="'flex'"
          [style.align-items]="'center'"
          [style.gap]="'8px'"
          [style.padding]="'10px 16px'"
          [style.background-color]="darkMode ? (theme().accent + '1a') : (theme().accent + '12')"
          [style.border-top]="'1px solid ' + (darkMode ? (theme().accent + '33') : (theme().accent + '28'))"
          [style.border-bottom]="'1px solid ' + (darkMode ? (theme().accent + '33') : (theme().accent + '28'))"
          [style.font-size]="'13px'"
          [style.line-height]="'1.4'"
          [style.color]="theme().text"
          role="status"
          aria-live="polite"
          aria-label="Escalation status"
        >
          <span
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.justify-content]="'center'"
            [style.width]="'24px'"
            [style.height]="'24px'"
            [style.border-radius]="'50%'"
            [style.background-color]="theme().accent"
            [style.flex-shrink]="0"
            aria-hidden="true"
          >
            <svg [style.width]="'14px'" [style.height]="'14px'" [style.color]="theme().userBubbleText" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
            </svg>
          </span>
          <span [style.font-weight]="500" [style.color]="theme().textSecondary">
            You are now connected with a
            <span [style.color]="theme().accent" [style.font-weight]="600"> human agent</span>.
            They will assist you shortly.
          </span>
        </div>

        <!-- Satisfaction Rating (shown when resolved) -->
        <div
          *ngIf="chatService.isResolved()"
          class="syncagent-cc-rating"
          [style.display]="'flex'"
          [style.flex-direction]="'column'"
          [style.align-items]="'center'"
          [style.gap]="'12px'"
          [style.padding]="'16px'"
          [style.background-color]="theme().surface"
          [style.border-top]="'1px solid ' + theme().border"
          role="group"
          aria-label="Rate your experience"
        >
          <p
            [style.font-size]="'14px'"
            [style.font-weight]="500"
            [style.color]="theme().text"
            [style.margin]="0"
          >{{ ratingSubmitted() ? 'Rating submitted' : 'How was your experience?' }}</p>

          <div
            class="syncagent-cc-stars"
            [style.display]="'flex'"
            [style.gap]="'4px'"
            [style.align-items]="'center'"
            role="radiogroup"
            aria-label="Rating from 1 to 5 stars"
          >
            <button
              *ngFor="let star of [1, 2, 3, 4, 5]"
              type="button"
              class="syncagent-cc-star"
              role="radio"
              [attr.aria-checked]="selectedRating() === star"
              [attr.aria-label]="star + (star > 1 ? ' stars' : ' star')"
              [style.background]="'none'"
              [style.border]="'none'"
              [style.padding]="'4px'"
              [style.cursor]="ratingSubmitted() ? 'default' : 'pointer'"
              [style.font-size]="'28px'"
              [style.line-height]="1"
              [style.color]="star <= (hoveredRating() || selectedRating() || 0) ? theme().accent : theme().border"
              [style.outline]="'none'"
              [style.border-radius]="'4px'"
              [style.opacity]="ratingSubmitted() ? 0.8 : 1"
              [disabled]="ratingSubmitted()"
              (click)="handleRating(star)"
              (mouseenter)="hoveredRating.set(star)"
              (mouseleave)="hoveredRating.set(0)"
              (keydown)="handleRatingKeydown($event, star)"
            >{{ star <= (hoveredRating() || selectedRating() || 0) ? '★' : '☆' }}</button>
          </div>

          <p
            *ngIf="ratingSubmitted()"
            [style.font-size]="'13px'"
            [style.font-weight]="500"
            [style.color]="theme().textSecondary"
            [style.margin]="0"
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.gap]="'6px'"
            role="status"
            aria-live="polite"
          >
            <span aria-hidden="true">✓</span>
            Thank you for your feedback!
          </p>
        </div>

        <!-- Message Input -->
        <form
          class="syncagent-cc-input"
          [style.display]="'flex'"
          [style.align-items]="'center'"
          [style.gap]="'8px'"
          [style.padding]="'12px 16px'"
          [style.border-top]="'1px solid ' + theme().border"
          [style.background-color]="theme().surface"
          [style.border-radius]="'0 0 12px 12px'"
          [style.flex-shrink]="0"
          role="form"
          aria-label="Message input"
          (submit)="handleSend($event)"
        >
          <input
            #messageInput
            type="text"
            class="syncagent-cc-text-input"
            [placeholder]="placeholder"
            [style.flex]="1"
            [style.padding]="'10px 14px'"
            [style.font-size]="'14px'"
            [style.line-height]="'1.5'"
            [style.color]="theme().text"
            [style.background-color]="theme().inputBackground"
            [style.border]="'1px solid ' + theme().inputBorder"
            [style.border-radius]="'8px'"
            [style.outline]="'none'"
            [style.min-width]="0"
            [disabled]="chatService.isLoading()"
            [ngModel]="inputValue()"
            (ngModelChange)="inputValue.set($event)"
            (keydown.enter)="handleSend($event)"
            aria-label="Type your message"
            [attr.aria-disabled]="chatService.isLoading()"
          />
          <button
            type="submit"
            class="syncagent-cc-send-btn"
            [style.display]="'flex'"
            [style.align-items]="'center'"
            [style.justify-content]="'center'"
            [style.width]="'36px'"
            [style.height]="'36px'"
            [style.border-radius]="'8px'"
            [style.border]="'none'"
            [style.background-color]="canSend() ? theme().accent : theme().border"
            [style.color]="canSend() ? theme().userBubbleText : theme().textSecondary"
            [style.cursor]="canSend() ? 'pointer' : 'not-allowed'"
            [style.flex-shrink]="0"
            [style.outline]="'none'"
            [style.opacity]="chatService.isLoading() ? 0.6 : 1"
            [disabled]="!canSend()"
            aria-label="Send message"
            [attr.aria-disabled]="!canSend()"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </form>
      </ng-container>
    </div>
  `,
  styles: [
    `
    /* ─── Focus Indicators (WCAG 2.1 — 2px outline, 3:1 contrast) ─────────── */
    .syncagent-cc-focusable:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
    }

    .syncagent-cc-toggle-btn:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15), 0 0 0 4px rgba(99, 102, 241, 0.2);
    }

    .syncagent-cc-input:focus-visible {
      border-color: var(--syncagent-accent, #6366f1);
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: -2px;
    }

    .syncagent-cc-send-btn:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
    }

    .syncagent-cc-close-btn:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 2px;
    }

    .syncagent-cc-star:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
      border-radius: 4px;
    }

    .syncagent-cc-guest-submit:focus-visible {
      outline: 2px solid var(--syncagent-accent, #6366f1);
      outline-offset: 2px;
    }

    /* ─── Loading animation ─────────────────────────────────────────────────── */
    @keyframes syncagent-dot-bounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40% { transform: scale(1); opacity: 1; }
    }

    .syncagent-cc-loading-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      animation: syncagent-dot-bounce 1.4s infinite ease-in-out both;
    }
    `,
  ],
})
export class SyncAgentCustomerChatComponent implements OnInit, OnDestroy {
  // ─── Connection Inputs ────────────────────────────────────────────────────────

  /**
   * The path where your server mounts createSyncAgentHandler() from @syncagent/server,
   * for example "/api/syncagent". The API key and connection string stay on your server.
   */
  @Input() endpoint?: string;

  /** A whole SDK config. When provided, endpoint, apiKey and connectionString are ignored. */
  @Input() config?: SyncAgentConfig;

  /** API key. Everyone who opens the page can read it: prefer `endpoint`. */
  @Input() apiKey?: string;

  /** Database connection string. Everyone who opens the page can read it: use `endpoint`. */
  @Input() connectionString?: string;

  // ─── User Identity ────────────────────────────────────────────────────────────

  /** Authenticated user ID — skips guest form when provided */
  @Input() externalUserId?: string;

  // ─── Display Mode ─────────────────────────────────────────────────────────────

  /** "floating" (fixed-position toggle) or "inline" (fills parent). Default: "floating" */
  @Input() mode: "floating" | "inline" = "floating";

  /** Position of floating widget. Default: "bottom-right" */
  @Input() position: "bottom-right" | "bottom-left" = "bottom-right";

  /** Whether floating panel starts open. Default: false */
  @Input() defaultOpen: boolean = false;

  // ─── Content ──────────────────────────────────────────────────────────────────

  /** Header title text (max 100 chars). Default: "Customer Support" */
  @Input() title: string = "Customer Support";

  /** Header subtitle text (max 200 chars). Default: "How can we help you?" */
  @Input() subtitle: string = "How can we help you?";

  /** Input placeholder text (max 150 chars). Default: "Type your message..." */
  @Input() placeholder: string = "Type your message...";

  /** Initial welcome message displayed before any interaction */
  @Input() welcomeMessage?: string;

  // ─── Theming ──────────────────────────────────────────────────────────────────

  /** Primary accent color (hex, rgb, or hsl). Default: "#6366f1" */
  @Input() accentColor?: string;

  /** Enable dark mode color scheme. Default: false */
  @Input() darkMode: boolean = false;

  /** Additional CSS class on root container */
  @Input() className?: string;

  // ─── Guest Form ───────────────────────────────────────────────────────────────

  /** Custom guest form configuration (title, subtitle, placeholders, button text) */
  @Input() guestForm?: GuestFormConfig;

  // ─── Real-time ────────────────────────────────────────────────────────────────

  /** Pusher app key for real-time human agent messages */
  @Input() pusherKey?: string;

  /** Pusher cluster (default: "us2") */
  @Input() pusherCluster?: string;

  // ─── Metadata ─────────────────────────────────────────────────────────────────

  /** Custom metadata attached to conversations */
  @Input() metadata?: Record<string, any>;

  // ─── Output Events ────────────────────────────────────────────────────────────

  /** Emitted when conversation is escalated to human agent */
  @Output() escalated = new EventEmitter<void>();

  /** Emitted when conversation is resolved, with conversation ID */
  @Output() resolved = new EventEmitter<string>();

  /** Emitted after guest form submission with the guest identity */
  @Output() guestIdentified = new EventEmitter<GuestIdentity>();

  // ─── Internal State (Signals) ─────────────────────────────────────────────────

  /** Whether the chat panel is open (floating mode only) */
  readonly isOpen = signal<boolean>(false);

  /** Messages received via Pusher (human agent messages during escalation) */
  readonly pusherMessages = signal<DisplayMessage[]>([]);

  /** Whether a satisfaction rating has been submitted */
  readonly ratingSubmitted = signal<boolean>(false);

  /** Current message input value */
  readonly inputValue = signal<string>("");

  /** Guest form field values */
  readonly guestName = signal<string>("");
  readonly guestEmail = signal<string>("");
  readonly guestPhone = signal<string>("");

  /** Guest form validation errors */
  readonly guestErrors = signal<Record<string, string>>({});

  /** Hovered star rating (0 = none) */
  readonly hoveredRating = signal<number>(0);

  /** Selected star rating (0 = none) */
  readonly selectedRating = signal<number>(0);

  /** Whether the escalation callback has been fired (prevents duplicates) */
  private escalationFired = false;

  /** Track previous isIdentified state for focus management */
  private wasIdentified: boolean | null = null;

  // ─── Computed Values ──────────────────────────────────────────────────────────

  /** Computed theme colors from accent color and dark mode flag */
  readonly theme = computed<ThemeColors>(() =>
    computeTheme(this.accentColor, this.darkMode)
  );

  /** Computed: whether the send button should be enabled */
  readonly canSend = computed<boolean>(() =>
    this.inputValue().trim().length > 0 && !this.chatService.isLoading()
  );

  /** Combined display messages from service messages + Pusher messages */
  readonly displayMessages = computed<DisplayMessage[]>(() => {
    const serviceMessages: DisplayMessage[] = this.chatService.messages().map(
      (msg, idx) => ({
        id: `msg-${idx}`,
        role: msg.role as "user" | "assistant" | "system",
        content: msg.content,
        timestamp: new Date(),
      })
    );

    // Append Pusher messages (from human agents) in chronological order
    const combined = [...serviceMessages, ...this.pusherMessages()];

    // Append error as inline system message if present
    const error = this.chatService.error();
    if (error) {
      combined.push({
        id: "error-inline",
        role: "system",
        content: error.message || "Something went wrong. Please try again.",
        timestamp: new Date(),
        systemType: "info",
      });
    }

    return combined;
  });

  /** Effective welcome message: prop takes precedence over API-returned */
  readonly effectiveWelcomeMessage = computed<string | null>(() =>
    this.welcomeMessage ?? this.chatService.welcomeMessage()
  );

  /** Set of existing message IDs for Pusher deduplication */
  readonly existingMessageIds = computed<Set<string>>(() => {
    const ids = new Set<string>();
    this.chatService.messages().forEach((_msg, idx) => ids.add(`msg-${idx}`));
    this.pusherMessages().forEach((msg) => ids.add(msg.id));
    return ids;
  });

  // ─── ViewChild References ─────────────────────────────────────────────────────

  @ViewChild("messageInput") messageInputRef?: ElementRef<HTMLInputElement>;

  // ─── Effects ──────────────────────────────────────────────────────────────────

  /** Effect: fire escalated output event exactly once per escalation */
  private escalationEffect = effect(() => {
    const isEscalated = this.chatService.isEscalated();
    if (isEscalated && !this.escalationFired) {
      this.escalationFired = true;
      this.escalated.emit();

      // Connect Pusher when escalated and pusherKey is provided
      if (this.pusherKey) {
        this.pusherService.connect(
          this.pusherKey,
          this.pusherCluster || "us2",
          this.chatService.conversationId() || "",
          this.existingMessageIds()
        );
      }
    }
    if (!isEscalated && this.escalationFired) {
      this.escalationFired = false;
    }
  });

  /** Effect: fire resolved output event and disconnect Pusher */
  private resolvedEffect = effect(() => {
    const isResolved = this.chatService.isResolved();
    const conversationId = this.chatService.conversationId();
    if (isResolved && conversationId) {
      this.resolved.emit(conversationId);
      this.pusherService.disconnect();
      this.pusherMessages.set([]);
    }
  });

  /** Effect: focus management on guest form → chat transition */
  private focusEffect = effect(() => {
    const isIdentified = this.chatService.isIdentified();

    if (this.wasIdentified === null) {
      this.wasIdentified = isIdentified;
      return;
    }

    if (!this.wasIdentified && isIdentified) {
      // Transition from guest form to chat — focus message input within 100ms
      setTimeout(() => {
        this.messageInputRef?.nativeElement?.focus();
      }, 50);
    }

    this.wasIdentified = isIdentified;
  });

  /** Effect: emit guestIdentified when guest identity changes */
  private guestIdentifiedEffect = effect(() => {
    const identity = this.chatService.guestIdentity();
    if (identity) {
      this.guestIdentified.emit(identity);
    }
  });

  // ─── Constructor ──────────────────────────────────────────────────────────────

  constructor(
    public chatService: CustomerChatService,
    private pusherService: PusherService
  ) {
    // Subscribe to Pusher messages
    this.pusherService.newMessage$.subscribe((message: PusherMessage) => {
      const displayMsg: DisplayMessage = {
        id: message.id,
        role: "assistant",
        content: (message as any).content || "",
        timestamp: message.timestamp ? new Date(message.timestamp) : new Date(),
      };
      this.pusherMessages.update((prev) => [...prev, displayMsg]);
    });
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────────

  ngOnInit(): void {
    // Initialize isOpen based on mode and defaultOpen
    this.isOpen.set(this.mode === "inline" ? true : this.defaultOpen);

    // Resolve configuration and configure the chat service
    const resolvedConfig = this.resolveConfig();
    this.chatService.configure({
      ...resolvedConfig,
      externalUserId: this.externalUserId,
      onEscalated: () => {
        // Handled by escalationEffect
      },
      onResolved: () => {
        // Handled by resolvedEffect
      },
      onGuestIdentified: () => {
        // Handled by guestIdentifiedEffect
      },
    });
  }

  ngOnDestroy(): void {
    this.pusherService.disconnect();
  }

  // ─── Public Methods (for template) ────────────────────────────────────────────

  /** Toggle the chat panel open/closed (floating mode) */
  togglePanel(): void {
    this.isOpen.update((v) => !v);
  }

  /** Close the chat panel (floating mode) */
  closePanel(): void {
    this.isOpen.set(false);
  }

  /** Send a message */
  async sendMessage(): Promise<void> {
    const content = this.inputValue().trim();
    if (!content) return;
    this.inputValue.set("");
    await this.chatService.sendMessage(content, this.metadata);
  }

  /** Submit guest identification form */
  submitGuestForm(): void {
    this.chatService.identifyGuest({
      name: this.guestName(),
      email: this.guestEmail(),
      phone: this.guestPhone() || undefined,
    });
  }

  /** Submit a satisfaction rating */
  async rateConversation(rating: number): Promise<void> {
    if (this.ratingSubmitted()) return;
    await this.chatService.rateConversation(rating);
    this.ratingSubmitted.set(true);
  }

  /** Handle guest form submission with validation */
  handleGuestSubmit(): void {
    const errors: Record<string, string> = {};
    const name = this.guestName().trim();
    const email = this.guestEmail().trim();

    if (!name) {
      errors['name'] = 'Name is required';
    }
    if (!email) {
      errors['email'] = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors['email'] = 'Please enter a valid email address';
    }

    this.guestErrors.set(errors);

    if (Object.keys(errors).length === 0) {
      this.submitGuestForm();
    }
  }

  /** Handle send message from form */
  handleSend(event: Event): void {
    event.preventDefault();
    this.sendMessage();
  }

  /** Handle rating star click */
  async handleRating(star: number): Promise<void> {
    if (this.ratingSubmitted()) return;
    this.selectedRating.set(star);
    await this.rateConversation(star);
  }

  /** Handle keyboard navigation for rating stars */
  handleRatingKeydown(event: KeyboardEvent, star: number): void {
    if (this.ratingSubmitted()) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = Math.min(star + 1, 5);
      const buttons = (event.target as HTMLElement).parentElement?.querySelectorAll('button');
      if (buttons && buttons[next - 1]) {
        (buttons[next - 1] as HTMLElement).focus();
      }
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      const prev = Math.max(star - 1, 1);
      const buttons = (event.target as HTMLElement).parentElement?.querySelectorAll('button');
      if (buttons && buttons[prev - 1]) {
        (buttons[prev - 1] as HTMLElement).focus();
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.handleRating(star);
    }
  }

  /** TrackBy function for message list */
  trackMessage(_index: number, msg: DisplayMessage): string {
    return msg.id;
  }

  // ─── Private Methods ──────────────────────────────────────────────────────────

  /**
   * Resolves the configuration for the customer chat component.
   *
   * Priority order:
   * 1. `config` input — use directly
   * 2. `endpoint`, or `apiKey` with an optional `connectionString`
   * 3. Throw error if nothing provided
   */
  private resolveConfig(): SyncAgentConfig {
    // Priority 1: config input takes precedence
    if (this.config) {
      return this.config;
    }

    // Priority 2: endpoint, or an apiKey
    if (this.endpoint) {
      return { endpoint: this.endpoint, customerMode: true, externalUserId: this.externalUserId };
    }
    if (this.apiKey !== undefined || this.connectionString !== undefined) {
      if (!this.apiKey || this.apiKey.trim() === "") {
        throw new Error(
          "SyncAgentCustomerChat: apiKey is required and cannot be empty"
        );
      }

      return {
        apiKey: this.apiKey,
        connectionString: this.connectionString || undefined,
        customerMode: true,
        externalUserId: this.externalUserId,
      };
    }

    // Priority 3: nothing provided — throw
    throw new Error(
      "SyncAgentCustomerChat: Pass an `endpoint`, a `config` or an `apiKey`"
    );
  }
}
