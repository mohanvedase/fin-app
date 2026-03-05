import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function Greetings() {
  const navigation = useNavigation<any>();

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.04} barHeight={8} style={{}} />
      <View style={styles.contentContainer}>
        <Text style={styles.mainTitle}>Let's personalize {'\n'} your plan.</Text>
        <Text style={styles.subtitle}>Fill this quick form to get started.</Text>
        <TouchableOpacity
          style={styles.startButton}
          onPress={() => navigation.navigate('MeasurementChoice')}>
          <Text style={styles.startButtonText}>Start</Text>
        </TouchableOpacity>
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: -screenHeight * 0.1 },
  mainTitle: { color: '#FFFFFF', textAlign: 'center', fontSize: screenWidth * 0.09, fontWeight: '800', marginBottom: 20 },
  subtitle: { color: '#FFFFFF', textAlign: 'center', fontSize: screenWidth * 0.044, marginBottom: 60 },
  startButton: { backgroundColor: '#C7312B', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 9 },
  startButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
});