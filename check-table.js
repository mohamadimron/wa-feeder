const { query } = require('./config/postgres');

// Check if table exists
async function checkTable() {
  try {
    console.log('Checking if wa_messages table exists...');
    const result = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'wa_messages';
    `);
    
    if (result.rows.length > 0) {
      console.log('✓ wa_messages table exists');
      
      // Get table structure
      const structure = await query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = 'wa_messages'
        ORDER BY ordinal_position;
      `);
      
      console.log('Table structure:');
      structure.rows.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type} ${col.is_nullable} ${col.column_default || ''}`);
      });
    } else {
      console.log('✗ wa_messages table does not exist');
    }
  } catch (error) {
    console.error('Error checking table:', error.message);
  }
}

checkTable();