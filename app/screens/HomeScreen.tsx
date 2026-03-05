import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ScrollView, View, Text, Pressable, StyleSheet, Dimensions,
  SafeAreaView, Platform, StatusBar, Image, Alert, Animated
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import Navbar from '../components/navbar';
import apiClient from '../api/client';

const UserImage = require('../assets/Male.jpg');
const { width } = Dimensions.get('window');

// ── Helper: determine training vs rest by day-of-week ────────────────────────
function getDayType(dateStr: string, freq: number): 'training' | 'rest' {
  const dow = new Date(dateStr).getDay();
  return ((dow + 6) % 7) < freq ? 'training' : 'rest';
}

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuth();

  const [loading, setLoading]           = useState(true);
  const [profile, setProfile]           = useState<any>({});
  const [program, setProgram]           = useState<any>(null);
  const [nutrition, setNutrition]       = useState<any>({ protein: 0, fat: 0, carbs: 0, calories: 0, fiber: 0 });
  const [macroTargets, setMacroTargets] = useState<any>({ protein: 0, fat: 0, carbs: 0, calories: 0 });
  const [calendarDays, setCalendarDays] = useState<any[]>([]);
  const [todaySteps, setTodaySteps]     = useState<number>(0);

  const navbarRef  = useRef(null);
  const navOpacity = useRef(new Animated.Value(1)).current;

  // ── Fetch all data ──────────────────────────────────────────────────────────
  const fetchData = async () => {
    if (!user?.email) return;
    try {
      const email    = encodeURIComponent(user.email);
      const todayStr = new Date().toISOString().split('T')[0];

      const [userRes, progRes, nutriRes, stepsRes, targetRes] = await Promise.all([
        apiClient.get(`/intake/${email}`),
        apiClient.get(`/clients/${email}/program`),
        apiClient.get(`/tracker/${email}?date=${todayStr}`),
        apiClient.get(`/steps/${email}?date=${todayStr}`),
        apiClient.get(`/nutrition/targets/${email}`),
      ]);

      if (userRes.data)   setProfile(userRes.data);
      if (progRes.data)   setProgram(progRes.data);

      if (nutriRes.data) {
        setNutrition(nutriRes.data.totals?.macros || { protein: 0, fat: 0, carbs: 0, calories: 0, fiber: 0 });
      }

      if (stepsRes.data) {
        setTodaySteps(stepsRes.data.steps ?? 0);
      }

      if (targetRes.data) {
        // FIX: Start with the backend-calculated targets as base
        let t = targetRes.data.today ?? targetRes.data;
        const trainingFreq = targetRes.data.training_freq ?? 5;

        // FIX: Check if trainer has confirmed/overridden targets in NutritionScreen.
        // If so, use the saved training/rest values and pick the correct one
        // for today — same logic used in NutritionTrackerPage and NutritionScreen.
        try {
          const activeRes = await apiClient.get(
            `/nutrition/targets/active/${email}`
          );
          const active = activeRes.data;
          if (active?.has_targets && active.training && active.rest) {
            const todayType = getDayType(todayStr, trainingFreq);
            t = todayType === 'training' ? active.training : active.rest;
          }
        } catch (_) {
          // No saved overrides — fall back to calculated "today" value above
        }

        setMacroTargets({
          protein:  t.protein  ?? 0,
          fat:      t.fat      ?? 0,
          carbs:    t.carbs    ?? 0,
          calories: t.calories ?? 0,
        });
      }
    } catch (error) {
      console.error('Fetch Error:', error);
    } finally {
      setLoading(false);
    }
  };

  // ── Calendar ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const today = new Date();
    const days  = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push({
        day:    d.toLocaleDateString('en-US', { weekday: 'narrow' }),
        date:   d.getDate(),
        active: i === 0,
      });
    }
    setCalendarDays(days);
  }, []);

  useFocusEffect(useCallback(() => { fetchData(); }, [user]));

  // ── Derived values ──────────────────────────────────────────────────────────
  const currentMonthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const exercisesList    = program?.sessions?.[0]?.exercises || [];
  const displayName      = profile.full_name
    ? profile.full_name.split(' ')[0]
    : user?.displayName || 'User';

  const weightVal = profile.weight
    ? String(profile.weight).replace(/[^0-9.]/g, '') || '--'
    : '--';
  const sleepVal  = profile.sleep_hours
    ? String(profile.sleep_hours).replace(/[^0-9.]/g, '') || '--'
    : '--';
  const stepsDisplay = todaySteps > 0
    ? todaySteps.toLocaleString()
    : program?.targets?.daily_steps
      ? String(program.targets.daily_steps).split(/[-,]/)[0].trim()
      : '0';

  const PROTEIN_TARGET = macroTargets.protein  > 0 ? macroTargets.protein  : 180;
  const FAT_TARGET     = macroTargets.fat      > 0 ? macroTargets.fat      : 70;
  const CARBS_TARGET   = macroTargets.carbs    > 0 ? macroTargets.carbs    : 220;
  const CALORIE_TARGET = macroTargets.calories > 0 ? macroTargets.calories : 2200;
  const FIBER_TARGET   = 38;

  const colors = {
    darkBg:      '#081526',
    containerBg: '#FFFFFF',
    accent:      '#E53935',
    textGray:    '#94A3B8',
    cardBorder:  '#E2E8F0',
  };

  if (loading && !profile.full_name) {
    return (
      <View style={[styles.container, { backgroundColor: colors.darkBg, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: 'white' }}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.darkBg }]}>
      <StatusBar barStyle="light-content" />

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <SafeAreaView style={{ backgroundColor: colors.darkBg }}>
        <View style={styles.headerContainer}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.greetingSub}>Keep Moving Today!</Text>
              <Text style={styles.greetingTitle}>Hi, {displayName}!</Text>
              <Text style={styles.dateText}>{currentMonthYear}</Text>
            </View>
            <Pressable onPress={() => navigation.navigate('Profile')} style={styles.profileWrapper}>
              <Image source={UserImage} style={styles.profilePic} />
            </Pressable>
          </View>

          <View style={styles.calendarStrip}>
            {calendarDays.map((item, index) => (
              <View
                key={index}
                style={[
                  styles.calendarItem,
                  item.active && { backgroundColor: colors.accent, borderColor: colors.accent },
                ]}
              >
                <Text style={[styles.calendarDay,  item.active && { color: '#FFF' }]}>{item.day}</Text>
                <Text style={[styles.calendarDate, item.active && { color: '#FFF' }]}>{item.date}</Text>
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>

      {/* ── Body ───────────────────────────────────────────────────────────── */}
      <View style={[styles.bodyContainer, { backgroundColor: colors.containerBg }]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Row 1: Exercises & Weight */}
          <View style={styles.row}>
            <Pressable
              style={[styles.card, styles.cardLarge, { backgroundColor: colors.darkBg }]}
              onPress={() => navigation.navigate('Workout')}
            >
              <View style={styles.cardHeader}>
                <MaterialCommunityIcons name="dumbbell" size={18} color="#94A3B8" />
                <Text style={styles.cardLabel}>Exercises</Text>
                <Ionicons name="chevron-forward" size={16} color="#94A3B8" style={{ marginLeft: 'auto' }} />
              </View>
              <View style={styles.exerciseList}>
                {exercisesList.length > 0 ? (
                  exercisesList.slice(0, 4).map((ex: any, i: number) => (
                    <Text key={i} style={styles.exerciseText} numberOfLines={1}>{ex.exercise_name}</Text>
                  ))
                ) : (
                  <Text style={[styles.exerciseText, { fontStyle: 'italic', color: '#64748B' }]}>
                    No workout found.
                  </Text>
                )}
              </View>
            </Pressable>

            <Pressable style={[styles.card, styles.cardSmall, { backgroundColor: colors.darkBg }]}>
              <View style={styles.cardHeader}>
                <FontAwesome5 name="weight-hanging" size={14} color="#FFFFFF" />
                <Text style={styles.cardLabel}>Weight</Text>
              </View>
              <View style={styles.centerContent}>
                <Text style={styles.bigValue}>
                  {weightVal} <Text style={styles.unit}>kg</Text>
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Row 2: Sleep & Steps */}
          <View style={styles.row}>
            <Pressable style={[styles.card, styles.cardSmall, { backgroundColor: colors.darkBg }]}>
              <View style={styles.cardHeader}>
                <Ionicons name="bed" size={18} color="#FFFFFF" />
                <Text style={styles.cardLabel}>Sleep</Text>
                <Text style={[styles.cardLabel, { color: '#4ADE80', fontSize: 10, marginLeft: 'auto' }]}>
                  {profile.sleep_quality || 'Restful'}
                </Text>
              </View>
              <View style={styles.centerContent}>
                <Text style={styles.bigValue}>
                  {sleepVal} <Text style={styles.unit}>hr</Text>
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={[styles.card, styles.cardSmall, { backgroundColor: colors.darkBg }]}
              onPress={() => navigation.navigate('Steps')}
            >
              <View style={styles.cardHeader}>
                <Ionicons name="footsteps" size={16} color="#FFFFFF" />
                <Text style={styles.cardLabel}>Steps</Text>
              </View>
              <View style={styles.centerContent}>
                <Text style={styles.bigValue}>{stepsDisplay}</Text>
              </View>
            </Pressable>
          </View>

          {/* Row 3: Nutrition */}
          <Pressable
            style={[styles.card, { backgroundColor: colors.darkBg, paddingBottom: 24 }]}
            onPress={() => navigation.navigate('Nutrition')}
          >
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="silverware-fork-knife" size={18} color="#FFFFFF" />
              <Text style={styles.cardLabel}>Nutrition</Text>
              <View style={styles.caloriePill}>
                <Text style={styles.caloriePillText}>
                  {nutrition.calories ?? 0} / {CALORIE_TARGET} kcal
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" style={{ marginLeft: 8 }} />
            </View>

            <View style={styles.nutritionContainer}>
              <MacroRow label="Protein" value={nutrition.protein ?? 0} target={PROTEIN_TARGET} color={colors.accent} unit="g" />
              <MacroRow label="Fat"     value={nutrition.fat     ?? 0} target={FAT_TARGET}     color="#F59E0B"       unit="g" />
              <MacroRow label="Carbs"   value={nutrition.carbs   ?? 0} target={CARBS_TARGET}   color="#3B82F6"       unit="g" />
              <MacroRow label="Fiber"   value={nutrition.fiber   ?? 0} target={FIBER_TARGET}   color="#00b894"       unit="g" />
            </View>
          </Pressable>

          <View style={{ height: 100 }} />
        </ScrollView>
      </View>

      <Navbar ref={navbarRef} activeScreen="Home" opacityValue={navOpacity} />
    </View>
  );
}

// ── Reusable macro progress row ───────────────────────────────────────────────
function MacroRow({
  label, value, target, color, unit,
}: {
  label: string; value: number; target: number; color: string; unit: string;
}) {
  const pct = Math.min((value / target) * 100, 100);
  const met = value >= target;

  return (
    <View style={styles.macroRow}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={styles.macroVal}>
          {value}<Text style={styles.macroUnit}>{unit}</Text>
        </Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.macroLabel}>{label}</Text>
          <Text style={styles.macroTarget}>Target: {target}{unit}</Text>
        </View>
      </View>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${pct}%`, backgroundColor: met ? '#4ADE80' : color }]} />
      </View>
      <Text style={styles.macroRemaining}>
        {Math.max(0, target - value)}{unit} remaining
      </Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container:          { flex: 1 },
  headerContainer:    { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 24 },
  topRow:             { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  greetingSub:        { color: '#94A3B8', fontSize: 14, marginBottom: 4 },
  greetingTitle:      { color: '#FFFFFF', fontSize: 28, fontWeight: 'bold' },
  dateText:           { color: '#94A3B8', fontSize: 14, marginTop: 4 },
  profileWrapper:     { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: '#1E293B', overflow: 'hidden' },
  profilePic:         { width: '100%', height: '100%', resizeMode: 'cover' },
  calendarStrip:      { flexDirection: 'row', justifyContent: 'space-between' },
  calendarItem:       { width: 44, height: 64, borderRadius: 22, borderWidth: 1, borderColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
  calendarDay:        { color: '#94A3B8', fontSize: 12, marginBottom: 4 },
  calendarDate:       { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  bodyContainer:      { flex: 1, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' },
  scrollContent:      { padding: 24 },
  row:                { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  card:               { borderRadius: 24, padding: 16 },
  cardLarge:          { width: '48%', height: 180 },
  cardSmall:          { width: '48%', height: 120, justifyContent: 'space-between' },
  cardHeader:         { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardLabel:          { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginLeft: 8 },
  centerContent:      { flex: 1, justifyContent: 'center' },
  exerciseList:       { marginTop: 4 },
  exerciseText:       { color: '#CBD5E1', fontSize: 11, lineHeight: 18 },
  bigValue:           { color: '#FFFFFF', fontSize: 30, fontWeight: '300' },
  unit:               { fontSize: 14, color: '#94A3B8' },
  nutritionContainer: { marginTop: 8, gap: 12 },
  macroRow:           { width: '100%' },
  macroVal:           { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  macroUnit:          { fontSize: 10, color: '#94A3B8' },
  macroLabel:         { color: '#94A3B8', fontSize: 10 },
  progressBarBg:      { height: 2, backgroundColor: '#334155', width: '100%', marginTop: 4 },
  progressBarFill:    { height: '100%' },
  macroRemaining:     { fontSize: 9, color: '#475569', marginTop: 3, textAlign: 'right' },
  caloriePill:        { marginLeft: 'auto', backgroundColor: '#1E293B', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  caloriePillText:    { color: '#94A3B8', fontSize: 10, fontWeight: '600' },
  macroTarget:        { fontSize: 9, color: '#475569', marginTop: 1 },
});