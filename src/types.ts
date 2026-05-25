export type UserRole = 'coordinator' | 'teacher' | 'student' | 'management';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  subject?: string;
  email: string;
  password: string;
}

export interface StudentRecord {
  id: string;
  name: string;
  cls: string;
  section: string;
  house: string;
  session: string;
  email?: string;
}

export interface CompetitionEvent {
  id: string;
  date: string;
  name: string;
  category: string;
  hostSchool: string;
  studentCount: number;
  studentNames: string;
  submissionDate: string;
  assignedTeacher?: string;
  studentIds?: string[];
  status: 'pending' | 'submitted' | 'reviewed' | 'completed';
}

export interface Competition {
  id: string;
  name: string;
  hostSchool: string;
  date: string;
  venue: string;
  lastDate: string;
  events: CompetitionEvent[];
  status: 'open' | 'review' | 'closed' | 'draft' | 'published';
  eventNumber?: string;
  concept?: string;
  eligibleClasses?: string[];
  participantCount?: string;
  participantCountMax?: number;
  duration?: string;
  mode?: string;
  language?: string;
  rules?: string[];
  judgementCriteria?: string[];
  contactName?: string;
  contactPhone?: string;
  sourceFile?: string;
  createdAt?: string;
}

export interface Assignment {
  id: string;
  competitionId: string;
  studentId: string;
  teacherId: string;
  assignedAt: string;
  status: 'assigned';
}

export interface MessageThread {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  teacherId: string;
  teacherName?: string;
  messages: Array<{ from: 'student' | 'teacher' | 'system'; text: string; timestamp: string }>;
}
