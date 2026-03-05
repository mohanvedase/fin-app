import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { intakeFormApi, userApi } from '../api/client';

// --- Screen Imports ---
import LandingScreen from '../screens/LandingScreen';
import LoginScreen from '../screens/LoginScreen'; 
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import WorkoutScreen from '../screens/WorkoutScreen';
import PaymentScreen from '../screens/PaymentScreen';
import WeeklyCheckInForm from '../screens/WeeklyForm';
import ReportScreen from '../screens/ReportScreen';
import NutritionScreen from '../screens/NutritionScreen';
import SlackDMScreen from '../screens/SlackDMScreen';
import SlackChannelScreen from '../screens/SlackChannelScreen';
import StepScreen from '../screens/StepScreen';
import ProgressScreen from '../screens/ProgressScreen';
import AddressScreen from '../screens/Address';
import ExerciseScreen from '../screens/Exercise';
import WarmupScreen from '../screens/Warmup';
import WeightScreen from '../screens/WeightScreen';
import MoodScreen from '../screens/MoodScreen';
import SleepScreen from '../screens/SleepScreen';
import CommentScreen from '../screens/CommentScreen';

// ✅ 1. ADD THIS IMPORT
import CronoScreen from '../screens/CronoScreen'; 

// --- Form Flow Imports ---
import Greetings from '../screens/FormScreens/Greetings';
import MeasurementChoice from '../screens/FormScreens/MeasurementChoice';
import WeightHeightScreen from '../screens/FormScreens/WeightHeightScreen';
import StrengthChoice from '../screens/FormScreens/StrengthChoice';
import Strength1 from '../screens/FormScreens/Strength1';
import Strength2 from '../screens/FormScreens/Strength2';
import OtherExercise from '../screens/FormScreens/OtherExercise';
import Goals from '../screens/FormScreens/Goals';
import DedicationLevel from '../screens/FormScreens/DedicationLevel';
import TrainingFrequency from '../screens/FormScreens/TrainingFrequency';
import Occupation from '../screens/FormScreens/Occupation';
import TrainingTime from '../screens/FormScreens/TrainingTime';
import ActivityLevel from '../screens/FormScreens/ActivityLevel';
import StressLevel from '../screens/FormScreens/StressLevel';
import SleepForm from '../screens/FormScreens/Sleep';
import Caffeine from '../screens/FormScreens/Caffeine';
import Equipment1 from '../screens/FormScreens/Equipment1';
import Equipment2 from '../screens/FormScreens/Equipment2';
import Equipment3 from '../screens/FormScreens/Equipment3';
import Equipment4 from '../screens/FormScreens/Equipment4';
import Supplements from '../screens/FormScreens/Supplements';
import Genetics from '../screens/FormScreens/Genetics';
import CurrentProgram from '../screens/FormScreens/CurrentProgram';
import Welcome from '../screens/FormScreens/Welcome';
import UploadVideo from '../screens/FormScreens/UploadVideo';

const Stack = createNativeStackNavigator();

export default function AuthNavigator() {
  const { user } = useAuth();
  const [initialRoute, setInitialRoute] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkUserStatus = async () => {
      if (!user) {
        setInitialRoute('Landing');
        setIsLoading(false);
        return;
      }

      try {
        console.log(`[Nav] Checking status for: ${user.email}`);
        const intakeData = await intakeFormApi.getIntakeForm(user.email);
        const addressData = await userApi.getUserAddress(user.email);

        if (!intakeData || Object.keys(intakeData).length === 0) {
           setInitialRoute('Address');
        } 
        else if (intakeData.intake_form_completed) {
           setInitialRoute('Reports');
        } 
        else if (!addressData || !addressData.city || addressData.city === 'Unknown') {
           setInitialRoute('Address');
        } 
        else {
           setInitialRoute('Greetings');
        }

      } catch (error: any) {
        console.log('[Nav] Error checking status:', error);
        setInitialRoute('Address'); 
      } finally {
        setIsLoading(false);
      }
    };

    checkUserStatus();
  }, [user]);

  if (isLoading || !initialRoute) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#081A2F' }}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={{ color: '#fff', marginTop: 10 }}>Loading Profile...</Text>
      </View>
    );
  }

  return (
    <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
      {user ? (
        <>
          {/* --- LOGGED IN STACK --- */}
          <Stack.Screen name="Reports" component={ReportScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Workout" component={WorkoutScreen} />
          <Stack.Screen name="Comment" component={CommentScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="Steps" component={StepScreen} />
          <Stack.Screen name="Weight" component={WeightScreen} />
          <Stack.Screen name="Mood" component={MoodScreen} />
          <Stack.Screen name="SleepTracker" component={SleepScreen} />
          <Stack.Screen name="Nutrition" component={NutritionScreen} />
          <Stack.Screen name="WeeklyForm" component={WeeklyCheckInForm} />
          <Stack.Screen name="SlackDMScreen" component={SlackDMScreen} />
          <Stack.Screen name="SlackChannelScreen" component={SlackChannelScreen} />

          {/* ✅ 2. REGISTER SCREEN HERE */}
          <Stack.Screen name="CronoScreen" component={CronoScreen} />

          {/* Onboarding Stack */}
          <Stack.Screen name="Address" component={AddressScreen} />
          <Stack.Screen name="Payment" component={PaymentScreen} />
          <Stack.Screen name="Greetings" component={Greetings} />
          <Stack.Screen name="MeasurementChoice" component={MeasurementChoice} />
          <Stack.Screen name="WeightHeight" component={WeightHeightScreen} />
          <Stack.Screen name="StrengthChoice" component={StrengthChoice} />
          <Stack.Screen name="Strength1" component={Strength1} />
          <Stack.Screen name="Strength2" component={Strength2} />
          <Stack.Screen name="Goals" component={Goals} />
          <Stack.Screen name="OtherExercise" component={OtherExercise} />
          <Stack.Screen name="DedicationLevel" component={DedicationLevel} />
          <Stack.Screen name="TrainingFrequency" component={TrainingFrequency} />
          <Stack.Screen name="Occupation" component={Occupation} />
          <Stack.Screen name="TrainingTime" component={TrainingTime} />
          <Stack.Screen name="ActivityLevel" component={ActivityLevel as any} />
          <Stack.Screen name="StressLevel" component={StressLevel} />
          <Stack.Screen name="SleepForm" component={SleepForm} />
          <Stack.Screen name="Caffeine" component={Caffeine} />
          <Stack.Screen name="Equipment1" component={Equipment1} />
          <Stack.Screen name="Equipment2" component={Equipment2} />
          <Stack.Screen name="Equipment3" component={Equipment3} />
          <Stack.Screen name="Equipment4" component={Equipment4} />
          <Stack.Screen name="Supplements" component={Supplements} />
          <Stack.Screen name="Genetics" component={Genetics} />
          <Stack.Screen name="CurrentProgram" component={CurrentProgram} />
          <Stack.Screen name="UploadVideo" component={UploadVideo} />
          <Stack.Screen name="Welcome" component={Welcome} />

          {/* Modals */}
          <Stack.Screen name="Exercise" component={ExerciseScreen} options={{ presentation: 'transparentModal' }} />
          <Stack.Screen name="Warmup" component={WarmupScreen} options={{ presentation: 'transparentModal' }} />

          {/* Fallbacks */}
          <Stack.Screen name="Login" component={HomeScreen} />
          <Stack.Screen name="Landing" component={LandingScreen} />
        </>
      ) : (
        <>
          {/* --- LOGGED OUT STACK --- */}
          <Stack.Screen name="Landing" component={LandingScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}