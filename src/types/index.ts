import type { Timestamp } from 'firebase/firestore';

export interface ShoppingList {
  id: string;
  name: string;
  ownerId: string;
  collaborators: string[];
  createdAt: Timestamp;
  archived?: boolean;
}

export interface Item {
  id: string;
  name: string;
  purchased: boolean;
  createdAt: Timestamp;
  listId: string;
  addedBy: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  theme?: 'light' | 'dark' | 'system';
}
