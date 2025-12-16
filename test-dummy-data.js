const { query } = require('./config/postgres');

// Function to insert dummy data
async function insertDummyData() {
  console.log('Inserting 10 rows of dummy WhatsApp message data...');
  
  // Generate dummy data
  const dummyMessages = [
    {
      wa_id: 'message_1',
      from_number: '+1234567890',
      to_number: '+0987654321',
      body: 'Hello! This is my first WhatsApp message.',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*24*1), // 1 day ago
      is_read: true,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: null,
      media_type: null,
      status: 'delivered'
    },
    {
      wa_id: 'message_2',
      from_number: '+1234567891',
      to_number: '+0987654321',
      body: 'How are you doing today?',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*22), // 22 hours ago
      is_read: true,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: null,
      media_type: null,
      status: 'delivered'
    },
    {
      wa_id: 'message_3',
      from_number: '+0987654321',
      to_number: '+1234567890',
      body: 'I am doing great! Thanks for asking.',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*20), // 20 hours ago
      is_read: true,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'outbound',
      media_url: null,
      media_type: null,
      status: 'read'
    },
    {
      wa_id: 'message_4',
      from_number: '+1234567892',
      to_number: '+0987654321',
      body: 'Meeting scheduled for tomorrow at 10 AM',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*18), // 18 hours ago
      is_read: false,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: null,
      media_type: null,
      status: 'delivered'
    },
    {
      wa_id: 'message_5',
      from_number: '+1234567893',
      to_number: '+0987654321',
      body: 'Please confirm your attendance.',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*15), // 15 hours ago
      is_read: true,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: null,
      media_type: null,
      status: 'read'
    },
    {
      wa_id: 'message_6',
      from_number: '+0987654321',
      to_number: '+1234567893',
      body: 'Confirmed! I will be there.',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*12), // 12 hours ago
      is_read: true,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'outbound',
      media_url: null,
      media_type: null,
      status: 'read'
    },
    {
      wa_id: 'message_7',
      from_number: '+1234567894',
      to_number: '+0987654321',
      body: 'Check out this image I took yesterday',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*10), // 10 hours ago
      is_read: true,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: 'https://example.com/image.jpg',
      media_type: 'image',
      status: 'delivered'
    },
    {
      wa_id: 'message_8',
      from_number: '+1234567895',
      to_number: '+0987654321',
      body: 'Can you share the document?',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*8), // 8 hours ago
      is_read: false,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: null,
      media_type: null,
      status: 'delivered'
    },
    {
      wa_id: 'message_9',
      from_number: '+0987654321',
      to_number: '+1234567895',
      body: 'Sure, here is the document you requested',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*5), // 5 hours ago
      is_read: false,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'outbound',
      media_url: 'https://example.com/document.pdf',
      media_type: 'document',
      status: 'sent'
    },
    {
      wa_id: 'message_10',
      from_number: '+1234567896',
      to_number: '+0987654321',
      body: 'Thanks for sending the document!',
      type: 'chat',
      timestamp: new Date(Date.now() - 1000*60*60*2), // 2 hours ago
      is_read: false,
      is_delivered: true,
      is_acknowledged: true,
      direction: 'inbound',
      media_url: null,
      media_type: null,
      status: 'delivered'
    }
  ];

  // Insert each message
  for (let i = 0; i < dummyMessages.length; i++) {
    const msg = dummyMessages[i];
    const insertQuery = `
      INSERT INTO wa_messages (
        wa_id, from_number, to_number, body, type, timestamp, 
        is_read, is_delivered, is_acknowledged, direction, 
        media_url, media_type, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id;
    `;
    
    try {
      const result = await query(insertQuery, [
        msg.wa_id,
        msg.from_number,
        msg.to_number,
        msg.body,
        msg.type,
        msg.timestamp,
        msg.is_read,
        msg.is_delivered,
        msg.is_acknowledged,
        msg.direction,
        msg.media_url,
        msg.media_type,
        msg.status
      ]);
      
      console.log(`✓ Message ${i+1} inserted successfully with ID: ${result.rows[0].id}`);
    } catch (error) {
      console.error(`✗ Error inserting message ${i+1}:`, error.message);
      throw error;
    }
  }
  
  console.log('\n✓ All 10 dummy messages inserted successfully!');
  
  // Verify the data was inserted
  console.log('\nVerifying inserted data...');
  const selectQuery = 'SELECT COUNT(*) as count FROM wa_messages;';
  const result = await query(selectQuery);
  console.log(`Total messages in table: ${result.rows[0].count}`);
  
  // Show a few sample records
  console.log('\nSample records:');
  const sampleQuery = 'SELECT id, wa_id, from_number, to_number, body, status FROM wa_messages LIMIT 3;';
  const sampleResult = await query(sampleQuery);
  sampleResult.rows.forEach(row => {
    console.log(`ID: ${row.id}, WA ID: ${row.wa_id}, From: ${row.from_number}, To: ${row.to_number}, Body: "${row.body}", Status: ${row.status}`);
  });
}

insertDummyData()
  .then(() => {
    console.log('\n✓ Dummy data insertion completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n✗ Dummy data insertion failed:', error);
    process.exit(1);
  });