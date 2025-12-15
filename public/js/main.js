// File: public/js/main.js
const socket = io();

// Contoh log client-side
socket.emit('log_event', { level: 'info', message: 'Client connected and loaded dashboard.' });

// Listen for new logs from server
socket.on('new_log', (logData) => {
    const logEntry = document.createElement('div');
    logEntry.className = 'alert alert-info';
    logEntry.textContent = `[${logData.timestamp}] ${logData.level.toUpperCase()}: ${logData.message}`;
    document.getElementById('log-output').appendChild(logEntry);
    // Perbarui log hanya jika jumlahnya melebihi batas tertentu
    const maxLogs = 10; // Batasi jumlah log yang ditampilkan
    const logContainer = document.getElementById('log-output');
    if (logContainer.children.length > maxLogs) {
        logContainer.removeChild(logContainer.firstChild);
    }
});

console.log('Main.js loaded and socket connected.');