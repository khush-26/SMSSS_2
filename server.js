import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import multer from 'multer';
import pdfParse from 'pdf-parse';

const upload = multer();
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:3000'],
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

const competitions = [];
const assignments = [];

function parseCompetitionBlocks(text, sourceFile) {
  const splitBlocks = text
    .split(/(?=(?:EVENT|Event)\s+\d+:)/i)
    .map((block) => block.trim())
    .filter(Boolean);

  return splitBlocks.map((block) => {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const heading = lines[0] || '';
    const headingMatch = heading.match(/(?:EVENT|Event)\s+(\d+)\s*:\s*(.*)/i);
    const eventNumber = headingMatch ? headingMatch[1] : '';
    const name = headingMatch ? headingMatch[2].trim() : heading.replace(/(?:EVENT|Event)\s+\d+:?/i, '').trim();

    const getLine = (pattern) => {
      const found = lines.find((line) => pattern.test(line));
      if (!found) return '';
      const parts = found.split(/\s*:\s*/);
      return parts.slice(1).join(':').trim();
    };

    const parseList = (startPattern) => {
      const startIndex = lines.findIndex((line) => startPattern.test(line));
      if (startIndex === -1) return [];
      const items = [];
      for (let i = startIndex + 1; i < lines.length; i += 1) {
        const nextLine = lines[i];
        if (/^[A-Za-z ]+:/.test(nextLine) && !/^[-•\*]/.test(nextLine)) break;
        const match = nextLine.match(/^[-•\*]\s*(.*)$/);
        if (match) {
          items.push(match[1].trim());
        } else if (nextLine && !/^[A-Za-z ]+:/.test(nextLine)) {
          items.push(nextLine.trim());
        } else {
          break;
        }
      }
      return items;
    };

    const contactLine = lines.find((line) => /for further queries contact|contact person|contact\s*:/i.test(line));
    let contactName = '';
    let contactPhone = '';
    if (contactLine) {
      const parts = contactLine.split(/[:]\s*/).slice(1).join(':').trim();
      const phoneMatch = parts.match(/(\+?\d[\d \-]{5,}\d)/);
      if (phoneMatch) {
        contactPhone = phoneMatch[1].trim();
        contactName = parts.replace(phoneMatch[0], '').replace(/[:\-]/g, '').trim();
      } else {
        contactName = parts;
      }
    }

    const rawParticipant = getLine(/^(No\.? of Participants|Number of Participants|Participants)\s*:/i) || getLine(/^Participants?\s*:/i);
    const participantCount = rawParticipant || 'TBD';
    const parsedMax = (() => {
      const match = participantCount.match(/(\d+)(?:\s*\+\s*(\d+))?/);
      if (!match) return undefined;
      return Number(match[1]);
    })();

    const eligibleClassesRaw = getLine(/^(Class|Classes|Class\/Classes)\s*:/i) || getLine(/^Eligible Classes?\s*:/i);
    const eligibleClasses = eligibleClassesRaw
      ? eligibleClassesRaw
          .split(/[,;&]|\band\b|\bto\b/i)
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

    return {
      id: `c-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      eventNumber,
      name: name || 'Unnamed Event',
      concept: getLine(/^Concept\s*:/i),
      eligibleClasses,
      participantCount,
      participantCountMax: parsedMax,
      duration: getLine(/^Time Duration\s*:/i),
      mode: getLine(/^Mode\s*:/i),
      language: getLine(/^Language\s*:/i),
      venue: getLine(/^Venue\s*:/i),
      rules: parseList(/^Rules\s*:/i),
      judgementCriteria: parseList(/^Judgement Criteria\s*:/i),
      contactName: contactName || getLine(/^Contact Person\s*:/i) || getLine(/^Contact\s*:/i),
      contactPhone: contactPhone || getLine(/Phone|Contact Number|Mobile/i),
      status: 'draft',
      sourceFile,
      createdAt: new Date().toISOString(),
      events: [],
    };
  });
}

// Store active connections: userId -> socket.id
const userConnections = new Map();

// Store messages and threads in memory (in production, use a real database)
const messageStore = new Map();
const threadStore = new Map();

// Store registered users and credentials
const registeredUsers = new Map();
const loginCredentials = [];
// Seed demo accounts so backend login and registration tracking work for existing test users
const demoUsers = [
  { id: 'u1', name: 'Aisha Verma', role: 'coordinator', email: 'aisha@stmargaret.edu', password: 'Coordinator@2025' },
  { id: 'u2', name: 'Neha Sharma', role: 'teacher', email: 'neha@stmargaret.edu', password: 'Teacher@123' },
  { id: 'u3', name: 'Rahul Mehta', role: 'teacher', email: 'rahul@stmargaret.edu', password: 'Teacher@123' },
  { id: 'u4', name: 'Vikram Singh', role: 'management', email: 'vikram@stmargaret.edu', password: 'Manager@123' },
  { id: 'u5', name: 'Riya Sharma', role: 'student', email: 'riya@stmargaret.edu', password: 'Student@123' }
];

demoUsers.forEach((user) => {
  registeredUsers.set(user.email, user);
});
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Register user
  socket.on('register_user', (userId) => {
    userConnections.set(userId, socket.id);
    console.log(`Registered user ${userId} with socket ${socket.id}`);
    socket.emit('registration_success', { userId, socketId: socket.id });
  });

  // Create or synchronize a new thread with the server
  socket.on('create_thread', (thread) => {
    if (!threadStore.has(thread.id)) {
      threadStore.set(thread.id, thread);
      messageStore.set(thread.id, thread.messages || []);
    }

    const recipientSocketId = userConnections.get(thread.studentId);
    if (recipientSocketId) {
      io.to(recipientSocketId).emit('thread_created', thread);
    }

    const teacherSocketId = userConnections.get(thread.teacherId);
    if (teacherSocketId && teacherSocketId !== socket.id) {
      io.to(teacherSocketId).emit('thread_created', thread);
    }
  });

  // Send message
  socket.on('send_message', (data) => {
    const { threadId, from, fromId, toId, text } = data;
    const timestamp = new Date().toISOString();

    if (!messageStore.has(threadId)) {
      messageStore.set(threadId, []);
    }
    messageStore.get(threadId).push({
      from,
      fromId,
      text,
      timestamp
    });

    const recipientSocketId = userConnections.get(toId);
    if (recipientSocketId) {
      io.to(recipientSocketId).emit('receive_message', {
        threadId,
        from,
        fromId,
        text,
        timestamp
      });
    }

    socket.emit('message_sent', {
      threadId,
      from,
      text,
      timestamp
    });
  });

  // Get message history for a thread
  socket.on('get_thread_messages', (threadId) => {
    const messages = messageStore.get(threadId) || [];
    socket.emit('thread_messages', {
      threadId,
      messages
    });
  });

  socket.on('request_threads', (data) => {
    const { userId } = data;
    const threads = Array.from(threadStore.values()).filter(
      (thread) => thread.teacherId === userId || thread.studentId === userId
    );
    socket.emit('user_threads', { userId, threads });
  });

  // Disconnect
  socket.on('disconnect', () => {
    for (const [userId, socketId] of userConnections) {
      if (socketId === socket.id) {
        userConnections.delete(userId);
        console.log(`User ${userId} disconnected`);
        break;
      }
    }
  });

  // Typing indicator
  socket.on('typing', (data) => {
    const { threadId, userId, userName } = data;
    const recipientSocketId = userConnections.get(data.recipientId);
    if (recipientSocketId) {
      io.to(recipientSocketId).emit('user_typing', {
        threadId,
        userId,
        userName
      });
    }
  });

  socket.on('stop_typing', (data) => {
    const { threadId, userId } = data;
    const recipientSocketId = userConnections.get(data.recipientId);
    if (recipientSocketId) {
      io.to(recipientSocketId).emit('user_stopped_typing', {
        threadId,
        userId
      });
    }
  });
});

app.get('/', (req, res) => {
  res.send('SMSSS Messaging Server is running');
});

// ============ REGISTRATION ENDPOINTS ============

// Register new user
app.post('/api/register', (req, res) => {
  try {
    const { id, name, email, password, role } = req.body;
    
    if (!id || !name || !email || !password || !role) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if user already exists
    if (registeredUsers.has(email)) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Store user
    const userData = { id, name, email, password, role };
    registeredUsers.set(email, userData);
    
    // Log credential for developer access
    loginCredentials.push({
      timestamp: new Date().toISOString(),
      email,
      password,
      name,
      role
    });

    res.status(201).json({ 
      message: 'User registered successfully',
      user: { id, name, email, role }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login endpoint to save login attempts
app.post('/api/login', (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = registeredUsers.get(email);
    if (user && user.password === password) {
      // Log successful login
      loginCredentials.push({
        timestamp: new Date().toISOString(),
        email,
        password,
        name: user.name,
        role: user.role,
        action: 'login_success'
      });
      
      res.json({ 
        success: true,
        user: { id: user.id, name: user.name, email: user.email, role: user.role }
      });
    } else {
      // Log failed login
      loginCredentials.push({
        timestamp: new Date().toISOString(),
        email,
        password,
        action: 'login_failed'
      });
      
      res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Developer endpoint: View all login credentials (with simple auth)
app.get('/api/developer/credentials', (req, res) => {
  try {
    const devKey = req.query.devKey || req.headers['x-dev-key'];
    
    // Simple developer key for access (change in production!)
    if (devKey !== 'dev_smsss_2025') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    res.json({
      registeredUsers: Array.from(registeredUsers.values()),
      loginAttempts: loginCredentials
    });
  } catch (error) {
    console.error('Credentials fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch credentials' });
  }
});

// Get all users
app.get('/api/users', (req, res) => {
  try {
    const users = Array.from(registeredUsers.values());
    res.json(users);
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/competitions/parse-pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'PDF file is required' });
    }
    const pdfData = await pdfParse(req.file.buffer);
    const parsedCompetitions = parseCompetitionBlocks(pdfData.text, req.file.originalname);
    parsedCompetitions.forEach((item) => competitions.unshift(item));
    res.json({ competitions: parsedCompetitions });
  } catch (error) {
    console.error('PDF parse error:', error);
    res.status(500).json({ error: 'Failed to parse PDF' });
  }
});

app.get('/api/competitions', (req, res) => {
  try {
    const { status } = req.query;
    let result = competitions;
    if (status) {
      result = competitions.filter((item) => item.status === status);
    }
    res.json(result);
  } catch (error) {
    console.error('Fetch competitions error:', error);
    res.status(500).json({ error: 'Failed to fetch competitions' });
  }
});

app.post('/api/competitions', (req, res) => {
  try {
    const competition = { ...req.body, id: `c-${Date.now()}` };
    competitions.unshift(competition);
    res.status(201).json(competition);
  } catch (error) {
    console.error('Create competition error:', error);
    res.status(500).json({ error: 'Failed to create competition' });
  }
});

app.put('/api/competitions/:id', (req, res) => {
  try {
    const { id } = req.params;
    const index = competitions.findIndex((item) => item.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Competition not found' });
    }
    competitions[index] = { ...competitions[index], ...req.body };
    res.json(competitions[index]);
  } catch (error) {
    console.error('Update competition error:', error);
    res.status(500).json({ error: 'Failed to update competition' });
  }
});

app.post('/api/competitions/:id/publish', (req, res) => {
  try {
    const { id } = req.params;
    const index = competitions.findIndex((item) => item.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Competition not found' });
    }
    competitions[index] = { ...competitions[index], status: 'published' };
    res.json(competitions[index]);
  } catch (error) {
    console.error('Publish competition error:', error);
    res.status(500).json({ error: 'Failed to publish competition' });
  }
});

app.get('/api/assignments', (req, res) => {
  try {
    const { teacherId, studentId, competitionId } = req.query;
    let result = assignments;
    if (teacherId) result = result.filter((item) => item.teacherId === teacherId);
    if (studentId) result = result.filter((item) => item.studentId === studentId);
    if (competitionId) result = result.filter((item) => item.competitionId === competitionId);
    res.json(result);
  } catch (error) {
    console.error('Fetch assignments error:', error);
    res.status(500).json({ error: 'Failed to fetch assignments' });
  }
});

app.post('/api/assignments', (req, res) => {
  try {
    const { competitionId, teacherId, studentIds } = req.body;
    if (!competitionId || !teacherId || !Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({ error: 'competitionId, teacherId and studentIds are required' });
    }
    const created = studentIds.map((studentId) => {
      const item = {
        id: `a-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        competitionId,
        teacherId,
        studentId,
        assignedAt: new Date().toISOString(),
        status: 'assigned',
      };
      assignments.unshift(item);
      return item;
    });
    res.status(201).json({ assignments: created });
  } catch (error) {
    console.error('Create assignment error:', error);
    res.status(500).json({ error: 'Failed to create assignments' });
  }
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
