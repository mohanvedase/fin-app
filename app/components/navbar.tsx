import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useModal } from '../context/ModalContext';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

type NavbarProps = {
  activeScreen?: 'Home' | 'Nutrition' | 'WeeklyForm' | 'Slack' | 'SlackDM' | 'SlackChannel' | 'Workout' | 'Comments' | 'Profile';
  opacityValue?: Animated.Value;
};

const Navbar = forwardRef<any, NavbarProps>(({ activeScreen, opacityValue }, ref) => {
  const navigation = useNavigation<any>();
  const modalContext = useModal ? useModal() : { setShowTrackingModal: () => {} };
  const { setShowTrackingModal } = modalContext;
  const navOpacity = opacityValue || useRef(new Animated.Value(1)).current;

  const handleNavigate = (screen: string) => {
    if (activeScreen !== screen) {
      navigation.navigate(screen);
    }
  };

  const handleTrackingButton = () => {
    if (setShowTrackingModal) {
      setShowTrackingModal(true);
    }
  };

  // When tapping the Slack icon — go to SlackDM as the default entry point
  const handleSlackPress = () => {
    const isOnSlackScreen =
      activeScreen === 'Slack' ||
      // activeScreen === 'SlackDMScreen' ||
      // activeScreen === 'SlackChannelScreen' ||
      activeScreen === 'Comments';

    if (!isOnSlackScreen) {
      navigation.navigate('SlackDMScreen');
    }
  };

  useImperativeHandle(ref, () => ({
    show: () => {
      Animated.timing(navOpacity, {
        toValue: 1,
        duration: 80,
        useNativeDriver: true,
      }).start();
    },
    hide: () => {
      Animated.timing(navOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    },
  }));

  const isSlackActive =
    activeScreen === 'Slack' ||
    activeScreen === 'SlackDM' ||
    activeScreen === 'SlackChannel' ||
    activeScreen === 'Comments';

  const renderNavItem = (
    icon: React.ReactNode,
    screenName: string,
    onPress: () => void,
    isActive: boolean
  ) => (
    <Pressable onPress={onPress} style={styles.navItem}>
      <View style={[styles.iconContainer, isActive && styles.activeCircle]}>
        {React.cloneElement(icon as React.ReactElement, {
          color: isActive ? '#FFFFFF' : '#94A3B8',
        })}
      </View>
    </Pressable>
  );

  return (
    <Animated.View style={[styles.bottomNavContainer, { opacity: navOpacity }]}>

      {/* 1. HOME */}
      {renderNavItem(
        <Ionicons name="home" size={24} />,
        'Home',
        () => handleNavigate('Home'),
        activeScreen === 'Home'
      )}

      {/* 2. WORKOUT */}
      {renderNavItem(
        <MaterialCommunityIcons name="dumbbell" size={26} />,
        'Workout',
        () => handleNavigate('Workout'),
        activeScreen === 'Workout'
      )}

      {/* 3. ADD (Middle) */}
      <Pressable onPress={handleTrackingButton} style={styles.navItem}>
        <View style={styles.addContainer}>
          <Ionicons name="add" size={36} color="#FFFFFF" />
        </View>
      </Pressable>

      {/* 4. SLACK — taps into SlackDM by default */}
      {renderNavItem(
        <MaterialCommunityIcons name="target" size={26} />,
        'SlackDMScreen',
        handleSlackPress,
        isSlackActive
      )}

      {/* 5. NUTRITION */}
      {renderNavItem(
        <MaterialCommunityIcons name="silverware-fork-knife" size={24} />,
        'Nutrition',
        () => handleNavigate('Nutrition'),
        activeScreen === 'Nutrition'
      )}

    </Animated.View>
  );
});

const styles = StyleSheet.create({
  bottomNavContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    height: 70,
    backgroundColor: '#081526',
    borderRadius: 35,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
    zIndex: 1000,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  iconContainer: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
  },
  activeCircle: {
    backgroundColor: '#E53935',
  },
  addContainer: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: '#E53935',
  },
});

export default Navbar;