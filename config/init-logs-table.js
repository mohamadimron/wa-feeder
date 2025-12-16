const { query } = require('./postgres');

// Function to create logs table
async function createLogsTable() {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS logs (
      id SERIAL PRIMARY KEY,
      level VARCHAR(20) DEFAULT 'info',
      message TEXT NOT NULL,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;
  
  try {
    await query(createTableQuery);
    console.log('✓ logs table created successfully');
    
    // Create an index on timestamp for better performance
    const createIndexQuery = `
      CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp);
    `;
    
    await query(createIndexQuery);
    console.log('✓ Index on logs table created successfully');
    
  } catch (error) {
    console.error('Error creating logs table:', error);
    throw error;
  }
}

createLogsTable()
  .then(() => {
    console.log('Database logs table initialization completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Database logs table initialization failed:', error);
    process.exit(1);
  });