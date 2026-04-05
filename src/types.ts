import { Timestamp } from 'firebase/firestore';

export type UserRole = 'advertiser' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  createdAt: Timestamp;
}

export interface EventAd {
  id: string;
  title: string;
  description?: string;
  price: string;
  location: string;
  contact: string;
  media?: string[];
  advertiserId: string;
  advertiserName?: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
  status: 'active' | 'inactive';
}

export interface JobVacancy {
  id: string;
  title: string;
  company: string;
  description: string;
  salary?: string;
  location: string;
  category: string;
  type: 'full-time' | 'part-time' | 'contract' | 'internship';
  contact: string;
  media?: string[];
  advertiserId: string;
  advertiserName?: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
  status: 'active' | 'inactive';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}
