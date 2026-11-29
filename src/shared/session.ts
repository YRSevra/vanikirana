/**
 * Customer Session Manager and State Machine for Kirana Store Operations.
 *
 * Implements strict Multi-Customer Isolation and persistent single-customer sessions:
 * - IDLE -> ACTIVE -> PAUSED -> ACTIVE -> COMPLETED (or HELD / CANCELLED)
 * - Multiple utterances append to the same bill.
 * - Silence pauses never reset or destroy the bill.
 * - Paused listening prevents background voices from modifying the order.
 * - Customer A's items are strictly isolated from Customer B's items.
 */

import { ParsedLine, Product } from './types';
import { VoiceIntentResult } from './intent';

export type CustomerSessionState =
  | 'IDLE'
  | 'ACTIVE'
  | 'PAUSED'
  | 'HELD'
  | 'COMPLETED'
  | 'CANCELLED';

export type SessionState = CustomerSessionState;

export interface CustomerSession {
  id: string; // Unique session ID e.g. "session_1_179592..."
  customerNumber: number; // 1, 2, 3...
  customerName: string; // e.g. "Customer #1"
  state: CustomerSessionState;
  lines: ParsedLine[];
  transcriptHistory: string[]; // List of utterances processed in this customer's session
  createdAt: number;
  updatedAt: number;
}

export interface SessionMutationResult {
  session: CustomerSession;
  success: boolean;
  message?: string;
}

/**
 * Creates a fresh customer session.
 */
export function createCustomerSession(
  customerNumber: number,
  customerName?: string
): CustomerSession {
  const now = Date.now();
  return {
    id: `session_${customerNumber}_${now}_${Math.random().toString(36).substring(2, 6)}`,
    customerNumber,
    customerName: customerName || `Customer #${customerNumber}`,
    state: 'ACTIVE',
    lines: [],
    transcriptHistory: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Transitions a session to PAUSED state (stops accepting speech inputs).
 */
export function pauseSession(session: CustomerSession): CustomerSession {
  if (session.state === 'COMPLETED' || session.state === 'CANCELLED') {
    return session;
  }
  return {
    ...session,
    state: 'PAUSED',
    updatedAt: Date.now(),
  };
}

/**
 * Resumes listening on a PAUSED or HELD session.
 */
export function resumeSession(session: CustomerSession): CustomerSession {
  if (session.state === 'COMPLETED' || session.state === 'CANCELLED') {
    return session;
  }
  return {
    ...session,
    state: 'ACTIVE',
    updatedAt: Date.now(),
  };
}

/**
 * Puts a session ON HOLD (e.g. while serving another customer).
 */
export function holdSession(session: CustomerSession): CustomerSession {
  if (session.state === 'COMPLETED' || session.state === 'CANCELLED') {
    return session;
  }
  return {
    ...session,
    state: 'HELD',
    updatedAt: Date.now(),
  };
}

/**
 * Completes a customer session (marks as confirmed).
 */
export function completeSession(session: CustomerSession): CustomerSession {
  return {
    ...session,
    state: 'COMPLETED',
    updatedAt: Date.now(),
  };
}

/**
 * Cancels a customer session (discards order).
 */
export function cancelSession(session: CustomerSession): CustomerSession {
  return {
    ...session,
    state: 'CANCELLED',
    lines: [],
    updatedAt: Date.now(),
  };
}

/**
 * Applies a voice intent (ADD, REMOVE, UPDATE) to a customer session.
 *
 * Rules:
 * - When session is PAUSED or HELD: speech input is ignored and does NOT modify the bill.
 * - ADD: appends each recognized item as a separate line in the itemized bill. Does not overwrite existing items.
 * - REMOVE: finds matching product line and deletes it. If nonexistent, leaves bill untouched and returns clear message.
 * - UPDATE: updates quantity/unit on the matching product line.
 */
export function applyVoiceIntent(
  session: CustomerSession,
  intent: VoiceIntentResult,
  products: Product[]
): SessionMutationResult {
  // Guard: if session is not ACTIVE, speech cannot modify the order
  if (session.state !== 'ACTIVE') {
    return {
      session,
      success: false,
      message: `Speech ignored: session is ${session.state}`,
    };
  }

  const now = Date.now();
  const history = [...session.transcriptHistory, intent.rawText];

  // 1. ADD INTENT
  if (intent.type === 'ADD') {
    if (!intent.addItems || intent.addItems.length === 0) {
      return {
        session,
        success: false,
        message: 'Could not identify items to add',
      };
    }

    // Append new items to existing lines (never overwrite previous items!)
    const updatedLines = [...session.lines, ...intent.addItems];

    return {
      session: {
        ...session,
        lines: updatedLines,
        transcriptHistory: history,
        updatedAt: now,
      },
      success: true,
      message: `Added ${intent.addItems.length} item(s) to ${session.customerName}`,
    };
  }

  // 2. REMOVE INTENT
  if (intent.type === 'REMOVE') {
    const target = intent.removeTarget;
    if (!target) {
      return {
        session,
        success: false,
        message: 'No item specified for removal',
      };
    }

    // Find line index matching target productId or matching name
    let foundIndex = -1;
    if (target.productId) {
      foundIndex = session.lines.findIndex((l) => l.productId === target.productId);
    }
    if (foundIndex === -1 && target.productName) {
      const targetLower = target.productName.toLowerCase();
      foundIndex = session.lines.findIndex((l) => {
        const prod = products.find((p) => p.id === l.productId);
        return (
          l.rawText.toLowerCase().includes(targetLower) ||
          (prod && prod.name.toLowerCase().includes(targetLower))
        );
      });
    }

    if (foundIndex === -1) {
      return {
        session: {
          ...session,
          transcriptHistory: history,
          updatedAt: now,
        },
        success: false,
        message: `Item '${target.productName}' is not in the current bill to remove`,
      };
    }

    // Remove the item
    const updatedLines = session.lines.filter((_, idx) => idx !== foundIndex);

    return {
      session: {
        ...session,
        lines: updatedLines,
        transcriptHistory: history,
        updatedAt: now,
      },
      success: true,
      message: `Removed '${target.productName}' from bill`,
    };
  }

  // 3. UPDATE INTENT
  if (intent.type === 'UPDATE') {
    const target = intent.updateTarget;
    if (!target) {
      return {
        session,
        success: false,
        message: 'No target specified for update',
      };
    }

    // Find line index matching target
    let foundIndex = -1;
    if (target.productId) {
      foundIndex = session.lines.findIndex((l) => l.productId === target.productId);
    }
    if (foundIndex === -1 && target.productName) {
      const targetLower = target.productName.toLowerCase();
      foundIndex = session.lines.findIndex((l) => {
        const prod = products.find((p) => p.id === l.productId);
        return (
          l.rawText.toLowerCase().includes(targetLower) ||
          (prod && prod.name.toLowerCase().includes(targetLower))
        );
      });
    }

    if (foundIndex === -1) {
      return {
        session: {
          ...session,
          transcriptHistory: history,
          updatedAt: now,
        },
        success: false,
        message: `Item '${target.productName}' is not in the current bill to update`,
      };
    }

    // Update the line's quantity and unit
    const lineToUpdate = session.lines[foundIndex];
    const updatedLine: ParsedLine = {
      ...lineToUpdate,
      qtyMilli: target.newQtyMilli,
      unit: target.newUnit,
      rawText: `${target.newQtyMilli / 1000} ${target.newUnit} ${target.productName}`,
      // Recheck sanity limits on updated qty
      status:
        (target.newUnit === 'kg' || target.newUnit === 'l') && target.newQtyMilli > 25000
          ? 'needs_review'
          : lineToUpdate.status,
      reason:
        (target.newUnit === 'kg' || target.newUnit === 'l') && target.newQtyMilli > 25000
          ? 'Large quantity: > 25 kg/L requires shopkeeper verification'
          : lineToUpdate.reason,
    };

    const updatedLines = [...session.lines];
    updatedLines[foundIndex] = updatedLine;

    return {
      session: {
        ...session,
        lines: updatedLines,
        transcriptHistory: history,
        updatedAt: now,
      },
      success: true,
      message: `Updated '${target.productName}' to ${target.newQtyMilli / 1000} ${target.newUnit}`,
    };
  }

  return { session, success: false };
}
