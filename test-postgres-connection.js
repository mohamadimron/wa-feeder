const { query } = require('./config/postgres');

// Test basic connection
async function testConnection() {
  try {
    console.log('Testing PostgreSQL connection...');
    const result = await query('SELECT NOW()');
    console.log('✓ PostgreSQL connection test successful:', result.rows[0]);
  } catch (error) {
    console.error('✗ PostgreSQL connection test failed:', error.message);
  }
}

testConnection();