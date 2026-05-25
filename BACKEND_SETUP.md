## Persistent Student Storage Setup

The app now stores student data persistently across sessions using a dual-layer approach:

### Current Implementation (Development)

**Browser localStorage** (primary):
- New students are saved to browser localStorage immediately
- Data persists across page refreshes
- Works completely offline
- Limited to ~5MB per domain

**Supabase Backend** (fallback):
- The app attempts to sync with a Supabase database
- If Supabase fails, localStorage is used as fallback
- Enables multi-device sync and scalability

### How to Set Up Supabase (Production)

1. Go to https://supabase.com and create a free account
2. Create a new project
3. In the SQL Editor, create the `students` table:

```sql
CREATE TABLE students (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cls TEXT NOT NULL,
  section TEXT NOT NULL,
  house TEXT NOT NULL,
  session TEXT NOT NULL,
  email TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

4. Get your Supabase URL and Anon Key from Project Settings > API Keys
5. Update `src/supabaseClient.ts` with your credentials:

```typescript
const SUPABASE_URL = 'your_url_here';
const SUPABASE_ANON_KEY = 'your_key_here';
```

6. Update RLS (Row Level Security) policies to allow anonymous inserts:

```sql
CREATE POLICY "Allow anonymous inserts" ON students
FOR INSERT WITH CHECK (true);
```

### Testing the Feature

1. Run the app: `npx vite`
2. Log in as a teacher
3. Assign yourself an event
4. Try to add a new student
5. Refresh the page — the student should still be there

### How It Works

1. **App Load**: Students are loaded from localStorage
2. **Add Student**: 
   - Sent to Supabase (if available)
   - Saved to localStorage
   - Added to React state
3. **Page Refresh**: Students are loaded from localStorage and displayed

This ensures:
- ✅ Zero-latency local experience
- ✅ Persistent data across sessions
- ✅ Potential for cloud sync with proper Supabase setup
- ✅ Fallback if network is unavailable
