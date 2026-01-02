const mongoose = require('mongoose');
const DNSRecord = require('../models/DNSRecord');
const connectDB = require('../db/connection');

// Sample DNS records for testing
const sampleRecords = [
    // A Records (IPv4)
    {
        name: 'example.com',
        type: 'A',
        data: '93.184.216.34',
        ttl: 300
    },
    {
        name: 'test.local',
        type: 'A',
        data: '192.168.1.100',
        ttl: 300
    },
    {
        name: 'api.example.com',
        type: 'A',
        data: '10.0.0.5',
        ttl: 600
    },

    // AAAA Records (IPv6)
    {
        name: 'example.com',
        type: 'AAAA',
        data: '2606:2800:220:1:248:1893:25c8:1946',
        ttl: 300
    },

    // CNAME Records
    {
        name: 'www.example.com',
        type: 'CNAME',
        data: 'example.com',
        ttl: 300
    },
    {
        name: 'blog.example.com',
        type: 'CNAME',
        data: 'example.com',
        ttl: 300
    },

    // MX Records (Mail Exchange)
    {
        name: 'example.com',
        type: 'MX',
        data: 'mail.example.com',
        priority: 10,
        ttl: 3600
    },
    {
        name: 'example.com',
        type: 'MX',
        data: 'mail2.example.com',
        priority: 20,
        ttl: 3600
    },

    // TXT Records
    {
        name: 'example.com',
        type: 'TXT',
        data: 'v=spf1 include:_spf.google.com ~all',
        ttl: 300
    },
    {
        name: '_dmarc.example.com',
        type: 'TXT',
        data: 'v=DMARC1; p=none; rua=mailto:dmarc@example.com',
        ttl: 300
    },

    // NS Records (Name Server)
    {
        name: 'example.com',
        type: 'NS',
        data: 'ns1.example.com',
        ttl: 86400
    },
    {
        name: 'example.com',
        type: 'NS',
        data: 'ns2.example.com',
        ttl: 86400
    },

    // Additional test domains
    {
        name: 'myapp.local',
        type: 'A',
        data: '127.0.0.1',
        ttl: 60
    },
    {
        name: 'db.myapp.local',
        type: 'A',
        data: '192.168.1.50',
        ttl: 300
    }
];

async function seedDatabase() {
    try {
        console.log('🌱 Seeding DNS records...\n');

        // Connect to MongoDB
        await connectDB();

        // Clear existing records
        const deleteResult = await DNSRecord.deleteMany({});
        console.log(`🗑️  Cleared ${deleteResult.deletedCount} existing records\n`);

        // Insert sample records
        const insertedRecords = await DNSRecord.insertMany(sampleRecords);
        console.log(`✅ Successfully inserted ${insertedRecords.length} DNS records\n`);

        // Display summary by type
        const summary = await DNSRecord.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { _id: 1 }
            }
        ]);

        console.log('📊 Records by type:');
        summary.forEach(item => {
            console.log(`   ${item._id}: ${item.count} record(s)`);
        });

        console.log('\n✨ Database seeding completed successfully!\n');

        // Close connection
        await mongoose.connection.close();
        console.log('MongoDB connection closed');
        process.exit(0);

    } catch (error) {
        console.error('❌ Error seeding database:', error.message);
        process.exit(1);
    }
}

// Run the seed function
seedDatabase();
