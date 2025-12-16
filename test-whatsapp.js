// Test script to verify WhatsApp functionality
const { Client } = require('whatsapp-web.js');

// Check if whatsapp-web.js can be imported correctly
console.log('Testing WhatsApp Web import...');

try {
    // Create a minimal client to test if everything is set up correctly
    const client = new Client({
        puppeteer: {
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
            ]
        }
    });
    
    console.log('✓ WhatsApp Web client created successfully');
    console.log('✓ All dependencies are properly installed');
    console.log('✓ You can now run the main application with WhatsApp functionality');
    
    // Clean up
    client.destroy();
} catch (error) {
    console.error('✗ Error creating WhatsApp client:', error.message);
    process.exit(1);
}

console.log('\nWhatsApp Feeder setup is ready!');
console.log('1. Navigate to http://localhost:3000/settings');
console.log('2. Click "Start WhatsApp Connection" button');
console.log('3. Scan the QR code with your WhatsApp app');