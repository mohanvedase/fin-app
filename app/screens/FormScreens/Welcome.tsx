import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Dimensions, Animated, Easing, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import ProgressBar from '../../components/ProgressBar';
import { LinearGradient } from 'expo-linear-gradient';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// FIX: Cast route to any for stability
export default function Welcome({ route }: any) {
  // FIX: Cast navigation to any
  const navigation = useNavigation<any>();
  const previousParams = route?.params || {};

  // Animation values
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;
  const translateY = useRef(new Animated.Value(30)).current;

  // Text animation values
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    // Card animation sequence
    Animated.sequence([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }),
      Animated.parallel([
        Animated.timing(scale, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.5)),
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
      ]),
    ]).start();

    // Staggered text animation
    Animated.delay(600).start(() => {
      Animated.stagger(300, [
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
      ]).start();
    });

    // Auto-navigate to Reports (Dashboard) after 3.5 seconds
    const timer = setTimeout(() => {
      // Use reset to prevent going back to the form
      navigation.reset({
        index: 0,
        routes: [{ name: 'Reports' }], 
      });
    }, 3500);

    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <BackgroundWrapper>
      {/* FIX: Add empty style prop */}
      <ProgressBar progress={1.0} barHeight={8} style={{}} />
      <View style={styles.container}>
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0.22)',
            'rgba(255, 255, 255, 0.12)',
            'rgba(255, 255, 255, 0.00)',
          ]}
          locations={[0, 0.7, 0.98]}
          style={styles.gradientCard}
        >
          <Animated.View
            style={[
              styles.animatedContent,
              {
                opacity,
                transform: [{ scale }, { translateY }],
              },
            ]}
          >
            <Animated.Text
              style={[
                styles.welcomeText,
                {
                  opacity: textOpacity,
                  transform: [{ translateY: textTranslateY }],
                },
              ]}
            >
              Welcome!
            </Animated.Text>

            <Animated.Text
              style={[
                styles.descriptionText,
                {
                  opacity: textOpacity,
                  transform: [{ translateY: textTranslateY }],
                },
              ]}
            >
              Your coach will review your info.
            </Animated.Text>
          </Animated.View>
        </LinearGradient>
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  gradientCard: {
    width: screenWidth * 0.9,
    height: screenHeight * 0.7,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: screenHeight * 0.08,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  animatedContent: {
    width: '100%',
    paddingHorizontal: 30,
    alignItems: 'center',
  },
  welcomeText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: screenWidth * 0.14,
    fontWeight: '900',
    marginBottom: 40,
    fontFamily: Platform.OS === 'ios' ? 'HelveticaNeue-CondensedBold' : 'sans-serif-condensed',
  },
  descriptionText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: screenWidth * 0.08,
    fontWeight: '300',
    lineHeight: 40,
    fontFamily: Platform.OS === 'ios' ? 'HelveticaNeue-Light' : 'sans-serif-light',
  },
});