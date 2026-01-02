# DNS Server Architecture

## System Overview

This DNS server is a custom implementation that combines the DNS protocol with MongoDB for persistent record storage. It operates as a UDP-based server that receives DNS queries, looks up records in MongoDB, and returns properly formatted DNS responses.

```mermaid
graph TB
    Client[DNS Client<br/>dig, nslookup, browser]
    Server[DNS Server<br/>index.js]
    Handler[DNS Handler<br/>dnsHandler.js]
    Parser[DNS Packet<br/>dns-packet library]
    Model[DNS Record Model<br/>DNSRecord.js]
    DB[(MongoDB<br/>mydns database)]
    
    Client -->|UDP Query<br/>Port 53| Server
    Server -->|Parse Request| Handler
    Handler -->|Decode Packet| Parser
    Handler -->|Query Records| Model
    Model -->|Mongoose| DB
    DB -->|Return Records| Model
    Model -->|Records Array| Handler
    Handler -->|Build Response| Parser
    Parser -->|Encode Packet| Handler
    Handler -->|DNS Response| Server
    Server -->|UDP Response| Client
    
    style Server fill:#4CAF50
    style Handler fill:#2196F3
    style Model fill:#FF9800
    style DB fill:#9C27B0
```

## Architecture Layers

### 1. Network Layer (UDP Server)

**File:** [`index.js`](file:///Users/amirsuhail/Desktop/mydns/index.js)

**Responsibilities:**
- Creates UDP socket on port 53 (or configured port)
- Listens for incoming DNS queries
- Delegates query processing to DNS handler
- Sends responses back to clients
- Manages server lifecycle (startup, shutdown)

**Key Components:**
```javascript
const server = dgram.createSocket('udp4');

server.on('message', async (message, rinfo) => {
  const response = await handleDNSQuery(message, rinfo);
  server.send(response, rinfo.port, rinfo.address);
});
```

### 2. Application Layer (DNS Handler)

**File:** [`utils/dnsHandler.js`](file:///Users/amirsuhail/Desktop/mydns/utils/dnsHandler.js)

**Responsibilities:**
- Parses incoming DNS packets
- Validates DNS queries
- Queries MongoDB for matching records
- Builds DNS response packets
- Handles error cases (NXDOMAIN, SERVFAIL, FORMERR)

**Query Processing Flow:**
```mermaid
sequenceDiagram
    participant Server
    participant Handler
    participant Parser
    participant DB
    
    Server->>Handler: Raw DNS packet
    Handler->>Parser: decode(packet)
    Parser-->>Handler: Query object
    Handler->>Handler: Validate query
    Handler->>DB: findByNameAndType(name, type)
    DB-->>Handler: DNS records array
    alt Records found
        Handler->>Handler: buildDNSResponse()
        Handler->>Parser: encode(response)
        Parser-->>Handler: Response packet
    else No records
        Handler->>Handler: createErrorResponse(NXDOMAIN)
    end
    Handler-->>Server: Response buffer
```

### 3. Data Layer (MongoDB)

**Files:** 
- [`models/DNSRecord.js`](file:///Users/amirsuhail/Desktop/mydns/models/DNSRecord.js)
- [`db/connection.js`](file:///Users/amirsuhail/Desktop/mydns/db/connection.js)

**Schema Design:**
```javascript
{
  name: String,        // Domain name (indexed)
  type: String,        // Record type (indexed)
  data: String,        // Record value
  ttl: Number,         // Time to live
  priority: Number,    // For MX records
  enabled: Boolean,    // Active flag
  timestamps: true     // createdAt, updatedAt
}
```

**Indexes:**
- Compound index: `{ name: 1, type: 1 }` - Optimizes lookups
- Single index: `name` - For wildcard queries
- Single index: `type` - For type-based queries

### 4. Configuration Layer

**File:** [`config/config.js`](file:///Users/amirsuhail/Desktop/mydns/config/config.js)

**Environment Variables:**
- `MONGODB_URI` - Database connection string
- `PORT` - DNS server port (default: 53)
- `DEFAULT_TTL` - Default time-to-live (default: 300s)

## DNS Record Types Support

| Type | Description | Data Format | Example |
|------|-------------|-------------|---------|
| **A** | IPv4 address | `xxx.xxx.xxx.xxx` | `93.184.216.34` |
| **AAAA** | IPv6 address | IPv6 format | `2606:2800:220:1:248:1893:25c8:1946` |
| **CNAME** | Canonical name | Domain name | `example.com` |
| **MX** | Mail exchange | Domain + priority | `mail.example.com` (priority: 10) |
| **TXT** | Text record | String | `v=spf1 include:_spf.google.com ~all` |
| **NS** | Name server | Domain name | `ns1.example.com` |

## Request/Response Flow

### Complete Query Lifecycle

```mermaid
flowchart TD
    Start([DNS Query Received]) --> Parse[Parse DNS Packet]
    Parse --> Validate{Valid Query?}
    Validate -->|No| ErrorFmt[Return FORMERR]
    Validate -->|Yes| Extract[Extract name & type]
    Extract --> Query[Query MongoDB]
    Query --> Found{Records Found?}
    Found -->|No| ErrorNX[Return NXDOMAIN]
    Found -->|Yes| Build[Build Answer Section]
    Build --> Format[Format by Record Type]
    Format --> Encode[Encode DNS Response]
    Encode --> Send[Send UDP Response]
    ErrorFmt --> Send
    ErrorNX --> Send
    Send --> End([Complete])
    
    style Start fill:#4CAF50
    style End fill:#4CAF50
    style ErrorFmt fill:#f44336
    style ErrorNX fill:#f44336
    style Build fill:#2196F3
```

### Example: A Record Query

**1. Client Query:**
```
dig @localhost example.com A
```

**2. DNS Packet (Decoded):**
```javascript
{
  id: 12345,
  type: 'query',
  questions: [{
    name: 'example.com',
    type: 'A',
    class: 'IN'
  }]
}
```

**3. MongoDB Query:**
```javascript
DNSRecord.find({
  name: 'example.com',
  type: 'A',
  enabled: true
})
```

**4. Database Result:**
```javascript
[{
  name: 'example.com',
  type: 'A',
  data: '93.184.216.34',
  ttl: 300
}]
```

**5. DNS Response:**
```javascript
{
  id: 12345,
  type: 'response',
  flags: AUTHORITATIVE_ANSWER,
  questions: [{ name: 'example.com', type: 'A' }],
  answers: [{
    name: 'example.com',
    type: 'A',
    class: 'IN',
    ttl: 300,
    data: '93.184.216.34'
  }]
}
```

**6. Client Receives:**
```
;; ANSWER SECTION:
example.com.    300    IN    A    93.184.216.34
```

## Error Handling

### DNS Response Codes

| Code | Name | Description | When Used |
|------|------|-------------|-----------|
| 0 | NOERROR | Success | Records found and returned |
| 1 | FORMERR | Format error | Malformed DNS query |
| 2 | SERVFAIL | Server failure | Database error, internal error |
| 3 | NXDOMAIN | Non-existent domain | No records found for query |
| 4 | NOTIMP | Not implemented | Unsupported query type |
| 5 | REFUSED | Query refused | Policy violation |

### Error Flow

```mermaid
graph LR
    A[Error Occurs] --> B{Error Type}
    B -->|Parse Error| C[FORMERR]
    B -->|No Records| D[NXDOMAIN]
    B -->|DB Error| E[SERVFAIL]
    B -->|Invalid Type| F[NOTIMP]
    C --> G[Log Error]
    D --> G
    E --> G
    F --> G
    G --> H[Return Error Response]
```

## Database Design

### Collection: `dnsrecords`

**Indexes:**
```javascript
// Compound index for efficient lookups
{ name: 1, type: 1 }

// Individual indexes
{ name: 1 }
{ type: 1 }
```

**Query Patterns:**
```javascript
// Primary query pattern (most common)
db.dnsrecords.find({ name: "example.com", type: "A", enabled: true })

// Type-based queries
db.dnsrecords.find({ type: "MX" })

// Domain-based queries (all records for a domain)
db.dnsrecords.find({ name: "example.com" })
```

**Sample Document:**
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "name": "example.com",
  "type": "A",
  "data": "93.184.216.34",
  "ttl": 300,
  "priority": 10,
  "enabled": true,
  "createdAt": "2026-01-02T10:45:00.000Z",
  "updatedAt": "2026-01-02T10:45:00.000Z"
}
```

## Performance Considerations

### Optimizations

1. **Database Indexing**
   - Compound index on `(name, type)` ensures O(log n) lookups
   - Covers most query patterns efficiently

2. **Connection Pooling**
   - Mongoose maintains connection pool to MongoDB
   - Reuses connections across queries

3. **Asynchronous Processing**
   - Non-blocking I/O for database queries
   - Server can handle multiple concurrent requests

4. **TTL Caching**
   - Clients cache responses based on TTL
   - Reduces load on server for repeated queries

### Scalability

**Current Limitations:**
- Single-threaded Node.js process
- Single MongoDB instance
- No caching layer

**Scaling Strategies:**
```mermaid
graph TB
    LB[Load Balancer]
    DNS1[DNS Server 1]
    DNS2[DNS Server 2]
    DNS3[DNS Server 3]
    Cache[Redis Cache]
    Primary[(MongoDB Primary)]
    Secondary1[(MongoDB Secondary)]
    Secondary2[(MongoDB Secondary)]
    
    LB --> DNS1
    LB --> DNS2
    LB --> DNS3
    DNS1 --> Cache
    DNS2 --> Cache
    DNS3 --> Cache
    Cache --> Primary
    Primary --> Secondary1
    Primary --> Secondary2
```

**Recommendations for Production:**
- Deploy multiple DNS server instances
- Add Redis caching layer for frequently queried records
- Use MongoDB replica set for high availability
- Implement rate limiting per client
- Add monitoring and alerting

## Security Considerations

### Current Implementation

✅ **Implemented:**
- Input validation (DNS packet parsing)
- Error handling (prevents crashes)
- MongoDB injection prevention (Mongoose sanitization)

⚠️ **Not Implemented:**
- DNSSEC (DNS Security Extensions)
- Rate limiting
- Query logging for audit
- Access control lists (ACLs)
- DDoS protection

### Recommended Security Enhancements

1. **Rate Limiting**
   ```javascript
   const rateLimit = new Map();
   // Limit queries per IP per second
   ```

2. **Query Logging**
   ```javascript
   // Log all queries for security audit
   logger.info({ ip, query, timestamp });
   ```

3. **DNSSEC Support**
   - Add cryptographic signatures to responses
   - Verify chain of trust

4. **Access Control**
   - Whitelist/blacklist IP addresses
   - Restrict query types per client

## Deployment Architecture

### Development
```
┌─────────────────────────┐
│   Developer Machine     │
│  ┌──────────────────┐   │
│  │  DNS Server      │   │
│  │  (Port 53)       │   │
│  └──────────────────┘   │
│  ┌──────────────────┐   │
│  │  MongoDB         │   │
│  │  (Port 27017)    │   │
│  └──────────────────┘   │
└─────────────────────────┘
```

### Production
```
┌─────────────────────────────────────────┐
│              Cloud Provider              │
│  ┌────────────────────────────────────┐ │
│  │      Load Balancer (UDP)           │ │
│  └────────────────────────────────────┘ │
│         │              │                 │
│    ┌────┴────┐    ┌────┴────┐          │
│    │ DNS     │    │ DNS     │          │
│    │ Server  │    │ Server  │          │
│    │ (53)    │    │ (53)    │          │
│    └────┬────┘    └────┬────┘          │
│         │              │                 │
│    ┌────┴──────────────┴────┐          │
│    │   MongoDB Cluster       │          │
│    │   (Replica Set)         │          │
│    └─────────────────────────┘          │
└─────────────────────────────────────────┘
```

## File Dependencies

```mermaid
graph TD
    Index[index.js] --> Config[config/config.js]
    Index --> Connection[db/connection.js]
    Index --> Handler[utils/dnsHandler.js]
    
    Handler --> Model[models/DNSRecord.js]
    Handler --> DNSPacket[dns-packet library]
    
    Connection --> Mongoose[mongoose library]
    Connection --> Config
    
    Model --> Mongoose
    
    Seed[scripts/seedData.js] --> Model
    Seed --> Connection
    
    Config --> DotEnv[dotenv library]
    
    style Index fill:#4CAF50
    style Handler fill:#2196F3
    style Model fill:#FF9800
```

## Extension Points

### Adding New Record Types

1. Update schema enum in `models/DNSRecord.js`
2. Add case in `buildDNSResponse()` in `utils/dnsHandler.js`
3. Add sample records in `scripts/seedData.js`

### Adding REST API

```javascript
// Potential structure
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
```

### Adding Caching

```javascript
const redis = require('redis');
const cache = redis.createClient();

// Check cache before database
const cached = await cache.get(`${name}:${type}`);
if (cached) return JSON.parse(cached);

// Cache database results
await cache.setex(`${name}:${type}`, ttl, JSON.stringify(records));
```

## Monitoring & Observability

### Recommended Metrics

- **Query Rate:** Queries per second
- **Response Time:** Average query processing time
- **Error Rate:** Percentage of failed queries
- **Cache Hit Rate:** If caching is implemented
- **Database Latency:** MongoDB query time
- **Active Connections:** Current UDP connections

### Logging Strategy

```javascript
// Structured logging
{
  timestamp: "2026-01-02T16:22:00Z",
  level: "info",
  event: "dns_query",
  client_ip: "192.168.1.100",
  query_name: "example.com",
  query_type: "A",
  records_found: 1,
  response_time_ms: 15
}
```

## Summary

This DNS server architecture provides:

✅ **Modularity** - Clear separation of concerns  
✅ **Scalability** - Can be extended with caching and load balancing  
✅ **Maintainability** - Well-organized codebase with clear dependencies  
✅ **Extensibility** - Easy to add new record types and features  
✅ **Reliability** - Comprehensive error handling  

The architecture follows best practices for Node.js applications and provides a solid foundation for a production DNS server.
