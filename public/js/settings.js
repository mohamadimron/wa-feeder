// settings.js - WhatsApp Feeder Settings Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
  // Socket.IO connection
  const socket = io();
  
  // DOM elements
  const startConnectionBtn = document.getElementById('start-connection');
  const stopConnectionBtn = document.getElementById('stop-connection');
  const qrCodeImg = document.getElementById('qr-code');
  const qrPlaceholder = document.getElementById('qr-placeholder');
  const qrContainer = document.getElementById('qr-container');
  const logOutput = document.getElementById('log-output');
  const connectionStatus = document.getElementById('connection-status');
  const clearLogsBtn = document.getElementById('clear-logs');
  
  // Initialize UI state
  updateConnectionStatus('disconnected');
  
  // Socket event listeners
  socket.on('whatsapp_status', function(data) {
    console.log('Received WhatsApp status:', data);
    updateConnectionStatus(data.status, data.message);
  });
  
  socket.on('whatsapp_qr', function(data) {
    console.log('Received QR code from server');
    showQRCode(data.qr);
  });
  
  socket.on('whatsapp_log', function(logEntry) {
    addLogEntry(logEntry);
  });
  
  socket.on('whatsapp_error', function(errorData) {
    addLogEntry({
      level: 'error',
      message: errorData.error,
      timestamp: new Date().toISOString()
    });
  });
  
  // Button event listeners
  startConnectionBtn.addEventListener('click', function() {
    console.log('Start WhatsApp connection clicked');
    socket.emit('start_whatsapp');
    startConnectionBtn.disabled = true;
    startConnectionBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="icon spinner" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 3a9 9 0 1 0 9 9" stroke-linecap="round" transform="rotate(120 12 12)"/></svg> Initializing...';
    stopConnectionBtn.disabled = false;
    // Reset QR container to default state when starting a new connection
    resetQRContainer();
  });
  
  stopConnectionBtn.addEventListener('click', function() {
    console.log('Stop WhatsApp connection clicked');
    socket.emit('stop_whatsapp');
    stopConnectionBtn.disabled = true;
    stopConnectionBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="icon spinner" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 3a9 9 0 1 0 9 9" stroke-linecap="round" transform="rotate(120 12 12)"/></svg> Stopping...';
    startConnectionBtn.disabled = false;
    startConnectionBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 15l11 0" /><path d="M4 4m0 1 a1 1 0 0 1 1 -1h5a1 1 0 0 1 1 1v5a1 1 0 0 1 -1 1h-5a1 1 0 0 1 -1 -1z" /><path d="M14 14l7 7m0 -7l-7 7" /></svg> Start WhatsApp Connection';
  });
  
  clearLogsBtn.addEventListener('click', function() {
    logOutput.innerHTML = '<div class="text-muted text-center py-5">No logs yet. Start a connection to see logs.</div>';
  });
  
  // Function to update connection status in UI
  function updateConnectionStatus(status, message = null) {
    let statusText = 'Disconnected';
    let statusClass = 'badge-outline text-orange';
    
    switch(status) {
      case 'disconnected':
        statusText = 'Disconnected';
        statusClass = 'badge-outline text-orange';
        startConnectionBtn.disabled = false;
        startConnectionBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 15l11 0" /><path d="M4 4m0 1 a1 1 0 0 1 1 -1h5a1 1 0 0 1 1 1v5a1 1 0 0 1 -1 1h-5a1 1 0 0 1 -1 -1z" /><path d="M14 14l7 7m0 -7l-7 7" /></svg> Start WhatsApp Connection';
        stopConnectionBtn.disabled = true;
        stopConnectionBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><rect x="4" y="4" width="16" height="16" rx="2" /><line x1="9" y1="12" x2="15" y2="12" /></svg> Stop Connection';
        // Reset QR container when disconnected
        resetQRContainer();
        break;
      case 'connecting':
        statusText = 'Connecting';
        statusClass = 'badge-outline text-blue';
        startConnectionBtn.disabled = true;
        stopConnectionBtn.disabled = false;
        // Reset QR container to wait for QR code when connecting
        resetQRContainer();
        break;
      case 'authenticated':
        statusText = 'Authenticated';
        statusClass = 'badge-outline text-green';
        startConnectionBtn.disabled = true;
        stopConnectionBtn.disabled = false;
        // Show connected status in QR container when authenticated
        showConnectedStatus();
        break;
      case 'connected':
        statusText = 'Connected';
        statusClass = 'badge-outline text-green';
        startConnectionBtn.disabled = true;
        stopConnectionBtn.disabled = false;
        // Show connected status in QR container when connected
        showConnectedStatus();
        break;
      case 'Connecting':
      case 'Open':
        statusText = 'Connected';
        statusClass = 'badge-outline text-green';
        startConnectionBtn.disabled = true;
        stopConnectionBtn.disabled = false;
        // Show connected status in QR container
        showConnectedStatus();
        break;
      default:
        statusText = status.charAt(0).toUpperCase() + status.slice(1);
        statusClass = 'badge-outline text-orange';
        break;
    }
    
    connectionStatus.innerHTML = statusText;
    connectionStatus.className = `badge ${statusClass}`;
    
    if (message) {
      addLogEntry({
        level: 'info',
        message: `Status: ${message}`,
        timestamp: new Date().toISOString()
      });
    }
  }
  
  // Function to display QR code
  function showQRCode(qrData) {
    // Make sure we clear any connected status element that might be present
    const connectedStatus = qrContainer.querySelector('#connected-status');
    if (connectedStatus) {
      connectedStatus.remove();
    }

    // Update the QR code image source
    qrCodeImg.src = qrData;
    qrCodeImg.style.display = 'block';
    qrPlaceholder.style.display = 'none';

    // Add some styling to the QR container
    qrContainer.style.border = '2px solid #206bc4';
    qrContainer.style.backgroundColor = 'white';

    addLogEntry({
      level: 'info',
      message: 'QR code received. Scan with WhatsApp to authenticate',
      timestamp: new Date().toISOString()
    });
  }

  // Function to show connected status in QR container
  function showConnectedStatus() {
    // Create connected status content as a new element
    const connectedDiv = document.createElement('div');
    connectedDiv.id = 'connected-status';
    connectedDiv.className = 'text-center';
    connectedDiv.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" class="icon icon-tabler icon-tabler-checks" width="64" height="64" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" style="color: #2fb344;">
        <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
        <path d="M7 12l5 5l10 -10" />
        <path d="M2 12l5 5m5 -5l5 -5" />
      </svg>
      <p class="mt-2 text-muted">WhatsApp Connected</p>
      <small class="text-success">Successfully authenticated</small>
    `;

    // Hide the original elements and show the connected status
    qrPlaceholder.style.display = 'none';
    qrCodeImg.style.display = 'none';

    // Clear container and add the connected status
    qrContainer.innerHTML = '';
    qrContainer.appendChild(connectedDiv);

    // Update container styling for connected state
    qrContainer.style.border = '2px solid #2fb344';
    qrContainer.style.backgroundColor = '#f0fdf4';
  }

  // Function to reset QR container to default state
  function resetQRContainer() {
    // Remove connected status if it exists
    const connectedStatus = qrContainer.querySelector('#connected-status');
    if (connectedStatus) {
      connectedStatus.remove();
    }

    qrCodeImg.style.display = 'none';
    qrPlaceholder.style.display = 'block';

    // Reset container styling
    qrContainer.style.border = '2px dashed #dee2e6';
    qrContainer.style.backgroundColor = '#f8f9fa';
  }
  
  // Function to add log entry to the output
  function addLogEntry(logEntry) {
    const logDiv = document.createElement('div');
    logDiv.className = `log-entry ${logEntry.level}`;

    // Format timestamp for display
    const date = new Date(logEntry.timestamp);
    const formattedTime = date.toLocaleTimeString();
    const formattedDate = date.toLocaleDateString();

    logDiv.innerHTML = `[${formattedDate} ${formattedTime}] ${logEntry.level.toUpperCase()}: ${logEntry.message}`;

    // If this is the first log entry, clear the placeholder
    if (logOutput.querySelector('.text-muted.text-center')) {
      logOutput.innerHTML = '';
    }

    // Add log entry to the top of the log container
    logOutput.insertBefore(logDiv, logOutput.firstChild);

    // Update log counter
    updateLogCounter();

    // Auto scroll to bottom
    logOutput.scrollTop = 0; // Scroll to top since new logs appear at the beginning

    // Limit number of log entries to prevent excessive memory usage
    const maxLogEntries = 100;
    const logEntries = logOutput.querySelectorAll('.log-entry');
    if (logEntries.length > maxLogEntries) {
      // Remove the oldest entries (at the bottom of the container)
      for (let i = maxLogEntries; i < logEntries.length; i++) {
        logOutput.removeChild(logEntries[i]);
      }
      // Update counter after cleanup
      updateLogCounter();
    }
  }

  // Function to update the log counter
  function updateLogCounter() {
    const logCount = logOutput.querySelectorAll('.log-entry').length;
    document.getElementById('log-count').textContent = logCount;
  }
  
  // Add a simple test function to send a log entry
  window.testLog = function(level, message) {
    socket.emit('log_event', { level, message });
  };

  // Function to load initial logs from database
  async function loadInitialLogs() {
    try {
      const response = await fetch('/api/logs?limit=50'); // Get last 50 logs
      if (response.ok) {
        const logs = await response.json();
        // Sort logs by timestamp (oldest first) to add them in chronological order
        logs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        // Add logs to the log output, but don't duplicate with existing logs
        logs.forEach(log => {
          // Check if this log already exists (based on timestamp and message)
          const existingLogs = logOutput.querySelectorAll('.log-entry');
          let exists = false;

          for (let i = 0; i < existingLogs.length; i++) {
            const existingMsg = existingLogs[i].textContent;
            if (existingMsg.includes(log.message)) {
              exists = true;
              break;
            }
          }

          if (!exists) {
            const logEntry = {
              level: log.level,
              message: log.message,
              timestamp: log.timestamp
            };
            addLogEntry(logEntry);
          }
        });

        updateLogCounter();
        console.log(`Loaded ${logs.length} initial logs from database`);
      } else {
        console.error('Failed to load logs from database:', response.statusText);
      }
    } catch (error) {
      console.error('Error loading logs from database:', error);
    }
  }

  // Request current status when page loads
  socket.emit('get_status');

  // Load initial logs from database
  loadInitialLogs();

  // Initialize log counter
  updateLogCounter();
});