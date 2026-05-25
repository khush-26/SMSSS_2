import type { StudentRecord } from './types';
import { supabase } from './supabaseClient';

// Local fallback storage for demo purposes
const LOCAL_STORAGE_KEY = 'smsss_students';

// Try to fetch from Supabase, fall back to local storage
export async function getStudents(): Promise<StudentRecord[]> {
  try {
    const { data, error } = await supabase
      .from('students')
      .select('*');
    
    if (error) throw error;
    if (data) return data;
  } catch (error) {
    console.log('Supabase fetch failed, using local storage:', error);
  }
  
  // Fallback to local storage
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  return stored ? JSON.parse(stored) : [];
}

// Add student to Supabase and local storage
export async function addStudent(student: StudentRecord): Promise<StudentRecord> {
  try {
    const { data, error } = await supabase
      .from('students')
      .insert([student])
      .select();
    
    if (error) throw error;
    if (data && data[0]) {
      // Also update local storage
      const existing = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '[]');
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify([...existing, student]));
      return data[0];
    }
  } catch (error) {
    console.log('Supabase insert failed, using local storage:', error);
  }
  
  // Fallback to local storage only
  const existing = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '[]');
  const updated = [...existing, student];
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  
  return student;
}

// Initialize local storage with default students
export function initializeStudents(defaultStudents: StudentRecord[]): void {
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(defaultStudents));
  }
}
