import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Dimensions, 
  Alert,
  ActivityIndicator 
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function TrainingFrequency({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  const [frequency, setFrequency] = useState(3);
  const [isLoading, setIsLoading] = useState(true);

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    let isMounted = true;

    const loadFormData = async () => {
      if (!user?.email) return;

      try {
        setIsLoading(true);
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (isMounted && data) {
          const savedFreq = data.training_frequency ? parseInt(data.training_frequency, 10) : 3;
          setFrequency(savedFreq >= 1 && savedFreq <= 7 ? savedFreq : 3);
        }
      } catch (error: any) {
        console.error('Error loading form data:', error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadFormData();
    return () => { isMounted = false; };
  }, [user?.email]);

  // --- SAVE DATA (POST) ---
  const handleNext = async () => {
    if (!user?.email) return;

    try {
      setIsLoading(true);
      console.log("Saving Frequency:", frequency);

      await intakeFormApi.saveTrainingPreferences(user.email.toLowerCase(), {
        training_frequency: frequency.toString(),
      });

      navigation.navigate('Occupation', {
        ...previousParams,
        trainingFrequency: frequency,
      });
      
    } catch (error) {
      console.error('Error saving frequency:', error);
      Alert.alert('Save Error', 'Please check your internet and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleIncrement = () => {
    if (frequency < 7) setFrequency(prev => prev + 1);
  };

  const handleDecrement = () => {
    if (frequency > 1) setFrequency(prev => prev - 1);
  };

  if (isLoading) {
    return (
      <BackgroundWrapper>
        {/* ✅ FIXED: Added style={{}} */}
        <ProgressBar progress={0.42} barHeight={8} style={{}} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </BackgroundWrapper>
    );
  }

  return (
    <BackgroundWrapper>
      {/* ✅ FIXED: Added style={{}} */}
      <ProgressBar progress={0.42} barHeight={8} style={{}} />
      <View style={styles.contentContainer}>
        <Text style={styles.mainTitle}>
          How often in a week would you be prepared to train for maximal results?
        </Text>

        <Text style={styles.subtitle}>
          (A higher weekly training frequency means less time spent in the gym per session)
        </Text>

        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={[styles.counterButton, frequency <= 1 && styles.disabledButton]}
            onPress={handleDecrement}
            disabled={frequency <= 1}>
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>

          <Text style={styles.counterValue}>{frequency}</Text>

          <TouchableOpacity
            style={[styles.counterButton, frequency >= 7 && styles.disabledButton]}
            onPress={handleIncrement}
            disabled={frequency >= 7}>
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.buttonWrapper}>
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>&gt;</Text>
          </TouchableOpacity>
        </View>
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.07,
    marginTop: screenHeight * 0.2,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.06,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: screenHeight * 0.02,
    lineHeight: screenWidth * 0.08,
  },
  subtitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.038,
    opacity: 0.8,
    textAlign: 'center',
    marginBottom: screenHeight * 0.08,
  },
  counterContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    padding: screenWidth * 0.02,
    width: screenWidth * 0.7,
    alignSelf: 'center',
  },
  counterButton: {
    width: screenWidth * 0.12,
    height: screenWidth * 0.12,
    borderRadius: screenWidth * 0.06,
    backgroundColor: '#D9D9D9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.3, 
  },
  counterButtonText: {
    color: 'Black',
    fontSize: screenWidth * 0.08,
    fontWeight: '600',
  },
  counterValue: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.1,
    fontWeight: '600',
    paddingHorizontal: screenWidth * 0.1,
  },
  buttonWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: screenHeight * 0.05,
  },
  nextButton: {
    backgroundColor: '#C7312B',
    minWidth: screenWidth * 0.25,
    height: screenHeight * 0.055,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: screenHeight * 0.15,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '800',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    marginTop: 10,
    fontSize: 16,
  },
});