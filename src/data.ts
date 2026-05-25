import type { Competition, MessageThread, StudentRecord, UserProfile } from './types';

export const users: UserProfile[] = [
  { id: 'u1', name: 'Aisha Verma', role: 'coordinator', email: 'aisha@stmargaret.edu', password: 'Coordinator@2025' },
  { id: 'u2', name: 'Neha Sharma', role: 'teacher', subject: 'English', email: 'neha@stmargaret.edu', password: 'Teacher@123' },
  { id: 'u3', name: 'Rahul Mehta', role: 'teacher', subject: 'Science', email: 'rahul@stmargaret.edu', password: 'Teacher@123' },
  { id: 'u4', name: 'Vikram Singh', role: 'management', email: 'vikram@stmargaret.edu', password: 'Manager@123' },
  { id: 'u5', name: 'Riya Sharma', role: 'student', email: 'riya@stmargaret.edu', password: 'Student@123' }
];

export const students: StudentRecord[] = [
  { id: 'S-101', name: 'Riya Sharma', cls: 'XI', section: 'A', house: 'St. Agnes', session: '2025-26', email: 'riya@stmargaret.edu' },
  { id: 'S-102', name: 'Karan Gupta', cls: 'XI', section: 'A', house: 'St. Francis', session: '2025-26', email: 'karan@stmargaret.edu' },
  { id: 'S-103', name: 'Neha Patel', cls: 'XII', section: 'B', house: 'St. Teresa', session: '2025-26', email: 'neha.patel@stmargaret.edu' }
];

export const competitions: Competition[] = [
  {
    id: 'c1',
    name: 'St. Margaret Annual Fest',
    hostSchool: 'ABC Public School',
    date: '2025-09-18',
    venue: 'ABC Public School Grounds',
    lastDate: '2025-08-30',
    status: 'open',
    events: [
      {
        id: 'e1',
        date: '2025-09-18',
        name: 'Debate',
        category: 'English',
        hostSchool: 'ABC Public School',
        studentCount: 2,
        studentNames: 'Riya Sharma, Karan Gupta',
        submissionDate: '2025-08-25',
        assignedTeacher: 'u2',
        status: 'pending'
      },
      {
        id: 'e2',
        date: '2025-09-18',
        name: 'Science Quiz',
        category: 'Science',
        hostSchool: 'ABC Public School',
        studentCount: 4,
        studentNames: 'Riya Sharma, Neha Patel',
        submissionDate: '2025-08-25',
        assignedTeacher: 'u3',
        status: 'submitted'
      }
    ]
  }
];

export const messages: MessageThread[] = [
  {
    id: 'm1',
    studentId: 'S-101',
    studentName: 'Riya Sharma',
    studentEmail: 'riya@stmargaret.edu',
    teacherId: 'u2',
    teacherName: 'Neha Sharma',
    messages: [
      { from: 'system', text: 'Riya Sharma has been assigned to your event. You can now communicate directly.', timestamp: '2025-08-14 09:00' },
      { from: 'student', text: 'Can you confirm our debate partner?', timestamp: '2025-08-14 09:30' },
      { from: 'teacher', text: 'Yes, Karan Gupta is confirmed. Please be ready by 9 AM.', timestamp: '2025-08-14 09:45' }
    ]
  }
];
