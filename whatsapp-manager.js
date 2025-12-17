const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const fs = require('fs');
const path = require('path');
const postgresConfig = require('./config/postgres');

class WhatsAppManager {
  constructor(io, logger, db, postgresDb = null) {
    this.io = io;
    this.logger = logger;
    this.db = db;
    this.postgresDb = postgresDb || postgresConfig;
    this.client = null;
    this.isConnected = false;
    this.qrData = null;
    this.status = 'disconnected'; // disconnected, connecting, connected, authenticated
  }

  initializeClient() {
    // Remove existing client if exists
    if (this.client) {
      this.client.destroy();
      this.client = null;
    }

    // Create new WhatsApp client with local authentication
    this.client = new Client({
      restartOnAuthFail: true,
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
      },
      authStrategy: new LocalAuth({
        clientId: "whatsapp-feeder",
        dataPath: './wa-session'
      })
    });

    // Set up all event listeners
    this.setupEventListeners();
  }

  setupEventListeners() {
    if (!this.client) return;

    // Authentication events
    this.client.on('qr', (qr) => {
      this.logger.info('QR Code received, please scan with WhatsApp');
      this.qrData = qr;
      this.status = 'connecting';
      
      // Generate QR code image for frontend
      qrcode.toDataURL(qr, (err, url) => {
        if (err) {
          this.logger.error('Error generating QR code image:', err.message);
          return;
        }
        
        // Emit QR code to all connected clients
        this.io.emit('whatsapp_qr', {
          qr: url,
          timestamp: new Date().toISOString()
        });
        
        // Log the event
        this.logEvent('info', 'QR code generated. Scan with WhatsApp to authenticate.');
      });
    });

    // Authentication success
    this.client.on('authenticated', () => {
      this.logger.info('WhatsApp authentication successful');
      this.status = 'authenticated';
      this.isConnected = true;
      
      this.io.emit('whatsapp_status', {
        status: 'authenticated',
        message: 'Authentication successful'
      });
      
      this.logEvent('info', 'WhatsApp authentication successful');
    });

    // Authentication failure
    this.client.on('auth_failure', (msg) => {
      this.logger.error('WhatsApp authentication failed:', msg);
      this.status = 'disconnected';
      this.isConnected = false;

      this.io.emit('whatsapp_status', {
        status: 'disconnected',
        message: `Authentication failed: ${msg}`
      });

      this.logEvent('error', `Authentication failed: ${msg}`);

      // Don't attempt to reconnect if authentication failed due to invalid session
      // This likely means the user logged out from phone
      this.logger.info('Authentication failed. Session likely invalid. Not attempting to reconnect.');
    });

    // Ready event (when client is fully ready)
    this.client.on('ready', () => {
      this.logger.info('WhatsApp client is ready');
      this.status = 'connected';
      this.isConnected = true;
      
      this.io.emit('whatsapp_status', {
        status: 'connected',
        message: 'WhatsApp client is ready'
      });
      
      this.logEvent('info', 'WhatsApp client is ready and connected');
    });

    // Connection success
    this.client.on('change_state', (state) => {
      this.logger.info(`WhatsApp connection state changed: ${state}`);

      this.io.emit('whatsapp_status', {
        status: state,
        message: `Connection state: ${state}`
      });

      this.logEvent('info', `Connection state changed to: ${state}`);

      // Check for logout-related states
      if (state && (state === 'CONFLICT' || state === 'UNPAIRED' || state === 'UNPAIRED_IDLE')) {
        this.logger.info(`Logout detected (state: ${state}). Stopping reconnection attempts.`);
        this.status = 'disconnected';
        this.isConnected = false;
      }
    });

    // Disconnected event
    this.client.on('disconnected', (reason) => {
      this.logger.info('WhatsApp disconnected:', reason);
      this.status = 'disconnected';
      this.isConnected = false;

      this.io.emit('whatsapp_status', {
        status: 'disconnected',
        message: `Disconnected: ${reason}`
      });

      this.logEvent('warn', `WhatsApp disconnected: ${reason}`);

      // Check if disconnection is due to logout from phone or other devices
      // If logged out, we shouldn't automatically try to reconnect
      if (reason && (reason === 'LOGOUT' || reason === 'CONFLICT' || reason === 'TOS_BLOCK' || reason === 'UNLAUNCHED' || reason === 'RESTARTING')) {
        this.logger.info('Session ended due to logout or conflict. Not attempting to reconnect.');
        // Don't try to reconnect if user logged out from phone
      } else {
        // Attempt to reconnect after a delay for other disconnection reasons
        this.logger.info('Attempting to reconnect after disconnection...');
        setTimeout(() => {
          this.start();
        }, 30000); // Try to reconnect after 30 seconds
      }
    });

    // Message events
    this.client.on('message', async (message) => {
      this.logger.info(`Received message from ${message.from}: ${message.body.substring(0, 50)}...`);

      // Store message to PostgreSQL database
      try {
        // Prepare message data for storage
        const messageData = {
          wa_id: message.id._serialized,  // Use the WhatsApp message ID
          from_number: message.from,
          to_number: message.to,
          body: message.body || (message.type === 'chat' ? '' : message.type), // Store body or type for non-text messages
          type: message.type,
          timestamp: new Date(message.timestamp * 1000), // Convert Unix timestamp to JavaScript Date
          is_read: message.isRead || false,
          is_delivered: message.isSent ? true : false, // isSent indicates if sent to server
          is_acknowledged: message.ack > -1, // ack > -1 usually means acknowledged
          direction: message.fromMe ? 'outbound' : 'inbound',
          media_url: null, // Will be handled if message has media
          media_type: null, // Will be handled if message has media
          status: 'received' // Default status for incoming messages
        };

        // Handle media messages
        if (message.hasMedia) {
          try {
            const attachment = await message.downloadMedia();
            if (attachment) {
              messageData.media_type = attachment.mimetype.split('/')[0]; // e.g., 'image', 'document', 'video'
              // For privacy and security, we store the media type but not the actual media URL
              // The actual media can be downloaded when needed via the WhatsApp API
              messageData.media_url = null; // Don't store actual media URL, just type
            }
          } catch (mediaError) {
            this.logger.error(`Error downloading media for message ${message.id._serialized}:`, mediaError.message);
            messageData.media_type = 'download_error';
          }
        }

        // Insert message into PostgreSQL database
        const insertQuery = `
          INSERT INTO wa_messages (
            wa_id, from_number, to_number, body, type, timestamp,
            is_read, is_delivered, is_acknowledged, direction,
            media_url, media_type, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          ON CONFLICT (wa_id) DO NOTHING
          RETURNING id;
        `;

        const result = await this.postgresDb.query(insertQuery, [
          messageData.wa_id,
          messageData.from_number,
          messageData.to_number,
          messageData.body,
          messageData.type,
          messageData.timestamp,
          messageData.is_read,
          messageData.is_delivered,
          messageData.is_acknowledged,
          messageData.direction,
          messageData.media_url,
          messageData.media_type,
          messageData.status
        ]);

        if (result && result.rows && result.rows.length > 0) {
          this.logger.info(`Message ${message.id._serialized} stored with DB ID: ${result.rows[0].id}`);
        } else {
          this.logger.info(`Message ${message.id._serialized} already exists in database, skipped insertion`);
        }

      } catch (dbError) {
        this.logger.error(`Error storing message ${message.id._serialized} to database:`, dbError.message);
        // Don't throw error as we don't want to interrupt the main flow
      }

      // Emit message to frontend via Socket.IO
      this.io.emit('whatsapp_message', {
        from: message.from,
        body: message.body,
        timestamp: message.timestamp,
        type: message.type,
        fromMe: message.fromMe,
        id: message.id._serialized
      });

      this.logEvent('info', `Message received from ${message.from}: ${message.body.substring(0, 50)}...`);
    });

    // Message sent
    this.client.on('message_ack', (message, ack) => {
      const ackStatus = ['UNDEFINED', 'PENDING', 'SERVER', 'DELIVERY', 'READ', 'PLAYED'];
      this.logger.info(`Message ack status: ${ackStatus[ack] || 'UNKNOWN'}`);

      // Update message status in database based on acknowledgment
      try {
        // Map ack status to internal status
        let status = 'received';
        if (ack === 1) status = 'sent';      // Message sent to server
        else if (ack === 2) status = 'delivered'; // Message delivered to recipient
        else if (ack === 3) status = 'read';     // Message read by recipient
        else if (ack === 4) status = 'played';   // Media message played

        // Update the message status in PostgreSQL
        const updateQuery = `
          UPDATE wa_messages
          SET
            is_delivered = $2,
            is_acknowledged = $3,
            status = $4,
            updated_at = CURRENT_TIMESTAMP
          WHERE wa_id = $1;
        `;

        this.postgresDb.query(updateQuery, [
          message.id._serialized,
          ack >= 2, // delivered if ack >= 2
          ack >= 1, // acknowledged if ack >= 1
          status
        ]).catch(error => {
          this.logger.error(`Error updating message status for ${message.id._serialized}:`, error.message);
        });

      } catch (error) {
        this.logger.error(`Error handling message ack for ${message.id._serialized}:`, error.message);
      }

      this.logEvent('info', `Message status: ${ackStatus[ack] || 'UNKNOWN'}`);
    });

    // Group events
    this.client.on('group_join', (notification) => {
      this.logger.info(`Contact ${notification.fromMe ? 'you' : notification.author.replace('c.us', '')} joined the group`);
      this.logEvent('info', `Contact joined the group: ${notification.id.remote}`);
    });

    this.client.on('group_leave', (notification) => {
      this.logger.info(`Contact ${notification.fromMe ? 'you' : notification.author.replace('c.us', '')} left the group`);
      this.logEvent('info', `Contact left the group: ${notification.id.remote}`);
    });

    this.client.on('group_update', (notification) => {
      this.logger.info('Group information updated');
      this.logEvent('info', `Group updated: ${notification.id.remote}`);
    });

    // Battery events
    this.client.on('change_battery', (batteryInfo) => {
      this.logger.info(`Battery: ${batteryInfo.battery}% - Charging: ${batteryInfo.plugged}`);
      this.logEvent('info', `Battery status: ${batteryInfo.battery}% - Charging: ${batteryInfo.plugged}`);
    });

    // Error events
    this.client.on('error', (error) => {
      this.logger.error('WhatsApp client error:', error);
      
      this.io.emit('whatsapp_error', {
        error: error.message || 'Unknown error'
      });
      
      this.logEvent('error', `Client error: ${error.message || JSON.stringify(error)}`);
    });

    // Additional events that should be logged
    this.client.on('message_create', (message) => {
      this.logger.info(`Message created: ${message.body.substring(0, 50)}...`);
      this.logEvent('info', `Message created: ${message.body.substring(0, 50)}...`);
    });

    this.client.on('message_revoke_everyone', async (message, revoked_msg) => {
      this.logger.info('Message revoked by someone');

      // Update the message in database to mark as revoked
      try {
        const updateQuery = `
          UPDATE wa_messages
          SET
            status = 'revoked',
            body = '[Message Revoked]',
            updated_at = CURRENT_TIMESTAMP
          WHERE wa_id = $1;
        `;

        await this.postgresDb.query(updateQuery, [message.id._serialized]);
        this.logger.info(`Message ${message.id._serialized} marked as revoked in database`);
      } catch (error) {
        this.logger.error(`Error updating revoked status for ${message.id._serialized}:`, error.message);
      }

      this.logEvent('info', 'Message revoked by someone');
    });

    this.client.on('message_revoke_me', async (message) => {
      this.logger.info('Message revoked by me');

      // Update the message in database to mark as revoked by me
      try {
        const updateQuery = `
          UPDATE wa_messages
          SET
            status = 'revoked_by_me',
            body = '[Message Revoked]',
            updated_at = CURRENT_TIMESTAMP
          WHERE wa_id = $1;
        `;

        await this.postgresDb.query(updateQuery, [message.id._serialized]);
        this.logger.info(`Message ${message.id._serialized} marked as revoked by me in database`);
      } catch (error) {
        this.logger.error(`Error updating revoked status for ${message.id._serialized}:`, error.message);
      }

      this.logEvent('info', 'Message revoked by me');
    });

    this.client.on('message_edit', async (message, new_body, prev_body) => {
      this.logger.info(`Message edited: ${prev_body.substring(0, 30)}... -> ${new_body.substring(0, 30)}...`);

      // Update the message body in database
      try {
        const updateQuery = `
          UPDATE wa_messages
          SET
            body = $2,
            status = 'edited',
            updated_at = CURRENT_TIMESTAMP
          WHERE wa_id = $1;
        `;

        await this.postgresDb.query(updateQuery, [message.id._serialized, new_body]);
        this.logger.info(`Message ${message.id._serialized} body updated in database`);
      } catch (error) {
        this.logger.error(`Error updating edited message for ${message.id._serialized}:`, error.message);
      }

      this.logEvent('info', `Message edited: ${prev_body.substring(0, 30)}... -> ${new_body.substring(0, 30)}...`);
    });

    this.client.on('message_reaction', async (reaction) => {
      // Check if reaction.msg is available
      if (!reaction.msg || !reaction.msg.from) {
        this.logger.warn(`Reaction received but message data is incomplete: ${reaction.reaction}`);
        return; // Exit early if message info is not available
      }

      this.logger.info(`Reaction received: ${reaction.reaction} from ${reaction.msg.from}`);

      // Store the reaction as a separate record or update message with reaction
      try {
        // We could store reactions separately, but for now we'll update the related message
        const updateQuery = `
          UPDATE wa_messages
          SET
            status = $2,
            updated_at = CURRENT_TIMESTAMP
          WHERE wa_id = $1;
        `;

        await this.postgresDb.query(updateQuery, [reaction.msg.id._serialized, `reacted_${reaction.reaction}`]);
        this.logger.info(`Reaction ${reaction.reaction} recorded for message ${reaction.msg.id._serialized}`);
      } catch (error) {
        this.logger.error(`Error updating reaction for ${reaction.msg?.id?._serialized || 'unknown'}:`, error.message);
      }

      this.logEvent('info', `Reaction received: ${reaction.reaction} from ${reaction.msg.from}`);
    });

    this.client.on('contact_changed', (contact, old_id, new_id, is_contact) => {
      this.logger.info(`Contact changed from ${old_id} to ${new_id}`);
      this.logEvent('info', `Contact changed from ${old_id} to ${new_id}`);
    });

    this.client.on('group_admin_changed', (notification) => {
      this.logger.info(`Group admin changed: ${notification.author} - ${notification.action}`);
      this.logEvent('info', `Group admin changed: ${notification.author} - ${notification.action}`);
    });

    this.client.on('loading_screen', (percent, message) => {
      this.logger.info(`Loading: ${percent}% - ${message}`);
      this.logEvent('info', `Loading: ${percent}% - ${message}`);
    });

    this.client.on('chat_archived', (chat, currState, prevState) => {
      this.logger.info(`Chat archived: ${chat.name}`);
      this.logEvent('info', `Chat archived: ${chat.name}`);
    });

    this.client.on('chat_removed', (chat) => {
      this.logger.info(`Chat removed: ${chat.name}`);
      this.logEvent('info', `Chat removed: ${chat.name}`);
    });

    this.client.on('call', (call) => {
      this.logger.info(`Incoming call from ${call.from}`);
      this.logEvent('info', `Incoming call from ${call.from}`);
    });

    this.client.on('vote_update', (vote) => {
      this.logger.info('Vote updated');
      this.logEvent('info', 'Vote updated');
    });
  }

  logEvent(level, message) {
    // Log to Winston
    this.logger.log(level, message);

    // Emit to frontend via Socket.IO
    const logEntry = {
      level,
      message,
      timestamp: new Date().toISOString()
    };

    this.io.emit('whatsapp_log', logEntry);

    // Save to SQLite database (for existing functionality)
    if (this.db) {
      const stmt = this.db.prepare('INSERT INTO logs (level, message, timestamp) VALUES (?, ?, ?)');
      stmt.run([level, message, logEntry.timestamp], function(err) {
        if (err) {
          console.error('Error inserting log into SQLite DB:', err.message);
        }
      });
      stmt.finalize();
    }

    // Save to PostgreSQL database
    if (this.postgresDb) {
      const insertQuery = `
        INSERT INTO logs (level, message, timestamp)
        VALUES ($1, $2, $3);
      `;

      this.postgresDb.query(insertQuery, [level, message, new Date()])
        .catch(error => {
          this.logger.error('Error inserting log into PostgreSQL DB:', error.message);
        });
    }
  }

  async start() {
    try {
      // If there's an existing client, destroy it first
      if (this.client) {
        try {
          await this.client.destroy();
        } catch (destroyError) {
          this.logger.warn('Error destroying existing client:', destroyError.message);
        }
        this.client = null;
      }

      this.initializeClient();

      this.status = 'connecting';
      this.io.emit('whatsapp_status', {
        status: 'connecting',
        message: 'Starting WhatsApp connection...'
      });

      this.logEvent('info', 'Starting WhatsApp connection...');
      await this.client.initialize();
    } catch (error) {
      this.logger.error('Failed to start WhatsApp client:', error);
      this.logEvent('error', `Failed to start WhatsApp client: ${error.message}`);
      this.status = 'disconnected';
    }
  }

  async stop() {
    try {
      if (this.client) {
        await this.client.destroy();
        this.client = null;
        this.qrData = null; // Clear QR data
        this.status = 'disconnected';
        this.isConnected = false;

        this.io.emit('whatsapp_status', {
          status: 'disconnected',
          message: 'WhatsApp connection stopped'
        });

        this.logEvent('info', 'WhatsApp connection stopped');
      }
    } catch (error) {
      this.logger.error('Error stopping WhatsApp client:', error);
      this.logEvent('error', `Error stopping WhatsApp client: ${error.message}`);
    }
  }

  // Method to send a test message
  async sendMessage(to, message) {
    if (this.client && this.isConnected) {
      try {
        const result = await this.client.sendMessage(to, message);
        this.logEvent('info', `Message sent to ${to}`);
        return result;
      } catch (error) {
        this.logger.error('Error sending message:', error);
        this.logEvent('error', `Error sending message: ${error.message}`);
        throw error;
      }
    } else {
      throw new Error('WhatsApp client is not connected');
    }
  }

  getStatus() {
    return {
      status: this.status,
      isConnected: this.isConnected,
      qrData: this.qrData ? 'QR code available' : null
    };
  }
}

module.exports = WhatsAppManager;