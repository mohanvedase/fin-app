import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function Goals({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  const scrollViewRef = useRef<ScrollView>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Separate states for distinct inputs
  const [goals, setGoals] = useState({
    goal1: '',
    goal2: '',
    goal3: '',
  });
  const [obstacle, setObstacle] = useState('');

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    let isMounted = true;

    const loadFormData = async () => {
      if (!user?.email) return;

      try {
        setIsLoading(true);
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (isMounted && data) {
          // 1. Map Obstacles
          // Backend uses 'obstacles', fallback to empty string
          setObstacle(data.obstacles || '');

          // 2. Parse Goals (Handle JSON string or plain string)
          let parsedGoals: string[] = [];
          if (data.goals) {
            try {
              // Try parsing as JSON array ["Goal A", "Goal B"]
              parsedGoals = data.goals.trim().startsWith('[') 
                ? JSON.parse(data.goals) 
                : [data.goals]; // Handle legacy plain text
            } catch (e) {
              console.log("Goals parsing error, treating as string:", e);
              parsedGoals = [data.goals];
            }
          }

          setGoals({
            goal1: parsedGoals[0] || '',
            goal2: parsedGoals[1] || '',
            goal3: parsedGoals[2] || '',
          });
        }
      } catch (error) {
        console.error('Error loading form data:', error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadFormData();
    return () => { isMounted = false; };
  }, [user?.email]);

  // --- HANDLE INPUT ---
  const handleGoalChange = (key: string, value: string) => {
    setGoals(prev => ({ ...prev, [key]: value }));
  };

  // --- SAVE DATA (POST) ---
  const handleNext = async () => {
    if (!user?.email) return;

    try {
      setIsLoading(true);

      // 1. Clean and pack the goals into a list
      const goalsList = [goals.goal1, goals.goal2, goals.goal3]
        .map(g => g.trim())
        .filter(g => g !== '');

      // 2. Send to backend
      console.log("Saving Goals:", goalsList);
      
      await intakeFormApi.saveTrainingPreferences(user.email.toLowerCase(), {
        goals: JSON.stringify(goalsList), // Sends: '["Muscle Gain","Fat Loss"]'
        obstacles: obstacle.trim(),
      });

      // 3. Navigate
      navigation.navigate('OtherExercise', {
        ...previousParams,
        goals: goalsList,
        obstacle: obstacle,
      });

    } catch (error) {
      console.error('Error saving goals:', error);
      Alert.alert('Error', 'Failed to save goals. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFocus = (inputName: string) => {
    setTimeout(() => {
      if (scrollViewRef.current && (inputName === 'obstacle' || inputName === 'goal3')) {
        scrollViewRef.current.scrollToEnd({ animated: true });
      }
    }, 100);
  };

  if (isLoading) {
    return (
      <BackgroundWrapper>
        <ProgressBar progress={0.3} barHeight={8} style={{}} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </BackgroundWrapper>
    );
  }

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.3} barHeight={8} style={{}} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 20}>
        
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}>
          
          <View style={styles.contentContainer}>
            <Text style={styles.mainTitle}>What are your top 3 Goals?</Text>

            <View style={styles.goalsContainer}>
              <TextInput
                style={styles.input}
                value={goals.goal1}
                onChangeText={(text) => handleGoalChange('goal1', text)}
                placeholder="Goal 1"
                placeholderTextColor="#8496A6"
                onFocus={() => handleFocus('goal1')}
              />
              <TextInput
                style={styles.input}
                value={goals.goal2}
                onChangeText={(text) => handleGoalChange('goal2', text)}
                placeholder="Goal 2"
                placeholderTextColor="#8496A6"
                onFocus={() => handleFocus('goal2')}
              />
              <TextInput
                style={styles.input}
                value={goals.goal3}
                onChangeText={(text) => handleGoalChange('goal3', text)}
                placeholder="Goal 3"
                placeholderTextColor="#8496A6"
                onFocus={() => handleFocus('goal3')}
              />
            </View>

            <Text style={styles.obstacleTitle}>What is your number one obstacle?</Text>

            <TextInput
              style={styles.input}
              value={obstacle}
              onChangeText={setObstacle}
              multiline
              placeholder="E.g., Lack of time, consistency..."
              placeholderTextColor="#8496A6"
              onFocus={() => handleFocus('obstacle')}
            />

            <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.nextButtonText}>&gt;</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.07,
    marginTop: screenHeight * 0.1,
    paddingBottom: screenHeight * 0.1,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.06,
    fontWeight: '700',
    marginBottom: screenHeight * 0.05,
  },
  goalsContainer: {
    marginBottom: screenHeight * 0.06,
  },
  obstacleTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.045,
    fontWeight: '600',
    marginBottom: screenHeight * 0.02,
  },
  input: {
    width: '100%',
    borderBottomWidth: 0.5,
    borderBottomColor: '#BFC9D1',
    color: '#FFFFFF',
    fontSize: screenWidth * 0.04,
    paddingVertical: 12,
    marginBottom: screenHeight * 0.025,
  },
  nextButton: {
    backgroundColor: '#C7312B',
    minWidth: screenWidth * 0.25,
    height: screenHeight * 0.055,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: screenHeight * 0.06,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '800',
    fontFamily: 'Texta',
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