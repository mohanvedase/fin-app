import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';

// --- 1. EXISTING SCREENS ---
import LandingScreen from '../screens/LandingScreen';
import HomeScreen from '../screens/HomeScreen';
import ReportsScreen from '../screens/ReportScreen';
import NutritionScreen from '../screens/NutritionScreen';
import CommentScreen from '../screens/CommentScreen';
import SlackDMScreen from '../screens/SlackDMScreen';
import SlackChannelScreen from '../screens/SlackChannelScreen';
import WorkoutScreen from '../screens/WorkoutScreen';
import StepsScreen from '../screens/StepScreen';
import WarmupScreen from '../screens/Warmup';
import ExerciseScreen from '../screens/Exercise';
import CronoScreen from '../screens/CronoScreen';

// --- 2. ADD THESE MISSING IMPORTS (Update paths if needed) ---
import Greetings from '../screens/FormScreens/Greetings';
import Address from '../screens/Address'; // Check your filename
import Payment from '../screens/PaymentScreen';
import StrengthChoice from '../screens/FormScreens/StrengthChoice';
import Strength2 from '../screens/FormScreens/Strength2';
import Goals from '../screens/FormScreens/Goals';
import Genetics from '../screens/FormScreens/Genetics';
import CurrentProgram from '../screens/FormScreens/CurrentProgram'; // If you have this
import TrainingTime from '../screens/FormScreens/TrainingTime'; // If you have this

const Stack = createNativeStackNavigator();

function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false }}>
        
        {/* Auth & Main */}
        <Stack.Screen name="Login" component={LandingScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        
        {/* Features */}
        <Stack.Screen name="Reports" component={ReportsScreen} />
        <Stack.Screen name="Nutrition" component={NutritionScreen} />
        <Stack.Screen name="CommentScreen" component={CommentScreen} />
        <Stack.Screen name="Workout" component={WorkoutScreen} />
        <Stack.Screen name="Steps" component={StepsScreen} />
        <Stack.Screen name="Warmup" component={WarmupScreen} />
        <Stack.Screen name="Exercise" component={ExerciseScreen} />
        <Stack.Screen name="CronoScreen" component={CronoScreen} />
        <Stack.Screen name="SlackChannelScreen" component={SlackChannelScreen} />
        <Stack.Screen name="SlackDMScreen" component={SlackDMScreen} />

        {/* --- 3. REGISTER THE MISSING FORM SCREENS HERE --- */}
        <Stack.Screen name="Greetings" component={Greetings} />
        <Stack.Screen name="Address" component={Address} />
        <Stack.Screen name="Payment" component={Payment} />
        <Stack.Screen name="StrengthChoice" component={StrengthChoice} />
        <Stack.Screen name="Strength2" component={Strength2} />
        <Stack.Screen name="Goals" component={Goals} />
        <Stack.Screen name="Genetics" component={Genetics} />
        <Stack.Screen name="CurrentProgram" component={CurrentProgram} />
        <Stack.Screen name="TrainingTime" component={TrainingTime} />
        

      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default AppNavigator;