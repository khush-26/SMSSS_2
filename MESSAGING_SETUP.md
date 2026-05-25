# Messaging System & Registration Setup Guide

## ✅ Updates Completed

### 1. **Fixed Messaging System**
- **Bidirectional Communication**: Teachers can now message students, and students can receive and reply back in real-time
- **Socket.IO Integration**: Real-time message delivery using WebSocket connections
- **Message Persistence**: All messages are saved to localStorage and synced across all users
- **Fallback Support**: If Socket.IO server is down, messages are stored locally

### 2. **User Registration System**
- **Register New Users**: Click "📝 Register here" on the login screen
- **Role Selection**: Can register as either Teacher or Student
- **Account Creation**: New accounts are immediately usable

### 3. **Backend Credential Storage**
- **Login Tracking**: All login attempts (successful and failed) are logged to the backend
- **Developer Access**: View all registered users and login attempts via developer endpoint
- **Secure Access**: Protected with developer key

### 4. **Fixed Student Message View**
- **Teacher Display**: Students now see their assigned teacher's name in the Student Profile
- **Message Count**: Teachers & Messages section shows total message count
- **Direct Messaging**: Students can click Messages nav to see full conversation with teachers

---

## 🚀 How to Use

### Starting the Servers

**Terminal 1 - Backend Server (Port 3001)**
```bash
npm run dev:server
```

**Terminal 2 - Frontend + Dev Server (Port 5173)**
```bash
npm run dev:full


```

Or separately:
```bash
npm run dev
```

### Login / Registration

1. **Login Screen** appears at `http://localhost:5173`
2. **Options**:
   - **Login**: Use existing demo account
     - Email: `aisha@stmargaret.edu`
     - Password: `Coordinator@2025`
   
   - **Register**: Click "📝 Register here"
     - Fill in Name, Email, Password, Role
     - Password minimum: 6 characters
     - Click "Create Account"

### Sending Messages

#### As a Teacher:
1. Login with teacher account (e.g., `neha@stmargaret.edu` / `Teacher@123`)
2. Go to Dashboard → Create Competition (if needed)
3. Select event and add students
4. Click "Submit Team" to create messaging threads
5. Go to **Messages** tab
6. Select a student conversation
7. Type message and press Enter or click Send
8. Student receives message in real-time ✓

#### As a Student:
1. Login with student account (e.g., `riya@stmargaret.edu` / `Student@123`)
2. Go to **Messages** tab
3. View assigned teachers in the list
4. Select teacher thread to see conversation
5. Type reply message
6. Press Enter or click Send
7. Teacher receives reply in real-time ✓

---

## 🔧 Developer Access

### Viewing All Login Credentials

Access the developer endpoint to see all registered users and login attempts:

**URL**:
```
http://localhost:3001/api/developer/credentials?devKey=dev_smsss_2025
```

Or with header:
```
GET /api/developer/credentials
Header: x-dev-key: dev_smsss_2025
```

**Response Example**:
```json
{
  "registeredUsers": [
    {
      "id": "user-1728501234567",
      "name": "John Teacher",
      "email": "john@school.edu",
      "password": "TeachPass123",
      "role": "teacher"
    }
  ],
  "loginAttempts": [
    {
      "timestamp": "2025-05-16T10:30:45.123Z",
      "email": "aisha@stmargaret.edu",
      "password": "Coordinator@2025",
      "action": "login_success"
    }
  ]
}
```

### API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/register` | POST | Register new user |
| `/api/login` | POST | Log login attempt |
| `/api/developer/credentials` | GET | View all credentials (dev key required) |
| `/api/users` | GET | Get list of registered users |

---

## 📝 Test Accounts

### Pre-configured Demo Accounts:

| Email | Password | Role | Can Message |
|-------|----------|------|-------------|
| `aisha@stmargaret.edu` | `Coordinator@2025` | Coordinator | ❌ No |
| `neha@stmargaret.edu` | `Teacher@123` | Teacher | ✅ Yes (send) |
| `rahul@stmargaret.edu` | `Teacher@123` | Teacher | ✅ Yes (send) |
| `vikram@stmargaret.edu` | `Manager@123` | Management | ❌ No |
| `riya@stmargaret.edu` | `Student@123` | Student | ✅ Yes (receive/reply) |

---

## 🎯 Test Messaging Flow

1. **Create thread** (Teacher):
   - Login as Neha (Teacher)
   - Dashboard → Create Competition → Submit Team with students
   - This creates messaging thread

2. **Send message** (Teacher):
   - Go to Messages tab
   - Select student
   - Type: "Hello! Are you ready for the debate competition?"
   - Press Enter

3. **Receive message** (Student):
   - Login as Riya (Student)
   - Go to Messages tab
   - See Neha's message instantly
   - Type reply: "Yes, I'm ready!"
   - Send

4. **See reply** (Teacher):
   - Messages update in real-time
   - See student's reply instantly

---

## 🔒 Security Notes

- **Developer Key**: `dev_smsss_2025` (Change in production!)
- **Password Storage**: Currently stored in-memory (use hashing in production)
- **Socket.IO**: Uses local memory store (use Redis in production)
- **Registration**: No email verification (add in production)

---

## 📦 Technology Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Backend**: Express + Socket.IO + Node.js
- **Storage**: LocalStorage (frontend) + In-Memory (backend)
- **Real-time**: WebSocket via Socket.IO

---

## ✨ Key Features

✅ Real-time bidirectional messaging  
✅ User registration and authentication  
✅ Login credential tracking  
✅ Developer access to credentials  
✅ Message persistence  
✅ Fallback to local storage  
✅ Teacher & student message filtering  
✅ Beautiful responsive UI  

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Messages not sending | Make sure backend server is running on port 3001 |
| Server won't start | Check if port 3001 is already in use |
| Registration fails | Ensure backend server is running |
| Messages appear only locally | Check Socket.IO connection in browser DevTools |
| Developer endpoint 404 | Check if `/api/developer/credentials` is accessible |

---

## 📞 Support

For issues:
1. Check browser console (F12) for errors
2. Check backend terminal output
3. Verify both servers are running
4. Make sure ports 3001 and 5173 are free

Enjoy the enhanced messaging system! 🎉
