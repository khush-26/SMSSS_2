/// <reference types="vite/client" />
import { io, Socket } from 'socket.io-client';
import type { MessageThread } from './types';

type MessageListener = (threads: MessageThread[]) => void;

type EmitMessageData = {
  threadId: string;
  from: 'student' | 'teacher' | 'system';
  fromId: string;
  toId: string;
  text: string;
};

class MessageService {
  private threads: MessageThread[] = [];
  private listeners: Set<MessageListener> = new Set();
  private storageKey = 'smsss_messages';
  private socket: Socket | null = null;
  private currentUserId: string | null = null;
  private currentUserRole: 'student' | 'teacher' | null = null;

  constructor() {
    this.load();
    this.initSocket();
  }

  private initSocket() {
    try {
      const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
      this.socket = io(socketUrl, {
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 10
      });

      this.socket.on('connect', () => {
        console.log('✓ Connected to messaging server');
        if (this.currentUserId) {
          this.registerUser();
          this.requestThreads(this.currentUserId);
        }
      });

      this.socket.on('disconnect', () => {
        console.log('⚠ Disconnected from messaging server');
      });

      // Receive message from other user
      this.socket.on('receive_message', (data) => {
        console.log('📨 Received message:', data);
        const { threadId, from, fromId, text, timestamp } = data;
        
        // Find or create thread
        let thread = this.threads.find((t) => t.id === threadId);
        if (thread) {
          thread.messages.push({
            from: from as 'student' | 'teacher' | 'system',
            text,
            timestamp: timestamp || new Date().toISOString()
          });
          this.save();
          this.notify();
        } else {
          console.warn(`Thread ${threadId} not found, message may not be displayed`);
        }
      });

      // Confirmation that message was sent
      this.socket.on('message_sent', (data) => {
        console.log('✓ Message confirmed sent:', data);
        const { threadId, from, text, timestamp } = data;
        const thread = this.threads.find((t) => t.id === threadId);
        if (thread) {
          // Check if message already exists (to avoid duplicates)
          const isDuplicate = thread.messages.some(
            (m) => m.text === text && Math.abs(new Date(m.timestamp).getTime() - new Date(timestamp).getTime()) < 1000
          );
          if (!isDuplicate) {
            thread.messages.push({
              from: from as 'student' | 'teacher' | 'system',
              text,
              timestamp: timestamp || new Date().toISOString()
            });
            this.save();
            this.notify();
          }
        }
      });

      this.socket.on('thread_created', (thread: MessageThread) => {
        const exists = this.threads.some((existing) => existing.id === thread.id);
        if (!exists) {
          this.threads.push(thread);
          this.save();
          this.notify();
        }
      });

      this.socket.on('user_threads', (data) => {
        const { threads } = data;
        const merged = [...this.threads];
        threads.forEach((thread: MessageThread) => {
          if (!merged.some((existing) => existing.id === thread.id)) {
            merged.push(thread);
          }
        });
        this.threads = merged;
        this.save();
        this.notify();
      });

      this.socket.on('thread_messages', (data) => {
        const { threadId, messages } = data;
        const thread = this.threads.find((t) => t.id === threadId);
        if (thread) {
          thread.messages = messages.map((m: any) => ({
            from: m.from || 'system',
            text: m.text,
            timestamp: m.timestamp || new Date().toISOString()
          }));
          this.save();
          this.notify();
        }
      });

      this.socket.on('user_typing', (data) => {
        console.log(`${data.userName} is typing...`);
      });

      this.socket.on('user_stopped_typing', (data) => {
        console.log(`${data.userId} stopped typing`);
      });
    } catch (e) {
      console.log('Socket initialization failed, continuing with local storage fallback', e);
    }
  }

  private registerUser() {
    if (this.socket && this.currentUserId) {
      this.socket.emit('register_user', this.currentUserId);
    }
  }

  private requestThreads(userId: string) {
    if (this.socket && this.socket.connected) {
      this.socket.emit('request_threads', { userId });
    }
  }

  private load() {
    const stored = localStorage.getItem(this.storageKey);
    this.threads = stored ? JSON.parse(stored) : [];
  }

  private save() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.threads));
  }

  private notify() {
    this.listeners.forEach((listener) => listener([...this.threads]));
  }

  setCurrentUser(userId: string | null, userRole?: 'student' | 'teacher') {
    this.currentUserId = userId;
    this.currentUserRole = userRole || null;
    if (this.socket && this.socket.connected && userId) {
      this.registerUser();
      this.requestThreads(userId);
    }
  }

  subscribe(listener: MessageListener): () => void {
    this.listeners.add(listener);
    listener([...this.threads]);
    return () => this.listeners.delete(listener);
  }

  createThread(studentId: string, studentName: string, studentEmail: string, teacherId: string, teacherName?: string): MessageThread {
    const thread: MessageThread = {
      id: `thread-${Date.now()}`,
      studentId,
      studentName,
      studentEmail,
      teacherId,
      teacherName: teacherName || '',
      messages: [
        {
          from: 'system',
          text: `${studentName} has been assigned to your event. You can now communicate directly.`,
          timestamp: new Date().toISOString()
        }
      ]
    };
    this.threads.push(thread);
    this.save();
    this.notify();

    if (this.socket && this.socket.connected) {
      this.socket.emit('create_thread', thread);
    }

    return thread;
  }

  addMessage(threadId: string, from: 'student' | 'teacher', text: string, fromId?: string, toId?: string) {
    const thread = this.threads.find((t) => t.id === threadId);
    if (!thread) {
      console.error(`Thread ${threadId} not found`);
      return;
    }

    const message = {
      from,
      text,
      timestamp: new Date().toISOString()
    };

    // Always add to local thread first
    thread.messages.push(message);

    if (this.socket && this.socket.connected && fromId && toId) {
      const payload: EmitMessageData = {
        threadId,
        from,
        fromId,
        toId,
        text
      };
      console.log('📤 Sending message via socket:', payload);
      this.socket.emit('send_message', payload);
    } else {
      console.log('⚠️ Socket not available, message saved locally');
    }
    
    this.save();
    this.notify();
  }

  getThreads(userId: string, userRole: 'student' | 'teacher'): MessageThread[] {
    return userRole === 'teacher'
      ? this.threads.filter((t) => t.teacherId === userId)
      : this.threads.filter((t) => t.studentId === userId);
  }

  getThread(threadId: string): MessageThread | undefined {
    return this.threads.find((t) => t.id === threadId);
  }

  getAllThreads(): MessageThread[] {
    return [...this.threads];
  }
}

export const messageService = new MessageService();
