const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const winston = require('winston');
const WhatsAppManager = require('./whatsapp-manager');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Route untuk favicon agar tidak menghasilkan error 404
app.get('/favicon.ico', (req, res) => {
  res.status(204).send(); // No Content
});

// Setup Winston Logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: 'dashboard-app' },
  transports: [
    new winston.transports.File({ filename: path.join(__dirname, 'logs', 'error.log'), level: 'error' }),
    new winston.transports.File({ filename: path.join(__dirname, 'logs', 'combined.log') }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Middleware
app.use(express.static(path.join(__dirname, 'public')));

// SQLite Setup
const dbPath = path.join(__dirname, 'data', 'db.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    logger.error('Could not connect to SQLite database:', err.message);
  } else {
    logger.info('Connected to SQLite database.');
    // Buat tabel contoh jika belum ada
    db.run(`CREATE TABLE IF NOT EXISTS logs (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              level TEXT,
              message TEXT,
              timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )`, (err) => {
      if (err) {
        logger.error('Error creating logs table:', err.message);
      } else {
        logger.info('Logs table ready.');
      }
    });
  }
});

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/profile', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'profile.html'));
});

// Add route to fetch logs from PostgreSQL
app.get('/api/logs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100; // Default to 100 logs
    const offset = parseInt(req.query.offset) || 0;

    const query = `
      SELECT id, level, message, timestamp
      FROM logs
      ORDER BY timestamp DESC
      LIMIT $1 OFFSET $2;
    `;

    const result = await postgresDb.query(query, [limit, offset]);
    res.json(result.rows);
  } catch (error) {
    logger.error('Error fetching logs from database:', error.message);
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

// Add route to fetch WhatsApp messages from PostgreSQL
app.get('/api/wa_messages', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 25; // Default to 25 messages
    const offset = parseInt(req.query.offset) || 0;
    const search = req.query.search || '';

    // Build the base query
    let selectQuery = `
      SELECT id, wa_id, from_number, to_number, body, type, timestamp, status
      FROM wa_messages
    `;

    // Build the count query
    let countQuery = `
      SELECT COUNT(*) as count
      FROM wa_messages
    `;

    const queryParams = [];
    if (search) {
      const searchPattern = `%${search}%`;
      selectQuery += ` WHERE body ILIKE $1 OR from_number ILIKE $1 OR to_number ILIKE $1`;
      countQuery += ` WHERE body ILIKE $1 OR from_number ILIKE $1 OR to_number ILIKE $1`;
      queryParams.push(searchPattern);
    }

    // Add ordering and pagination to the main query
    const selectWithPaging = selectQuery + ` ORDER BY timestamp DESC LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
    const finalQueryParams = [...queryParams, limit, offset];

    // Execute both queries
    const [messagesResult, countResult] = await Promise.all([
      postgresDb.query(selectWithPaging, finalQueryParams),
      postgresDb.query(countQuery, queryParams)
    ]);

    const total = parseInt(countResult.rows[0].count);

    res.json({
      messages: messagesResult.rows,
      total: total,
      limit: limit,
      offset: offset
    });
  } catch (error) {
    logger.error('Error fetching WhatsApp messages from database:', error.message);
    res.status(500).json({ error: 'Failed to fetch WhatsApp messages' });
  }
});

app.get('/settings', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'settings.html'));
});

// 404 Error Handler - harus ditempatkan setelah semua routes
app.get('*', (req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'views', '404.html'));
});

// Initialize PostgreSQL connection
const postgresDb = require('./config/postgres');

// Initialize WhatsApp Manager
const whatsappManager = new WhatsAppManager(io, logger, db, postgresDb);

// Start WhatsApp connection on app startup to use existing session if available
setTimeout(async () => {
  console.log('Initializing WhatsApp connection on app startup...');
  await whatsappManager.start();
}, 5000); // Increased delay to ensure server is fully initialized and to avoid race conditions

// Socket.IO
io.on('connection', (socket) => {
  logger.info('New client connected via Socket.IO');

  // Send current status to new client
  socket.emit('whatsapp_status', {
    status: whatsappManager.getStatus().status,
    message: 'Connected to server'
  });

  socket.on('disconnect', () => {
    logger.info('Client disconnected from Socket.IO');
  });

  // Handle WhatsApp connection start
  socket.on('start_whatsapp', () => {
    logger.info('Received request to start WhatsApp connection');
    whatsappManager.start();
  });

  // Handle WhatsApp connection stop
  socket.on('stop_whatsapp', () => {
    logger.info('Received request to stop WhatsApp connection');
    whatsappManager.stop();
  });

  // Handle getting current status
  socket.on('get_status', () => {
    socket.emit('whatsapp_status', whatsappManager.getStatus());
  });

  // Contoh event untuk logging dari client-side
  socket.on('log_event', (data) => {
    const { level, message } = data;
    logger.log(level, message);
    // Tambahkan log ke database SQLite
    const stmt = db.prepare('INSERT INTO logs (level, message) VALUES (?, ?)');
    stmt.run([level, message], function(err) {
      if (err) {
        logger.error('Error inserting log into DB:', err.message);
      } else {
        logger.info(`Log inserted into DB with ID ${this.lastID}`);
        // Broadcast log baru ke semua klien
        io.emit('new_log', { id: this.lastID, level, message, timestamp: new Date().toISOString() });
      }
    });
    stmt.finalize();
  });

});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  logger.info(`Server is running on port ${PORT}`);
});