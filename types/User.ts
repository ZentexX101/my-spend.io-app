export interface AdditionalInformation {
  mainGoal: string[];
  interestedFeature: string[];
  haveLoanDebt: boolean;
  haveActiveSubscription: boolean;
}

export interface CurrentSubscriptionStates {
  callAlert: number;
  messageAlert: number;
  startDate: string | null; // ISO 8601 or null
  expiryDate: string | null; // ISO 8601 or null
  _id: string;
}

export interface User {
  additionalInformation: AdditionalInformation;
  _id: string;
  userId: string;
  subscriptionId: string | null;
  firstName?: string;
  lastName?: string;
  email: string;
  role: "user" | "admin" | string;
  country: string;
  phone: string | null;
  occupation: string | null;
  userTimeZone: string; // e.g. "Asia/Dhaka"
  currency: string; // e.g. "BDT"
  subscriptionType: string; // e.g. "readOnly"
  currentSubscriptionStates: CurrentSubscriptionStates;
  picture: string | null; // URL or null
  lastNinePMEmailSent: string | null; // ISO 8601 or null
  receivedFreeTrial: boolean;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  isVerified?: boolean;
}
