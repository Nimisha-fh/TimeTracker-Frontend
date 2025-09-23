import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import { Icon } from '@rneui/themed';
import { useAxios } from '@/providers/AxiosProvider';

interface NetworkTestProps {
  onClose: () => void;
}

const NetworkTest: React.FC<NetworkTestProps> = ({ onClose }) => {
  const { axiosInstance } = useAxios();
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const addResult = (result: string) => {
    setTestResults(prev => [...prev, `${new Date().toLocaleTimeString()}: ${result}`]);
  };

  const runNetworkTests = async () => {
    setIsRunning(true);
    setTestResults([]);
    
    try {
      // Test 1: Check base URL
      addResult(`Base URL: ${axiosInstance.defaults.baseURL}`);
      
      // Test 2: Health check
      addResult('Testing health endpoint...');
      try {
        const healthResponse = await axiosInstance.get('/health');
        addResult(`✅ Health check: ${healthResponse.status} - ${healthResponse.data?.message || 'OK'}`);
      } catch (error: any) {
        addResult(`❌ Health check failed: ${error.message}`);
        if (error.code) addResult(`Error code: ${error.code}`);
        if (error.response?.status) addResult(`HTTP status: ${error.response.status}`);
      }

      // Test 3: Auth endpoint (should fail with 400/401, not network error)
      addResult('Testing auth endpoint...');
      try {
        const authResponse = await axiosInstance.post('/auth/login', {
          username: 'test',
          password: 'test'
        });
        addResult(`✅ Auth endpoint: ${authResponse.status}`);
      } catch (error: any) {
        if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
          addResult(`❌ Network error on auth: ${error.message}`);
        } else if (error.response?.status) {
          addResult(`✅ Auth endpoint reachable: ${error.response.status} (expected error)`);
        } else {
          addResult(`❌ Auth endpoint error: ${error.message}`);
        }
      }

      // Test 4: Check headers
      addResult(`Request headers: ${JSON.stringify(axiosInstance.defaults.headers)}`);
      
      // Test 5: Timeout test
      addResult('Testing timeout...');
      const timeoutTest = axiosInstance.create({
        timeout: 5000
      });
      
      try {
        await timeoutTest.get('/health');
        addResult('✅ Timeout test passed');
      } catch (error: any) {
        if (error.code === 'ECONNABORTED') {
          addResult('❌ Request timed out');
        } else {
          addResult(`Timeout test result: ${error.message}`);
        }
      }

    } catch (error: any) {
      addResult(`❌ Test suite error: ${error.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Network Diagnostic</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Icon name="close" size={24} color="#fff" />
        </TouchableOpacity>
      </View>
      
      <View style={styles.content}>
        <TouchableOpacity 
          style={[styles.testButton, isRunning && styles.testButtonDisabled]} 
          onPress={runNetworkTests}
          disabled={isRunning}
        >
          <Icon name="wifi" size={20} color="#fff" />
          <Text style={styles.testButtonText}>
            {isRunning ? 'Running Tests...' : 'Run Network Tests'}
          </Text>
        </TouchableOpacity>

        <ScrollView style={styles.resultsContainer}>
          {testResults.map((result, index) => (
            <Text key={index} style={styles.resultText}>
              {result}
            </Text>
          ))}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.9)',
    zIndex: 1000,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 50,
    backgroundColor: '#333',
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 5,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  testButtonDisabled: {
    backgroundColor: '#666',
  },
  testButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  resultsContainer: {
    flex: 1,
    backgroundColor: '#000',
    borderRadius: 8,
    padding: 15,
  },
  resultText: {
    color: '#00ff00',
    fontSize: 12,
    fontFamily: 'monospace',
    marginBottom: 5,
    lineHeight: 16,
  },
});

export default NetworkTest;
