// Local reminder contracts; backend scheduling is not implemented.
export type AlertDeliveryKind = "email" | "custom";

export interface AlertRowDraft {
  id: string;
  date: string;
  time: string;
  message: string;
  call: boolean;
  sms: boolean;
  // Managed rows can use Email OR Call/SMS. Optional for existing Add drafts.
  email?: boolean;
}

export interface CustomAlertDraft {
  // One card reference shared by this purchase's reminders.
  cardLastDigits: string;
  rows: AlertRowDraft[];
}

export interface AlertRowErrors {
  date?: string;
  time?: string;
  message?: string;
  channels?: string;
}

export interface CustomAlertErrors {
  cardLastDigits?: string;
  rows?: string;
  byId: Record<string, AlertRowErrors>;
}
