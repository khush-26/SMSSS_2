# SMSSS Inter-School Portal Prototype

## Features
- ✅ Secure login with password validation
- ✅ Competition creation with brochure parsing
- ✅ Teacher assignment and event roster export
- ✅ Persistent student database (survives page refresh)
- ✅ Real-time messaging between students and teachers
- ✅ Event submissions and team management
- ✅ Calm SaaS UI design

## How to run
1. Open the project folder in VS Code.
2. Install dependencies:
   ```bash
   npm install --ignore-scripts
   ```
3. Start development server:
   ```bash
   npm run dev
   ```
   Or if `npm run dev` fails:
   ```bash
   npx vite
   ```

## Key Information
- **Student data is now persistent**: When you add a new student ID while assigning a team, it's stored in the browser's localStorage and persists even after page refresh.
- **Backend ready**: The app is configured to sync with Supabase for cloud storage. See [BACKEND_SETUP.md](BACKEND_SETUP.md) to set up a production database.
- **Sample credentials provided**: See below for test accounts.

## Test Credentials
- **Coordinator**: `aisha@stmargaret.edu` / `Coordinator@2025`
- **Teacher (English)**: `neha@stmargaret.edu` / `Teacher@123`
- **Teacher (Science)**: `rahul@stmargaret.edu` / `Teacher@123`
- **Student**: `riya@stmargaret.edu` / `Student@123`
- **Management**: `vikram@stmargaret.edu` / `Manager@123`

## Files created
- `package.json`
- `tsconfig.json`
- `vite.config.ts`
- `index.html`
- `src/App.tsx`
- `src/main.tsx`
- `src/styles.css`
- `src/types.ts`
- `src/data.ts`
- `src/supabaseClient.ts` (backend connection)
- `src/studentService.ts` (persistent student storage)
- `BACKEND_SETUP.md` (Supabase setup guide)
