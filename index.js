const dgram = require('dgram');
const connectDB = require('./db/connection');
const { handleDNSQuery } = require('./utils/dnsHandler');
const config = require('./config/config');

// Create UDP socket for DNS server
const server = dgram.createSocket('udp4');

// Handle incoming DNS queries
server.on('message', async (message, rinfo) => {
    try {
        const response = await handleDNSQuery(message, rinfo);
        server.send(response, rinfo.port, rinfo.address, (err) => {
            if (err) {
                console.error('Error sending response:', err.message);
            }
        });
    } catch (error) {
        console.error('Error processing DNS query:', error.message);
    }
});

// Handle server errors
server.on('error', (err) => {
    console.error('DNS server error:', err.message);
    server.close();
});

// Start DNS server
async function startServer() {
    try {
        // Connect to MongoDB first
        await connectDB();

        // Bind to DNS port
        server.bind(config.PORT, () => {
            console.log(`\n🚀 DNS Server running on port ${config.PORT}`);
            console.log(`📊 MongoDB URI: ${config.MONGODB_URI}`);
            console.log(`⏱️  Default TTL: ${config.DEFAULT_TTL}s\n`);
            console.log('Waiting for DNS queries...\n');

            if (config.PORT === 53) {
                console.log('⚠️  Note: Port 53 requires root/sudo privileges');
                console.log('   Run with: sudo node index.js\n');
            }
        });
    } catch (error) {
        console.error('Failed to start DNS server:', error.message);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n🛑 Shutting down DNS server...');
    server.close(() => {
        console.log('DNS server closed');
        process.exit(0);
    });
});

// Start the server
startServer();