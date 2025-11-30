import SQLite from 'react-native-sqlite-storage';

// Enable promise mode
SQLite.DEBUG(true);
SQLite.enablePromise(true);

const DATABASE_NAME = 'fishpool.db';

let db = null;

/**
 * Initialize the database
 */
export const initDB = async () => {
  try {
    db = await SQLite.openDatabase({
      name: DATABASE_NAME,
      location: 'default', // Important for Android
    });

    // Create readings table if it doesn't exist
    await db.executeSql(`
      CREATE TABLE IF NOT EXISTS readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temperature REAL NOT NULL,
        ph REAL NOT NULL,
        oxygen REAL NOT NULL,
        timestamp INTEGER NOT NULL,
        is_synced INTEGER DEFAULT 0
      )
    `);

    console.log('✅ Database initialized successfully');
    return db;
  } catch (error) {
    console.error('❌ Database initialization error:', error);
    throw error;
  }
};

/**
 * Insert a new reading into the database
 * @param {number} temperature - Temperature value
 * @param {number} ph - pH value
 * @param {number} oxygen - Oxygen value
 * @param {number} timestamp - Timestamp
 * @returns {Promise<number>} - The inserted row ID
 */
export const insertReading = async (temperature, ph, oxygen, timestamp) => {
  try {
    if (!db) {
      await initDB();
    }

    const [results] = await db.executeSql(
      `INSERT INTO readings (temperature, ph, oxygen, timestamp, is_synced)
       VALUES (?, ?, ?, ?, 0)`,
      [temperature, ph, oxygen, timestamp]
    );

    const insertId = results.insertId;
    console.log(`✅ Reading inserted with ID: ${insertId}`);
    return insertId;
  } catch (error) {
    console.error('❌ Error inserting reading:', error);
    throw error;
  }
};

/**
 * Get all unsynced readings
 * @returns {Promise<Array>} - Array of unsynced readings
 */
export const getUnsyncedReadings = async () => {
  try {
    if (!db) {
      await initDB();
    }

    const [results] = await db.executeSql(
      `SELECT * FROM readings WHERE is_synced = 0 ORDER BY timestamp ASC`
    );

    const readings = [];
    for (let i = 0; i < results.rows.length; i++) {
      readings.push(results.rows.item(i));
    }

    return readings;
  } catch (error) {
    console.error('❌ Error getting unsynced readings:', error);
    throw error;
  }
};

/**
 * Mark readings as synced
 * @param {Array<number>} ids - Array of reading IDs to mark as synced
 */
export const markAsSynced = async (ids) => {
  try {
    if (!db) {
      await initDB();
    }

    if (ids.length === 0) {
      return;
    }

    const placeholders = ids.map(() => '?').join(',');
    await db.executeSql(
      `UPDATE readings SET is_synced = 1 WHERE id IN (${placeholders})`,
      ids
    );

    console.log(`✅ Marked ${ids.length} readings as synced`);
  } catch (error) {
    console.error('❌ Error marking readings as synced:', error);
    throw error;
  }
};

/**
 * Get last N readings from the database
 * @param {number} limit - Number of readings to retrieve (default: 50)
 * @returns {Promise<Array>} - Array of readings
 */
export const getLastReadings = async (limit = 50) => {
  try {
    if (!db) {
      await initDB();
    }

    const [results] = await db.executeSql(
      `SELECT * FROM readings ORDER BY timestamp DESC LIMIT ?`,
      [limit]
    );

    const readings = [];
    for (let i = 0; i < results.rows.length; i++) {
      readings.push(results.rows.item(i));
    }

    return readings.reverse(); // Return in chronological order
  } catch (error) {
    console.error('❌ Error getting last readings:', error);
    throw error;
  }
};

/**
 * Get all readings (for LogScreen)
 * @returns {Promise<Array>} - Array of all readings
 */
export const getAllReadings = async () => {
  try {
    if (!db) {
      await initDB();
    }

    const [results] = await db.executeSql(
      `SELECT * FROM readings ORDER BY timestamp DESC`
    );

    const readings = [];
    for (let i = 0; i < results.rows.length; i++) {
      readings.push(results.rows.item(i));
    }

    return readings;
  } catch (error) {
    console.error('❌ Error getting all readings:', error);
    throw error;
  }
};

/**
 * Close the database connection
 */
export const closeDB = async () => {
  try {
    if (db) {
      await db.close();
      db = null;
      console.log('✅ Database closed');
    }
  } catch (error) {
    console.error('❌ Error closing database:', error);
    throw error;
  }
};

