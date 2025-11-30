import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'react-native';
import HomeScreen from './screens/HomeScreen';
import LogScreen from './screens/LogScreen.tsx';

export type RootStackParamList = {
  Home: undefined;
  Logs: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

const App: React.FC = () => {
  return (
    <NavigationContainer>
      <StatusBar barStyle="dark-content" backgroundColor="#2196F3" />
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: {
            backgroundColor: '#2196F3',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            title: 'Fish Pool Monitoring',
          }}
        />
        <Stack.Screen
          name="Logs"
          component={LogScreen}
          options={{
            title: 'Historical Readings',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;
