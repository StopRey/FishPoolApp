import NetInfo from '@react-native-community/netinfo';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import {
  getUnsyncedReadings,
  markAsSynced,
} from './Database';

/**
 * Check if device is online
 * @returns {Promise<boolean>}
 */
export const isOnline = async () => {
  const state = await NetInfo.fetch();
  return state.isConnected;
};

/**
 * Sync unsynced readings to Firebase Firestore
 * @returns {Promise<{success: boolean, syncedCount: number, error?: string}>}
 */
export const syncToCloud = async () => {
  try {
    // Check network connectivity
    const online = await isOnline();
    if (!online) {
      console.log('⚠️ Device is offline, skipping sync');
      return { success: false, syncedCount: 0, error: 'Device is offline' };
    }

    // Get unsynced readings
    const unsyncedReadings = await getUnsyncedReadings();
    
    if (unsyncedReadings.length === 0) {
      console.log('✅ No unsynced readings to sync');
      return { success: true, syncedCount: 0 };
    }

    console.log(`📤 Syncing ${unsyncedReadings.length} readings to Firestore...`);

    // Use batch write for better performance
    const batch = writeBatch(db);
    const readingsRef = collection(db, 'pool_readings');
    const idsToMark = [];

    // Add all readings to batch
    unsyncedReadings.forEach((reading) => {
      // Create a document reference with auto-generated ID
      const docRef = doc(readingsRef);
      batch.set(docRef, {
        temperature: reading.temperature,
        ph: reading.ph,
        oxygen: reading.oxygen,
        timestamp: reading.timestamp,
        syncedAt: Date.now(),
      });
      idsToMark.push(reading.id);
    });

    // Commit batch
    await batch.commit();

    // Mark readings as synced in local database
    await markAsSynced(idsToMark);

    console.log(`✅ Successfully synced ${unsyncedReadings.length} readings`);
    return { success: true, syncedCount: unsyncedReadings.length };
  } catch (error) {
    console.error('❌ Error syncing to cloud:', error);
    return { success: false, syncedCount: 0, error: error.message };
  }
};

/**
 * Auto-sync with periodic checks
 * @param {number} intervalMs - Interval in milliseconds (default: 30000 = 30 seconds)
 * @returns {Function} - Function to stop the auto-sync
 */
export const startAutoSync = (intervalMs = 30000) => {
  console.log(`🔄 Starting auto-sync every ${intervalMs / 1000} seconds`);
  
  const syncInterval = setInterval(async () => {
    await syncToCloud();
  }, intervalMs);

  // Return stop function
  return () => {
    clearInterval(syncInterval);
    console.log('⏹️ Auto-sync stopped');
  };
};

