const dnsPacket = require('dns-packet');
const DNSRecord = require('../models/DNSRecord');

// DNS Response Codes
const RCODE = {
    NOERROR: 0,   // No error
    FORMERR: 1,   // Format error
    SERVFAIL: 2,  // Server failure
    NXDOMAIN: 3,  // Non-existent domain
    NOTIMP: 4,    // Not implemented
    REFUSED: 5    // Query refused
};

/**
 * Handle incoming DNS query
 * @param {Buffer} message - Raw DNS query message
 * @param {Object} rinfo - Remote address info
 * @returns {Buffer} DNS response packet
 */
async function handleDNSQuery(message, rinfo) {
    try {
        // Parse the incoming DNS packet
        const query = dnsPacket.decode(message);

        console.log(`\n📨 Query from ${rinfo.address}:${rinfo.port}`);
        console.log(`   Question: ${query.questions[0]?.name} (${query.questions[0]?.type})`);

        // Validate query
        if (!query.questions || query.questions.length === 0) {
            return createErrorResponse(query.id, RCODE.FORMERR);
        }

        const question = query.questions[0];
        const { name, type } = question;

        // Query MongoDB for DNS records
        const records = await DNSRecord.findByNameAndType(name, type);

        if (records.length === 0) {
            console.log(`   ❌ No records found for ${name} (${type})`);
            return createErrorResponse(query.id, RCODE.NXDOMAIN, question);
        }

        console.log(`   ✓ Found ${records.length} record(s)`);

        // Build DNS response
        const response = buildDNSResponse(query, records);
        return dnsPacket.encode(response);

    } catch (error) {
        console.error('Error handling DNS query:', error.message);
        return createErrorResponse(0, RCODE.SERVFAIL);
    }
}

/**
 * Build DNS response packet
 * @param {Object} query - Parsed DNS query
 * @param {Array} records - DNS records from database
 * @returns {Object} DNS response object
 */
function buildDNSResponse(query, records) {
    const question = query.questions[0];

    // Build answer section from database records
    const answers = records.map(record => {
        const answer = {
            name: record.name,
            type: record.type,
            class: 'IN',
            ttl: record.ttl,
            flush: false
        };

        // Set data based on record type
        switch (record.type) {
            case 'A':
                answer.data = record.data; // IPv4 address
                break;
            case 'AAAA':
                answer.data = record.data; // IPv6 address
                break;
            case 'CNAME':
                answer.data = record.data; // Canonical name
                break;
            case 'MX':
                answer.data = {
                    preference: record.priority,
                    exchange: record.data
                };
                break;
            case 'TXT':
                answer.data = Buffer.from(record.data);
                break;
            case 'NS':
                answer.data = record.data; // Name server
                break;
            default:
                answer.data = record.data;
        }

        return answer;
    });

    // Build response packet
    const response = {
        id: query.id,
        type: 'response',
        flags: dnsPacket.AUTHORITATIVE_ANSWER,
        questions: [question],
        answers: answers,
        additionals: [],
        authorities: []
    };

    return response;
}

/**
 * Create error response packet
 * @param {Number} id - Query ID
 * @param {Number} rcode - Response code
 * @param {Object} question - Original question (optional)
 * @returns {Buffer} Encoded error response
 */
function createErrorResponse(id, rcode, question = null) {
    const response = {
        id: id,
        type: 'response',
        flags: rcode,
        questions: question ? [question] : [],
        answers: []
    };

    return dnsPacket.encode(response);
}

module.exports = {
    handleDNSQuery
};
