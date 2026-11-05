// Shared delivery choice for local alert setup, separate from a saved backend alarm.
export type AlertDeliveryKind = "email" | "custom";

export interface AlertRowDraft {
  id: string;
  date: string;
  time: string;
  message: string;
}
export interface CustomAlertDraft {
  cardLastDigits: string;
  call: boolean;
  sms: boolean;
  rows: AlertRowDraft[];
}
export interface AlertRowErrors {
  date?: string;
  time?: string;
  message?: string;
}
export interface CustomAlertErrors {
  cardLastDigits?: string;
  channels?: string;
  rows?: string;
  byId: Record<string, AlertRowErrors>;
}
