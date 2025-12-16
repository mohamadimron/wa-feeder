const { query } = require('./postgres');

// Function to initialize the database schema
async function initDatabase() {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS wa_messages (
      id SERIAL PRIMARY KEY,
      wa_id VARCHAR(255) UNIQUE NOT NULL,
      from_number VARCHAR(50) NOT NULL,
      to_number VARCHAR(50),
      body TEXT,
      type VARCHAR(50) DEFAULT 'chat',
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      is_read BOOLEAN DEFAULT FALSE,
      is_delivered BOOLEAN DEFAULT FALSE,
      is_acknowledged BOOLEAN DEFAULT FALSE,
      direction VARCHAR(10) DEFAULT 'inbound', -- 'inbound' or 'outbound'
      media_url TEXT,
      media_type VARCHAR(50),
      status VARCHAR(50) DEFAULT 'received',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`;

  try {
    await query(createTableQuery);
    console.log('✓ wa_messages table created successfully');
  } catch (error) {
    console.error('Error creating wa_messages table:', error);
    throw error;
  }

  // Now create the indexes
  const createIndexesQuery = `
    -- Create indexes for better performance
    CREATE INDEX IF NOT EXISTS idx_wa_messages_from_number ON wa_messages(from_number);
    CREATE INDEX IF NOT EXISTS idx_wa_messages_to_number ON wa_messages(to_number);
    CREATE INDEX IF NOT EXISTS idx_wa_messages_timestamp ON wa_messages(timestamp);
    CREATE INDEX IF NOT EXISTS idx_wa_messages_direction ON wa_messages(direction);
  `;

  try {
    await query(createIndexesQuery);
    console.log('✓ Indexes created successfully');
  } catch (error) {
    console.error('Error creating indexes:', error);
    throw error;
  }
}

// Run the initialization
initDatabase()
  .then(() => {
    console.log('Database initialization completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });