import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Dimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import NetInfo from '@react-native-community/netinfo';
import { initDB, insertReading, getLastReadings } from '../services/Database';
import { syncToCloud } from '../services/SyncService.js';
import { calculatePoolState } from '../utils/poolLogic';
import { RootStackParamList } from '../App';

const SCREEN_WIDTH = Dimensions.get('window').width;
// API URL - використовуйте IP з WiFi адаптера (не Radmin VPN!)
// WiFi IP: 10.144.162.78 (локальна мережа)
// Radmin VPN IP: 26.104.191.206 (VPN мережа - не підходить для локального пристрою)
const API_URL = 'http://10.144.162.78:3001/sensors';
const POLL_INTERVAL = 5000; // 5 seconds

interface SensorData {
  temperature: number;
  ph: number;
  oxygen: number;
  timestamp: number;
}

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Home'>;

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const [sensorData, setSensorData] = useState<SensorData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnlineState] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('Not synced');
  const [error, setError] = useState<string | null>(null);
  const [poolState, setPoolState] = useState({
    heater: false,
    pump: false,
    aerator: false,
    aeratorIntensity: 0,
  });
  const [manualOverrides, setManualOverrides] = useState({
    heater: undefined as boolean | undefined,
    pump: undefined as boolean | undefined,
    aerator: undefined as boolean | undefined,
  });
  const [temperatureHistory, setTemperatureHistory] = useState<number[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Initialize database
  useEffect(() => {
    const initialize = async () => {
      try {
        await initDB();
        // Load last readings for chart
        const lastReadings = await getLastReadings(20);
        if (lastReadings.length > 0) {
          setTemperatureHistory(
            lastReadings.map((r) => r.temperature).slice(-20)
          );
        }
      } catch (error) {
        console.error('Failed to initialize database:', error);
        Alert.alert('Error', 'Failed to initialize database');
      }
    };
    initialize();
  }, []);

  // Monitor network status
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnlineState(state.isConnected ?? false);
    });

    // Initial check
    NetInfo.fetch().then((state) => {
      setIsOnlineState(state.isConnected ?? false);
    });

    return () => unsubscribe();
  }, []);

  // Fetch sensor data
  const fetchSensorData = useCallback(async () => {
    try {
      setError(null);
      console.log('Fetching from:', API_URL);
      
      // Add timeout to fetch
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      const response = await fetch(API_URL, {
        signal: controller.signal,
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data: SensorData = await response.json();
      console.log('Received sensor data:', data);
      
      setSensorData(data);

      // Save to local database
      await insertReading(
        data.temperature,
        data.ph,
        data.oxygen,
        data.timestamp
      );

      // Update temperature history for chart
      setTemperatureHistory((prev) => {
        const newHistory = [...prev, data.temperature];
        return newHistory.slice(-20); // Keep last 20 readings
      });

      // Calculate pool state
      const newPoolState = calculatePoolState(
        data.temperature,
        data.ph,
        data.oxygen,
        manualOverrides
      );
      setPoolState(newPoolState as { heater: boolean; pump: boolean; aerator: boolean; aeratorIntensity: number });

      setIsLoading(false);
    } catch (error: any) {
      console.error('Error fetching sensor data:', error);
      const errorMessage = error.name === 'AbortError' 
        ? 'Connection timeout. Check if server is running.'
        : error.message || 'Failed to fetch sensor data';
      setError(`Cannot connect to server: ${errorMessage}\nURL: ${API_URL}\n\nMake sure:\n1. Backend server is running (cd server && npm start)\n2. Correct IP address for your device`);
      setIsLoading(false);
    }
  }, [manualOverrides]);

  // Auto-fetch sensor data
  useEffect(() => {
    fetchSensorData();
    const interval = setInterval(fetchSensorData, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchSensorData]);

  // Auto-sync to cloud
  useEffect(() => {
    const syncInterval = setInterval(async () => {
      if (isOnline) {
        const result = await syncToCloud();
        if (result.success) {
          setSyncStatus(
            result.syncedCount > 0
              ? `Synced ${result.syncedCount} readings`
              : 'Up to date'
          );
        } else {
          setSyncStatus('Sync failed');
        }
      } else {
        setSyncStatus('Offline');
      }
    }, 30000); // Sync every 30 seconds

    return () => clearInterval(syncInterval);
  }, []);

  // Manual sync
  const handleManualSync = async () => {
    setSyncStatus('Syncing...');
    const result = await syncToCloud();
    if (result.success) {
      setSyncStatus(
        result.syncedCount > 0
          ? `Synced ${result.syncedCount} readings`
          : 'Up to date'
      );
      Alert.alert('Success', `Sync completed. ${result.syncedCount} readings synced.`);
    } else {
      setSyncStatus('Sync failed');
      Alert.alert('Error', result.error || 'Failed to sync');
    }
  };

  // Handle manual override changes
  const handleOverrideChange = (
    control: 'heater' | 'pump' | 'aerator',
    value: boolean
  ) => {
    const newOverrides = {
      ...manualOverrides,
      [control]: value ? value : undefined,
    };
    setManualOverrides(newOverrides);

    // Recalculate pool state with new overrides
    if (sensorData) {
      const newPoolState = calculatePoolState(
        sensorData.temperature,
        sensorData.ph,
        sensorData.oxygen,
        newOverrides
      );
      setPoolState(newPoolState as { heater: boolean; pump: boolean; aerator: boolean; aeratorIntensity: number });
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSensorData();
    await syncToCloud();
    setRefreshing(false);
  }, [fetchSensorData]);

  const chartData = {
    labels: temperatureHistory.map((_, i) => ''),
    datasets: [
      {
        data: temperatureHistory.length > 0 ? temperatureHistory : [0],
        color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
        strokeWidth: 2,
      },
    ],
  };

  if (isLoading && !sensorData) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading sensor data...</Text>
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => {
                setIsLoading(true);
                fetchSensorData();
              }}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Error Message */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setIsLoading(true);
              setError(null);
              fetchSensorData();
            }}
          >
            <Text style={styles.retryButtonText}>Retry Connection</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Status Panel */}
      <View style={styles.statusPanel}>
        <Text style={styles.sectionTitle}>Status</Text>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Connection:</Text>
          <Text
            style={[
              styles.statusValue,
              { color: isOnline ? '#4CAF50' : '#F44336' },
            ]}
          >
            {isOnline ? 'Online' : 'Offline'}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Sync Status:</Text>
          <Text style={styles.statusValue}>{syncStatus}</Text>
        </View>
        <TouchableOpacity style={styles.syncButton} onPress={handleManualSync}>
          <Text style={styles.syncButtonText}>🔄 Manual Sync</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.logsButton}
          onPress={() => navigation.navigate('Logs')}
        >
          <Text style={styles.logsButtonText}>📊 View Historical Logs</Text>
        </TouchableOpacity>
      </View>

      {/* Real-time Data */}
      <View style={styles.dataPanel}>
        <Text style={styles.sectionTitle}>Real-time Sensor Data</Text>
        {sensorData && (
          <>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Temperature:</Text>
              <Text style={styles.dataValue}>
                {sensorData.temperature.toFixed(2)}°C
              </Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>pH:</Text>
              <Text style={styles.dataValue}>
                {sensorData.ph.toFixed(2)}
              </Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>Oxygen:</Text>
              <Text style={styles.dataValue}>
                {sensorData.oxygen.toFixed(2)} mg/L
              </Text>
            </View>
          </>
        )}
      </View>

      {/* Temperature Chart */}
      {temperatureHistory.length > 0 && (
        <View style={styles.chartPanel}>
          <Text style={styles.sectionTitle}>Temperature Trend</Text>
          <LineChart
            data={chartData}
            width={SCREEN_WIDTH - 40}
            height={220}
            chartConfig={{
              backgroundColor: '#ffffff',
              backgroundGradientFrom: '#ffffff',
              backgroundGradientTo: '#ffffff',
              decimalPlaces: 1,
              color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
              labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
              style: {
                borderRadius: 16,
              },
              propsForDots: {
                r: '4',
                strokeWidth: '2',
                stroke: '#2196F3',
              },
            }}
            bezier
            style={styles.chart}
            withInnerLines={true}
            withOuterLines={true}
            withVerticalLabels={true}
            withHorizontalLabels={true}
          />
        </View>
      )}

      {/* Control Panel */}
      <View style={styles.controlPanel}>
        <Text style={styles.sectionTitle}>Control Panel</Text>

        {/* Heater Control */}
        <View style={styles.controlRow}>
          <View style={styles.controlInfo}>
            <Text style={styles.controlLabel}>Heater</Text>
            <Text style={styles.controlStatus}>
              {poolState.heater ? 'ON' : 'OFF'}
            </Text>
            {sensorData && sensorData.temperature < 20 && (
              <Text style={styles.autoStatus}>Auto: ON (Temp {'<'} 20°C)</Text>
            )}
          </View>
          <Switch
            value={poolState.heater}
            onValueChange={(value) => handleOverrideChange('heater', value)}
            trackColor={{ false: '#767577', true: '#81C784' }}
            thumbColor={poolState.heater ? '#4CAF50' : '#f4f3f4'}
          />
        </View>

        {/* Chemical Pump Control */}
        <View style={styles.controlRow}>
          <View style={styles.controlInfo}>
            <Text style={styles.controlLabel}>Chemical Pump</Text>
            <Text style={styles.controlStatus}>
              {poolState.pump ? 'ON' : 'OFF'}
            </Text>
            {sensorData && sensorData.ph < 7.0 && (
              <Text style={styles.autoStatus}>Auto: ON (pH {'<'} 7.0)</Text>
            )}
          </View>
          <Switch
            value={poolState.pump}
            onValueChange={(value) => handleOverrideChange('pump', value)}
            trackColor={{ false: '#767577', true: '#81C784' }}
            thumbColor={poolState.pump ? '#4CAF50' : '#f4f3f4'}
          />
        </View>

        {/* Aerator Control */}
        <View style={styles.controlRow}>
          <View style={styles.controlInfo}>
            <Text style={styles.controlLabel}>Aerator</Text>
            <Text style={styles.controlStatus}>
              {poolState.aerator ? 'ON' : 'OFF'}
            </Text>
            {poolState.aerator && (
              <Text style={styles.autoStatus}>
                Intensity: {poolState.aeratorIntensity}%
              </Text>
            )}
            {sensorData && sensorData.oxygen < 5 && (
              <Text style={styles.autoStatus}>
                Auto: MAX (O2 {'<'} 5 mg/L)
              </Text>
            )}
          </View>
          <Switch
            value={poolState.aerator}
            onValueChange={(value) => handleOverrideChange('aerator', value)}
            trackColor={{ false: '#767577', true: '#81C784' }}
            thumbColor={poolState.aerator ? '#4CAF50' : '#f4f3f4'}
          />
        </View>
      </View>
    </ScrollView>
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
  statusPanel: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  dataPanel: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  chartPanel: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  controlPanel: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 5,
  },
  statusLabel: {
    fontSize: 14,
    color: '#666',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  syncButton: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#2196F3',
    borderRadius: 5,
    alignItems: 'center',
  },
  syncButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  logsButton: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#4CAF50',
    borderRadius: 5,
    alignItems: 'center',
  },
  logsButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 8,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  dataLabel: {
    fontSize: 16,
    color: '#666',
  },
  dataValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  controlInfo: {
    flex: 1,
  },
  controlLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  controlStatus: {
    fontSize: 14,
    color: '#666',
    marginBottom: 3,
  },
  autoStatus: {
    fontSize: 12,
    color: '#2196F3',
    fontStyle: 'italic',
  },
  errorContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F44336',
    maxWidth: '90%',
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 10,
  },
  retryButton: {
    backgroundColor: '#F44336',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HomeScreen;

