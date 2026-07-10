export type UserRole = 'Admin' | 'Writer' | 'Editor';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
  profilePhoto?: string;
  createdAt?: string;
}

export type StoryStatus = 'Draft' | 'Published' | 'Archived';

export interface Story {
  id: string;
  title: string;
  theme: string;
  category: string;
  centerName?: string; // Selected Publication/Center Name
  keywords: string[];
  description: string;
  content: string;
  authorId: string;
  authorName: string;
  department: string;
  uploadDate: string; // ISO string
  publicationDate: string; // YYYY-MM-DD
  status: StoryStatus;
  wordFileUrl?: string;
  wordFileName?: string;
  pdfUrl?: string;
  pdfFileName?: string;
  images?: string[]; // Array of base64 data URLs or placeholders
  lastModified: string; // ISO string
  editedBy?: string; // Name of the editor who last edited the story
  editedOn?: string; // ISO string of when it was edited
  intro?: string;
  blurb?: string;
}

export interface Category {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface Center {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface AppNotification {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  timestamp: number;
}

export const DEFAULT_CENTERS: string[] = [
  'Hyderabad',
  'Cochin'
];

export const DEFAULT_CATEGORIES: string[] = [
  'Health',
  'Education',
  'Business',
  'Technology',
  'Agriculture',
  'Environment',
  'Lifestyle',
  'Fashion',
  'Home Decor',
  'Tourism',
  'Government Schemes',
  'Finance',
  'Sports',
  'Entertainment',
  'Food',
  'Career',
  'Women',
  'Children',
  'Senior Citizens',
  'Others'
];
