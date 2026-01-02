# DNS Server with MongoDB

A production-ready DNS server implementation with MongoDB database integration for storing and querying DNS records. Built with Node.js, this server handles DNS queries over UDP and provides persistent storage for DNS records.

> 📖 **For detailed architecture information, see [ARCHITECTURE.md](file:///Users/amirsuhail/Desktop/mydns/ARCHITECTURE.md)**

## Table of Contents

- [Features](#features)
- [How It Works](#how-it-works)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [DNS Record Types](#dns-record-types)
- [Usage Examples](#usage-examples)
- [Configuration](#configuration)
- [Managing DNS Records](#managing-dns-records)
- [Troubleshooting](#troubleshooting)
- [Advanced Topics](#advanced-topics)

## Features

- ✅ **Full DNS Protocol Support** - UDP-based DNS server with proper packet parsing
- ✅ **MongoDB Integration** - Persistent storage with efficient indexing
- ✅ **Multiple Record Types** - A, AAAA, CNAME, MX, TXT, NS records
- ✅ **Configurable TTL** - Control DNS caching behavior
- ✅ **Error Handling** - Proper DNS error codes (NXDOMAIN, SERVFAIL, etc.)
- ✅ **Production Ready** - Graceful shutdown, logging, and monitoring
- ✅ **Developer Friendly** - Seed script, clear logging, easy configuration

## How It Works

### System Architecture

```mermaid
graph LR
    A[DNS Client] -->|UDP Query| B[DNS Server]
    B -->|Parse| C[DNS Handler]
    C -->|Query| D[(MongoDB)]
    D -->|Records| C
    C -->|Build Response| B
    B -->|UDP Response| A
    
    style B fill:#4CAF50
    style C fill:#2196F3
    style D fill:#FF9800
```

### Request Flow

When a DNS query arrives:

1. **UDP Server** ([index.js](file:///Users/amirsuhail/Desktop/mydns/index.js)) receives the raw DNS packet
2. **DNS Handler** ([utils/dnsHandler.js](file:///Users/amirsuhail/Desktop/mydns/utils/dnsHandler.js)) parses the query using `dns-packet`
3. **Database Query** - Looks up records in MongoDB by domain name and type
4. **Response Builder** - Constructs proper DNS response with answers
5. **UDP Response** - Sends formatted DNS packet back to client

**Example Query:**
```bash
dig @localhost example.com A
```

**Server Processing:**
```
📨 Query from 127.0.0.1:54321
   Question: example.com (A)
   ✓ Found 1 record(s)
```

**Response:**
```
;; ANSWER SECTION:
example.com.    300    IN    A    93.184.216.34
```

## Prerequisites

- **Node.js** v14 or higher
- **MongoDB** 4.0 or higher (local or remote)
- **Root/sudo privileges** (for binding to port 53)
- **dig or nslookup** (for testing)

### Installing MongoDB

```bash
# macOS
brew install mongodb-community
brew services start mongodb-community

# Ubuntu/Debian
sudo apt-get install mongodb
sudo systemctl start mongodb

# Or run manually
mongod
```

## Quick Start

### 1. Install Dependencies

```bash
cd mydns
npm install
```

### 2. Configure Environment

The `.env` file is already created with defaults:

```env
MONGODB_URI=mongodb://localhost:27017/mydns
PORT=53
DEFAULT_TTL=300
```

Edit if needed for your environment.

### 3. Start MongoDB

```bash
# Ensure MongoDB is running
brew services start mongodb-community
# or
mongod
```

### 4. Seed Database

Populate with sample DNS records:

```bash
npm run seed
```

**Output:**
```
🌱 Seeding DNS records...
✓ MongoDB connected successfully
🗑️  Cleared 0 existing records
✅ Successfully inserted 16 DNS records

📊 Records by type:
   A: 5 record(s)
   AAAA: 1 record(s)
   CNAME: 2 record(s)
   MX: 2 record(s)
   NS: 2 record(s)
   TXT: 2 record(s)
```

### 5. Start DNS Server

```bash
sudo npm start
```

**Output:**
```
✓ MongoDB connected successfully

🚀 DNS Server running on port 53
📊 MongoDB URI: mongodb://localhost:27017/mydns
⏱️  Default TTL: 300s

Waiting for DNS queries...
```

### 6. Test It!

Open a new terminal:

```bash
dig @localhost example.com A
```

You should see the DNS response with the IP address!

## Project Structure

```
mydns/
├── config/
│   └── config.js              # Environment configuration loader
├── db/
│   └── connection.js          # MongoDB connection with error handling
├── models/
│   └── DNSRecord.js           # Mongoose schema with indexes
├── scripts/
│   └── seedData.js            # Database seeding script
├── utils/
│   └── dnsHandler.js          # DNS query processing logic
├── index.js                   # Main DNS server (UDP socket)
├── package.json               # Dependencies and scripts
├── .env                       # Environment variables
├── .env.example               # Environment template
├── ARCHITECTURE.md            # Detailed architecture documentation
└── README.md                  # This file
```

### Component Responsibilities

| Component | File | Purpose |
|-----------|------|---------|
| **Network Layer** | `index.js` | UDP socket, request/response handling |
| **Application Layer** | `utils/dnsHandler.js` | DNS parsing, query processing, response building |
| **Data Layer** | `models/DNSRecord.js` | MongoDB schema, queries, indexes |
| **Configuration** | `config/config.js` | Environment variables, defaults |
| **Database** | `db/connection.js` | MongoDB connection management |

## DNS Record Types

| Type | Description | Data Format | Example Use Case |
|------|-------------|-------------|------------------|
| **A** | IPv4 address | `192.168.1.1` | Map domain to IPv4 |
| **AAAA** | IPv6 address | `2001:db8::1` | Map domain to IPv6 |
| **CNAME** | Canonical name | `example.com` | Alias one domain to another |
| **MX** | Mail exchange | `mail.example.com` | Email server routing |
| **TXT** | Text record | `v=spf1 ...` | SPF, DKIM, verification |
| **NS** | Name server | `ns1.example.com` | Delegate DNS authority |

### Database Schema

```javascript
{
  name: "example.com",           // Domain name (indexed)
  type: "A",                     // Record type (indexed)
  data: "93.184.216.34",         // Record value
  ttl: 300,                      // Cache duration (seconds)
  priority: 10,                  // For MX records
  enabled: true,                 // Active/inactive flag
  createdAt: "2026-01-02...",    // Auto-generated
  updatedAt: "2026-01-02..."     // Auto-generated
}
```

**Indexes:**
- Compound: `{ name: 1, type: 1 }` - Fast lookups
- Single: `name`, `type` - Additional query patterns

## Usage Examples

### Testing Different Record Types

#### A Record (IPv4)
```bash
dig @localhost example.com A
```
**Response:**
```
example.com.    300    IN    A    93.184.216.34
```

#### AAAA Record (IPv6)
```bash
dig @localhost example.com AAAA
```
**Response:**
```
example.com.    300    IN    AAAA    2606:2800:220:1:248:1893:25c8:1946
```

#### CNAME Record
```bash
dig @localhost www.example.com CNAME
```
**Response:**
```
www.example.com.    300    IN    CNAME    example.com.
```

#### MX Record (Mail)
```bash
dig @localhost example.com MX
```
**Response:**
```
example.com.    3600    IN    MX    10 mail.example.com.
example.com.    3600    IN    MX    20 mail2.example.com.
```

#### TXT Record
```bash
dig @localhost example.com TXT
```
**Response:**
```
example.com.    300    IN    TXT    "v=spf1 include:_spf.google.com ~all"
```

#### Local Domain
```bash
dig @localhost test.local A
```
**Response:**
```
test.local.    300    IN    A    192.168.1.100
```

### Using nslookup

```bash
nslookup example.com localhost
```

## Configuration

### Environment Variables

Edit `.env` to customize:

```env
# MongoDB connection string
MONGODB_URI=mongodb://localhost:27017/mydns

# DNS server port (53 requires sudo)
PORT=53

# Default TTL for records (seconds)
DEFAULT_TTL=300
```

### Running on Non-Privileged Port

To avoid using `sudo`:

1. **Edit `.env`:**
   ```env
   PORT=5353
   ```

2. **Start server:**
   ```bash
   npm start  # No sudo needed
   ```

3. **Query with port flag:**
   ```bash
   dig @localhost -p 5353 example.com A
   ```

## Managing DNS Records

### Method 1: MongoDB Shell

```bash
mongosh mydns
```

```javascript
// Insert a new record
db.dnsrecords.insertOne({
  name: "api.myapp.local",
  type: "A",
  data: "192.168.1.50",
  ttl: 600,
  enabled: true
})

// Find all A records
db.dnsrecords.find({ type: "A" })

// Update a record
db.dnsrecords.updateOne(
  { name: "example.com", type: "A" },
  { $set: { data: "10.0.0.1" } }
)

// Delete a record
db.dnsrecords.deleteOne({ name: "old.example.com" })

// Disable a record (soft delete)
db.dnsrecords.updateOne(
  { name: "example.com", type: "A" },
  { $set: { enabled: false } }
)
```

### Method 2: Node.js Script

Create `addRecord.js`:

```javascript
const mongoose = require('mongoose');
const DNSRecord = require('./models/DNSRecord');
const connectDB = require('./db/connection');

async function addRecord() {
  await connectDB();
  
  // Add a new record
  const record = await DNSRecord.create({
    name: 'db.myapp.local',
    type: 'A',
    data: '192.168.1.100',
    ttl: 300
  });
  
  console.log('✅ Record added:', record);
  process.exit(0);
}

addRecord();
```

Run: `node addRecord.js`

### Method 3: Bulk Import

Create `importRecords.js`:

```javascript
const records = [
  { name: 'web1.local', type: 'A', data: '10.0.0.10', ttl: 300 },
  { name: 'web2.local', type: 'A', data: '10.0.0.11', ttl: 300 },
  { name: 'db.local', type: 'A', data: '10.0.0.20', ttl: 300 }
];

await DNSRecord.insertMany(records);
```

## Troubleshooting

### MongoDB Connection Failed

**Error:** `connect ECONNREFUSED 127.0.0.1:27017`

**Solutions:**
```bash
# Check if MongoDB is running
brew services list | grep mongodb

# Start MongoDB
brew services start mongodb-community

# Or run manually
mongod --config /opt/homebrew/etc/mongod.conf

# Verify connection
mongosh
```

### Port 53 Already in Use

**Error:** `EADDRINUSE: address already in use :::53`

**Solutions:**
```bash
# Find what's using port 53
sudo lsof -i :53

# On macOS, stop mDNSResponder temporarily
sudo killall -HUP mDNSResponder

# On Ubuntu/Debian, stop systemd-resolved
sudo systemctl stop systemd-resolved

# Or use a different port (see above)
```

### Permission Denied

**Error:** `EACCES: permission denied`

**Solutions:**
```bash
# Option 1: Run with sudo
sudo npm start

# Option 2: Use non-privileged port (>1024)
# Edit .env: PORT=5353
npm start

# Option 3: Grant Node.js permission (macOS/Linux)
sudo setcap 'cap_net_bind_service=+ep' $(which node)
```

### No Records Found

**Server logs:** `❌ No records found for domain.com (A)`

**Solutions:**
```bash
# Verify database has records
mongosh mydns
db.dnsrecords.find()

# Re-seed database
npm run seed

# Check record is enabled
db.dnsrecords.find({ enabled: true })
```

### DNS Query Timeout

**Error:** `connection timed out; no servers could be reached`

**Solutions:**
```bash
# Verify server is running
ps aux | grep node

# Check server logs for errors
sudo npm start

# Test with verbose output
dig @localhost example.com A +trace

# Try with TCP instead of UDP
dig @localhost example.com A +tcp
```

## Advanced Topics

### Performance Optimization

**Database Indexing:**
```javascript
// Already implemented in DNSRecord.js
dnsRecordSchema.index({ name: 1, type: 1 });
```

**Connection Pooling:**
```javascript
// Mongoose handles this automatically
// Default pool size: 5 connections
```

### Monitoring

**Add logging middleware:**
```javascript
// In utils/dnsHandler.js
const queryMetrics = {
  total: 0,
  success: 0,
  errors: 0
};

// Track metrics
queryMetrics.total++;
```

**Monitor with PM2:**
```bash
npm install -g pm2
sudo pm2 start index.js --name dns-server
pm2 monit
```

### Security Considerations

> ⚠️ **Important:** This implementation is for development/internal use. For production:

- **Rate Limiting** - Prevent DNS amplification attacks
- **Access Control** - Whitelist/blacklist IP addresses
- **DNSSEC** - Add cryptographic signatures
- **Query Logging** - Audit all DNS queries
- **Input Validation** - Sanitize all inputs (already done via dns-packet)

### Scaling for Production

**Horizontal Scaling:**
```
Load Balancer (UDP)
    ├── DNS Server 1
    ├── DNS Server 2
    └── DNS Server 3
         └── MongoDB Replica Set
```

**Caching Layer:**
```javascript
// Add Redis for frequently queried records
const redis = require('redis');
const cache = redis.createClient();

// Check cache before database
const cached = await cache.get(`${name}:${type}`);
if (cached) return JSON.parse(cached);
```

### Extending Functionality

**Add REST API:**
```javascript
const express = require('express');
const app = express();

app.get('/api/records', async (req, res) => {
  const records = await DNSRecord.find();
  res.json(records);
});

app.post('/api/records', async (req, res) => {
  const record = await DNSRecord.create(req.body);
  res.json(record);
});

app.listen(3000);
```

**Add Web Interface:**
- Build admin panel with React/Vue
- Manage DNS records via UI
- View query statistics
- Monitor server health

## Documentation

- **[ARCHITECTURE.md](file:///Users/amirsuhail/Desktop/mydns/ARCHITECTURE.md)** - Detailed system architecture, diagrams, and design decisions
- **[package.json](file:///Users/amirsuhail/Desktop/mydns/package.json)** - Dependencies and npm scripts
- **[.env.example](file:///Users/amirsuhail/Desktop/mydns/.env.example)** - Environment variable template

## Contributing

This is a complete, production-ready DNS server. Potential enhancements:

- [ ] Add DNSSEC support
- [ ] Implement DNS caching layer
- [ ] Add REST API for record management
- [ ] Build web-based admin interface
- [ ] Add support for more record types (SRV, PTR, SOA)
- [ ] Implement zone transfers (AXFR)
- [ ] Add query rate limiting
- [ ] Create Docker deployment

## License

ISC

---

**Built with ❤️ using Node.js, MongoDB, and the DNS protocol**
