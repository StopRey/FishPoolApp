import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { getAllReadings } from '../services/Database';

interface Reading {
  id: number;
  temperature: number;
  ph: number;
  oxygen: number;
  timestamp: number;
  is_synced: number;
}

const LogScreen: React.FC = () => {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadReadings = useCallback(async () => {
    try {
      const data = await getAllReadings();
      setReadings(data);
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading readings:', error);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadReadings();
    setRefreshing(false);
  }, [loadReadings]);

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const renderReadingItem = ({ item }: { item: Reading }) => {
    return (
      <View style={styles.readingItem}>
        <View style={styles.readingHeader}>
          <Text style={styles.readingId}>#{item.id}</Text>
          <View
            style={[
              styles.syncBadge,
              { backgroundColor: item.is_synced ? '#4CAF50' : '#FF9800' },
            ]}
          >
            <Text style={styles.syncBadgeText}>
              {item.is_synced ? 'Synced' : 'Pending'}
            </Text>
          </View>
        </View>
        <Text style={styles.timestamp}>{formatTimestamp(item.timestamp)}</Text>
        <View style={styles.readingData}>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>Temperature</Text>
            <Text style={styles.dataValue}>
              {item.temperature.toFixed(2)}°C
            </Text>
          </View>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>pH</Text>
            <Text style={styles.dataValue}>{item.ph.toFixed(2)}</Text>
          </View>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>Oxygen</Text>
            <Text style={styles.dataValue}>
              {item.oxygen.toFixed(2)} mg/L
            </Text>
          </View>
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading readings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Historical Readings</Text>
        <Text style={styles.headerSubtitle}>
          {readings.length} {readings.length === 1 ? 'reading' : 'readings'}
        </Text>
      </View>
      {readings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No readings found</Text>
          <Text style={styles.emptySubtext}>
            Sensor data will appear here once collected
          </Text>
        </View>
      ) : (
        <FlatList
          data={readings}
          renderItem={renderReadingItem}
          keyExtractor={(item) => item.id.toString()}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: 20,
    paddingTop: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#E3F2FD',
  },
  listContent: {
    padding: 10,
  },
  readingItem: {
    backgroundColor: '#fff',
    marginBottom: 10,
    padding: 15,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  readingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  readingId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  syncBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  syncBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
  },
  readingData: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  dataItem: {
    alignItems: 'center',
  },
  dataLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  dataValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});

export default LogScreen;

