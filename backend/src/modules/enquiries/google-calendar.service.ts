import { google, calendar_v3 } from 'googleapis';
import { env } from '../../config/env';

export interface EnquiryCalendarSyncInput {
  uuid: string;
  customerName: string;
  phone: string;
  email?: string | null;
  interestedUnit?: string | null;
  status: string;
  nextFollowUpAt?: Date | string | null;
  notes?: string | null;
  latestActionType?: string | null;
  assignedToName?: string | null;
  googleCalendarEventId?: string | null;
}

export interface CalendarSyncResult {
  eventId: string;
  eventLink: string | null;
}

const TIME_ZONE = 'Asia/Kolkata';
const DEFAULT_DURATION_MINUTES = 45;
const TERMINAL_STATUSES = new Set(['CLOSED', 'LOST', 'CANCELLED', 'CONVERTED', 'BOOKED']);

export class GoogleCalendarService {
  private static client: calendar_v3.Calendar | null = null;

  private static getClient(): calendar_v3.Calendar | null {
    if (!env.GOOGLE_CALENDAR_ID || !env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !env.GOOGLE_PRIVATE_KEY) {
      return null;
    }

    if (!this.client) {
      const privateKey = env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n');
      const auth = new google.auth.JWT({
        email: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        key: privateKey,
        scopes: ['https://www.googleapis.com/auth/calendar.events']
      });
      this.client = google.calendar({ version: 'v3', auth });
    }

    return this.client;
  }

  static isConfigured(): boolean {
    return Boolean(env.GOOGLE_CALENDAR_ID && env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_PRIVATE_KEY);
  }

  static async syncEnquiryEvent(input: EnquiryCalendarSyncInput): Promise<CalendarSyncResult | null> {
    const calendar = this.getClient();
    if (!calendar || !env.GOOGLE_CALENDAR_ID) {
      return null;
    }

    const statusUpper = input.status.toUpperCase();
    if (!input.nextFollowUpAt || TERMINAL_STATUSES.has(statusUpper)) {
      if (input.googleCalendarEventId) {
        await this.deleteEnquiryEvent(input.googleCalendarEventId);
      }
      return null;
    }

    const startDate = new Date(input.nextFollowUpAt);
    if (Number.isNaN(startDate.getTime())) {
      return null;
    }
    const endDate = new Date(startDate.getTime() + DEFAULT_DURATION_MINUTES * 60 * 1000);

    const actionLabel = input.latestActionType ? `[${input.latestActionType}] ` : '';
    const unitLabel = input.interestedUnit ? ` — ${input.interestedUnit}` : '';
    const summary = `${actionLabel}Enquiry Follow-up: ${input.customerName}${unitLabel}`;

    const descriptionLines = [
      `Customer: ${input.customerName}`,
      `Phone: ${input.phone}`,
      input.email ? `Email: ${input.email}` : null,
      input.interestedUnit ? `Interested Unit: ${input.interestedUnit}` : null,
      `Status: ${input.status}`,
      input.latestActionType ? `Scheduled Action: ${input.latestActionType}` : null,
      input.assignedToName ? `Assigned To: ${input.assignedToName}` : null,
      input.notes ? `\nNotes:\n${input.notes}` : null,
      `\nEnquiry Ref: ${input.uuid}`
    ].filter(Boolean);

    const requestBody: calendar_v3.Schema$Event = {
      summary,
      description: descriptionLines.join('\n'),
      start: {
        dateTime: startDate.toISOString(),
        timeZone: TIME_ZONE
      },
      end: {
        dateTime: endDate.toISOString(),
        timeZone: TIME_ZONE
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 60 },
          { method: 'popup', minutes: 15 }
        ]
      }
    };

    try {
      if (input.googleCalendarEventId) {
        const updated = await calendar.events.patch({
          calendarId: env.GOOGLE_CALENDAR_ID,
          eventId: input.googleCalendarEventId,
          requestBody
        });
        return {
          eventId: updated.data.id ?? input.googleCalendarEventId,
          eventLink: updated.data.htmlLink ?? null
        };
      }

      const created = await calendar.events.insert({
        calendarId: env.GOOGLE_CALENDAR_ID,
        requestBody
      });

      if (!created.data.id) return null;

      return {
        eventId: created.data.id,
        eventLink: created.data.htmlLink ?? null
      };
    } catch (err: unknown) {
      const status = (err as { code?: number })?.code;
      if ((status === 404 || status === 410) && input.googleCalendarEventId) {
        return this.syncEnquiryEvent({ ...input, googleCalendarEventId: null });
      }
      console.error('[GoogleCalendarService] Sync failed for enquiry:', input.uuid, err);
      return null;
    }
  }

  static async deleteEnquiryEvent(eventId: string | null | undefined): Promise<void> {
    const calendar = this.getClient();
    if (!calendar || !env.GOOGLE_CALENDAR_ID || !eventId) return;

    try {
      await calendar.events.delete({
        calendarId: env.GOOGLE_CALENDAR_ID,
        eventId
      });
    } catch (err: unknown) {
      const status = (err as { code?: number })?.code;
      if (status !== 404 && status !== 410) {
        console.error('[GoogleCalendarService] Delete failed for event:', eventId, err);
      }
    }
  }
}