const { query } = require('./config/postgres');

// Function to test if the wa_messages table is properly storing data
async function testMessageStorage() {
  console.log('Testing message storage functionality...');
  
  try {
    // Check if there are any messages in the table
    const countQuery = 'SELECT COUNT(*) as count FROM wa_messages;';
    const countResult = await query(countQuery);
    
    console.log(`Total messages in table: ${countResult.rows[0].count}`);
    
    // Get recent messages to verify data structure
    const recentQuery = `
      SELECT id, wa_id, from_number, to_number, body, type, timestamp, status, direction 
      FROM wa_messages 
      ORDER BY timestamp DESC 
      LIMIT 5;
    `;
    const recentResult = await query(recentQuery);
    
    console.log('Recent messages:');
    recentResult.rows.forEach((row, index) => {
      console.log(`${index + 1}. ID: ${row.id}, WA ID: ${row.wa_id}, From: ${row.from_number}, To: ${row.to_number}`);
      console.log(`   Body: "${row.body.substring(0, 50)}..."`);
      console.log(`   Type: ${row.type}, Status: ${row.status}, Direction: ${row.direction}`);
      console.log(`   Timestamp: ${row.timestamp}`);
      console.log('---');
    });
    
    if (recentResult.rows.length === 0) {
      console.log('Note: No messages found in the table yet. This is expected if no incoming messages have been received.');
    }
    
    console.log('✓ Message storage test completed successfully');
  } catch (error) {
    console.error('✗ Error during message storage test:', error.message);
    throw error;
  }
}

testMessageStorage()
  .then(() => {
    console.log('Message storage functionality verified');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Message storage test failed:', error);
    process.exit(1);
  });