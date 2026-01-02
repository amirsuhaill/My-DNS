const mongoose = require('mongoose');

const dnsRecordSchema = new mongoose.Schema({
    // Domain name (e.g., example.com, www.example.com)
    name: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true
    },

    // Record type (A, AAAA, CNAME, MX, TXT, NS, etc.)
    type: {
        type: String,
        required: true,
        uppercase: true,
        enum: ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'PTR', 'SRV'],
        index: true
    },

    // Record value/data
    // For A: IPv4 address (e.g., "192.168.1.1")
    // For AAAA: IPv6 address (e.g., "2001:0db8:85a3::8a2e:0370:7334")
    // For CNAME: Target domain (e.g., "example.com")
    // For MX: Mail server (e.g., "mail.example.com")
    // For TXT: Text data (e.g., "v=spf1 include:_spf.google.com ~all")
    data: {
        type: String,
        required: true
    },

    // Time To Live in seconds (how long the record can be cached)
    ttl: {
        type: Number,
        default: 300,
        min: 0
    },

    // Priority (used for MX and SRV records)
    priority: {
        type: Number,
        default: 10
    },

    // Optional: Enable/disable record
    enabled: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true // Adds createdAt and updatedAt fields
});

// Compound index for efficient querying by name and type
dnsRecordSchema.index({ name: 1, type: 1 });

// Static method to find records by name and type
dnsRecordSchema.statics.findByNameAndType = function (name, type) {
    return this.find({
        name: name.toLowerCase(),
        type: type.toUpperCase(),
        enabled: true
    });
};

const DNSRecord = mongoose.model('DNSRecord', dnsRecordSchema);

module.exports = DNSRecord;
