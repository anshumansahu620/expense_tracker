import mongoose from 'mongoose';

const dbHeartbeat = () => {
    setInterval(async () => {
        try {
            await mongoose.connection.db.admin().ping();

            console.log('MongoDB heartbeat successful');
        } catch (error) {
            console.error('MongoDB heartbeat failed:', error.message);
        }
    }, 60*60*1000); // Every 1 hour
};

export default dbHeartbeat;