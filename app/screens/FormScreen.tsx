import React, { useState, useEffect, createContext, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Alert,
  ImageBackground,
  ActivityIndicator,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { createStackNavigator, StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { doc, setDoc, getDoc, DocumentData } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { NavigationProp, RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';

// --- Assets ---
const IntroRectangle = require('../assets/IntroRectangle.png');
const IntroBottom = require('../assets/IntroBottom.png');

// --- Navigation Types ---
export type RootStackParamList = {
  Intro: undefined;
  MeasurementSystem: undefined;
  HeightWeight: undefined;
  BodyFat: undefined;
  Experience: undefined;
  StrengthCongrats: { fromCongrats?: boolean };
  StrengthLevel: { fromCongrats?: boolean };
  StrengthCompetency: { fromCongrats?: boolean };
  DreamBig: { screenIndex: number };
  TopGoals: { screenIndex: number };
  ObstacleExercise: { screenIndex: number };
  DedicationLevel: { screenIndex: number };
  WeeklyFrequency: { screenIndex: number };
  Occupation: { screenIndex: number };
  DietMedical: { screenIndex: number };
  LifestyleIntro: { screenIndex: number };
  TrainingTimePreference: { screenIndex: number };
  StressLevel: { screenIndex: number };
  ActivityLevel: { screenIndex: number };
  SleepQuality: { screenIndex: number };
  CaffeineIntake: { screenIndex: number };
  MenstrualCycle: { screenIndex: number };
  Supplements: { screenIndex: number };
  Genetics: { screenIndex: number };
  EquipmentIntro: { screenIndex: number };
  SkinfoldCalipers: { screenIndex: number };
  MyoTape: { screenIndex: number };
  FitnessTech: { screenIndex: number };
  CardioEquipment: { screenIndex: number };
  EquipmentAccess: { screenIndex: number };
  EquipmentDifference: { screenIndex: number };
  CurrentProgramIntro: { screenIndex: number };
  TypicalDiet: { screenIndex: number };
  CurrentProgram: { screenIndex: number };
  StrikeAPose: { screenIndex: number };
  Welcome: undefined;
  Home: undefined;
  Reports: undefined;
};

// --- Data Types ---
interface FormData {
  email: string;
  fullName: string;
  age: string;
  height: string;
  weight: string;
  bodyFat: string;
  strengthTrainingExperience: string;
  benchPressWeight?: string;
  benchPressReps?: string;
  squatWeight?: string;
  squatReps?: string;
  chinUpWeight?: string;
  chinUpReps?: string;
  deadliftWeight?: string;
  deadliftReps?: string;
  overheadPressWeight?: string;
  overheadPressReps?: string;
  goal1: string;
  goal2: string;
  goal3: string;
  obstacle: string;
  otherExercises: string;
  dedicationLevel: string;
  weeklyFrequency: string;
  occupation: string;
  medicalConditions: string;
  specialDiet: string;
  trainingTimePreference: string;
  activityLevel: string;
  stressLevel: string;
  sleepQuality: string;
  caffeineIntake: string;
  menstrualCycle: string;
  supplements: string;
  wristCircumference: string;
  ankleCircumference: string;
  typicalDiet: string;
  currentTraining: string;
  measurementSystem: 'imperial' | 'metric' | '';
  strengthCompetency: number;
  strengthCompetencyComments: string;
  skinfoldCalipers: string;
  hasMyoTape: boolean | null;
  fitnessTech: string;
  cardioEquipment: string[];
  legCurlType: string;
  cableTowerAdjustable: string;
  equipmentDifference: string;
  currentTrainingFile?: { name: string; uri: string };
  photos: { uri: string; name: string }[];
  squatRack: boolean;
  hyperBench: boolean;
  gluteHam: boolean;
  standingCalf: boolean;
  dipBelt: boolean;
  legCurl: boolean;
  gymRings: boolean;
  trx: boolean;
  resistanceBands: boolean;
  pullUpBar: boolean;
  seatedCalf: boolean;
  cableTower: boolean;
}

// --- Equipment Mapping ---
const equipmentOptions = [
  { key: 'squatRack', label: 'Squat Rack', image: require('../assets/IntroRectangle.png') }, // Replace with correct assets
  { key: 'hyperBench', label: 'Hyper Bench', image: require('../assets/IntroRectangle.png') },
  { key: 'gluteHam', label: 'GHD', image: require('../assets/IntroRectangle.png') },
  { key: 'legCurl', label: 'Leg Curl', image: require('../assets/IntroRectangle.png') },
  { key: 'cableTower', label: 'Cable Tower', image: require('../assets/IntroRectangle.png') },
  { key: 'gymRings', label: 'Gym Rings', image: require('../assets/IntroRectangle.png') },
];

const initialFormState: FormData = {
  email: '', fullName: '', age: '', height: '', weight: '', bodyFat: '',
  strengthTrainingExperience: '', goal1: '', goal2: '', goal3: '',
  obstacle: '', otherExercises: '', dedicationLevel: '', weeklyFrequency: '1',
  occupation: '', medicalConditions: '', specialDiet: '', trainingTimePreference: '',
  activityLevel: '', stressLevel: '', sleepQuality: '', caffeineIntake: '',
  menstrualCycle: '', supplements: '', wristCircumference: '', ankleCircumference: '',
  typicalDiet: '', currentTraining: '', measurementSystem: '',
  strengthCompetency: 1, strengthCompetencyComments: '', skinfoldCalipers: '',
  hasMyoTape: null, fitnessTech: '', cardioEquipment: [], legCurlType: '',
  cableTowerAdjustable: '', equipmentDifference: '', photos: [],
  squatRack: false, hyperBench: false, gluteHam: false, standingCalf: false,
  dipBelt: false, legCurl: false, gymRings: false, trx: false,
  resistanceBands: false, pullUpBar: false, seatedCalf: false, cableTower: false,
};

// --- Context Setup ---
interface FormContextType {
  formData: FormData;
  setFormData: React.Dispatch<React.SetStateAction<FormData>>;
  hasSubmitted: boolean;
  handleSubmit: () => Promise<boolean>;
}

const FormContext = createContext<FormContextType | undefined>(undefined);
const useFormContext = () => {
  const context = useContext(FormContext);
  if (!context) throw new Error('useFormContext must be used within a FormProvider');
  return context;
};

// --- Screens ---

const IntroScreen: React.FC<{ navigation: StackNavigationProp<RootStackParamList> }> = ({ navigation }) => {
  const { isDarkMode } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: isDarkMode ? '#111827' : '#1A2330' }}>
      <View style={introStyles.content}>
        <Text style={introStyles.title}>Hey there,{'\n'}legend! 💪</Text>
        <ImageBackground source={IntroRectangle} style={introStyles.card} imageStyle={{ borderRadius: 32 }}>
          <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={introStyles.text}>Honest responses help us tailor everything just for you!</Text>
            <TouchableOpacity style={introStyles.button} onPress={() => navigation.navigate('MeasurementSystem')}>
              <Text style={introStyles.buttonText}>Dive In!</Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>
      </View>
    </SafeAreaView>
  );
};

const MeasurementSystemScreen: React.FC<{ navigation: StackNavigationProp<RootStackParamList> }> = ({ navigation }) => {
  const { setFormData } = useFormContext();
  const handleSelect = (system: 'imperial' | 'metric') => {
    setFormData((prev) => ({ ...prev, measurementSystem: system }));
    navigation.navigate('HeightWeight');
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A2330', justifyContent: 'center', alignItems: 'center' }}>
      <View style={heightWeightStyles.card}>
        <Text style={heightWeightStyles.label}>Preferred Measurement System</Text>
        <View style={{ flexDirection: 'row', gap: 20 }}>
          <TouchableOpacity style={introStyles.button} onPress={() => handleSelect('imperial')}><Text style={introStyles.buttonText}>Imperial</Text></TouchableOpacity>
          <TouchableOpacity style={introStyles.button} onPress={() => handleSelect('metric')}><Text style={introStyles.buttonText}>Metric</Text></TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const HeightWeightScreen: React.FC<{ navigation: StackNavigationProp<RootStackParamList> }> = ({ navigation }) => {
  const { formData, setFormData } = useFormContext();
  const isImperial = formData.measurementSystem === 'imperial';
  return (
    <SafeAreaView style={heightWeightStyles.container}>
      <View style={heightWeightStyles.content}>
        <View style={heightWeightStyles.card}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={heightWeightStyles.backArrow}>
            <Ionicons name="chevron-back" size={36} color="#fff" />
          </TouchableOpacity>
          <View style={heightWeightStyles.inputContainer}>
            <Text style={heightWeightStyles.label}>Height ({isImperial ? 'ft.in' : 'cm'})</Text>
            <TextInput style={heightWeightStyles.input} value={formData.height} keyboardType="numeric" onChangeText={(v) => setFormData(p => ({ ...p, height: v }))} />
            <Text style={[heightWeightStyles.label, { marginTop: 20 }]}>Weight ({isImperial ? 'lbs' : 'kgs'})</Text>
            <TextInput style={heightWeightStyles.input} value={formData.weight} keyboardType="numeric" onChangeText={(v) => setFormData(p => ({ ...p, weight: v }))} />
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('BodyFat')} style={heightWeightStyles.forwardArrow}>
            <Ionicons name="chevron-forward" size={36} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

// ... (BodyFat, Experience, Congrats screens follow similar patterns)

const DreamBigScreen: React.FC<{ navigation: StackNavigationProp<RootStackParamList>, route: RouteProp<RootStackParamList, 'DreamBig'> }> = ({ navigation, route }) => {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#081A2F' }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <Text style={{ color: '#fff', fontSize: 60, fontWeight: 'bold' }}>Dream Big!</Text>
        <TouchableOpacity onPress={() => navigation.navigate('TopGoals', { screenIndex: 10 })}>
          <Ionicons name="chevron-forward" size={60} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const StrikeAPoseScreen: React.FC<{ navigation: StackNavigationProp<RootStackParamList> }> = ({ navigation }) => {
  const { handleSubmit, setFormData, formData } = useFormContext();
  const [loading, setLoading] = useState(false);

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsMultipleSelection: true });
    if (!result.canceled) {
      const selected = result.assets.map(a => ({ uri: a.uri, name: a.fileName || 'photo.jpg' }));
      setFormData(prev => ({ ...prev, photos: selected }));
    }
  };

  const handleFinalSubmit = async () => {
    setLoading(true);
    const success = await handleSubmit();
    setLoading(false);
    if (success) Alert.alert('Success', 'Form submitted!', [{ text: 'OK', onPress: () => navigation.navigate('Welcome') }]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#081A2F', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: 24, marginBottom: 20 }}>Upload Photos</Text>
      <TouchableOpacity onPress={pickImages} style={introStyles.button}><Text style={introStyles.buttonText}>Pick Images</Text></TouchableOpacity>
      <Text style={{ color: '#fff', marginVertical: 10 }}>{formData.photos.length} selected</Text>
      <TouchableOpacity onPress={handleFinalSubmit} disabled={loading} style={[introStyles.button, { backgroundColor: '#E11D48' }]}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={introStyles.buttonText}>Submit Form</Text>}
      </TouchableOpacity>
    </SafeAreaView>
  );
};

// --- Main Navigator ---
const StackNav = createStackNavigator<RootStackParamList>();

const IntakeForm: React.FC = () => {
  const { user } = useAuth();
  const [formData, setFormData] = useState<FormData>(initialFormState);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!user?.email) return false;
    try {
      await setDoc(doc(db, 'intakeForms', user.email.toLowerCase()), { ...formData, submittedAt: new Date() });
      setHasSubmitted(true);
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  return (
    <FormContext.Provider value={{ formData, setFormData, hasSubmitted, handleSubmit }}>
      <StackNav.Navigator screenOptions={{ headerShown: false }}>
        <StackNav.Screen name="Intro" component={IntroScreen} />
        <StackNav.Screen name="MeasurementSystem" component={MeasurementSystemScreen} />
        <StackNav.Screen name="HeightWeight" component={HeightWeightScreen} />
        <StackNav.Screen name="DreamBig" component={DreamBigScreen} />
        <StackNav.Screen name="StrikeAPose" component={StrikeAPoseScreen} />
        {/* Add other screens here */}
      </StackNav.Navigator>
    </FormContext.Provider>
  );
};

// --- Styles ---
const introStyles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { color: '#FFFFFF', fontSize: 40, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  card: { padding: 20, width: '90%', alignItems: 'center' },
  text: { color: '#000', fontSize: 16, textAlign: 'center', marginBottom: 20 },
  button: { backgroundColor: '#1A2330', padding: 12, borderRadius: 25, minWidth: 150, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
});

const heightWeightStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1A2330' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { width: '90%', backgroundColor: '#081A2FCC', borderRadius: 40, padding: 40, alignItems: 'center', position: 'relative' },
  inputContainer: { width: '100%', alignItems: 'center' },
  label: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  input: { backgroundColor: '#e5e7eb', borderRadius: 10, width: '100%', height: 45, textAlign: 'center', fontSize: 18 },
  backArrow: { position: 'absolute', left: 10, top: '50%' },
  forwardArrow: { position: 'absolute', right: 10, top: '50%' },
});

export default IntakeForm;