/**
 * NutritionScreen.tsx
 *
 * Two permanent tabs:
 *  Tab 1 — Cronometer  : Health Connect sync data, always visible, refreshable
 *  Tab 2 — Check-In    : 3 survey questions, always visible, pre-fills with
 *                        today's saved answers, overwrites on resubmit
 */

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as HealthConnectLibrary from 'react-native-health-connect';
import Slider from '@react-native-community/slider';

import Navbar       from '../components/navbar';
import WeekCalendar from '../components/WeekCalendar';
import { getCurrentWeekDates } from '../utils/dateUtils';
import { useAuth }  from '../context/AuthContext';
import apiClient    from '../api/client';

// ─── Types ────────────────────────────────────────────────────────────────────
type ActiveTab  = 'cronometer' | 'checkin';
type CronoState = 'loading' | 'data' | 'empty' | 'no_hc';

interface MacroTotals {
  calories : number;
  protein  : number;
  fat      : number;
  carbs    : number;
  fiber    : number;
  water    : number;
  meals    : {
    name: string; time: string;
    calories: number; protein: number; fat: number; carbs: number; fiber: number;
  }[];
}

interface SurveyAnswers {
  compliance  : 'yes' | 'partially' | 'no' | null;
  hunger      : number;   // 1-10
  meal_timing : 'yes' | 'mostly' | 'no' | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const POLL_MS = 60_000;

const HC_PERMISSIONS: HealthConnectLibrary.Permission[] = [
  { accessType: 'read', recordType: 'Nutrition' },
  { accessType: 'read', recordType: 'Hydration' },
];

const todayStr = () => new Date().toISOString().split('T')[0];

// ─── Component ────────────────────────────────────────────────────────────────
const NutritionScreen = ({ navigation }: any) => {
  const { user } = useAuth();

  // ── Tab ────────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<ActiveTab>('cronometer');

  // ── Cronometer ─────────────────────────────────────────────────────────────
  const [cronoState, setCronoState] = useState<CronoState>('loading');
  const [macros,     setMacros]     = useState<MacroTotals | null>(null);
  const [hcError,    setHcError]    = useState('');

  // ── Check-In ───────────────────────────────────────────────────────────────
  const [survey,        setSurvey]        = useState<SurveyAnswers>({ compliance: null, hunger: 5, meal_timing: null });
  const [surveyLoading, setSurveyLoading] = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [submitted,     setSubmitted]     = useState(false);

  // ── Shared ─────────────────────────────────────────────────────────────────
  const [date, setDate] = useState(todayStr());

  const pollerRef    = useRef<NodeJS.Timeout | null>(null);
  const savedDateRef = useRef<string>('');
  const navOpacity   = useRef(new Animated.Value(1)).current;
  const navbarRef    = useRef<any>(null);
  const weekDates    = getCurrentWeekDates();

  // ── Pull from Health Connect ───────────────────────────────────────────────
  const pullCronometer = useCallback(async (
    targetDate: string,
  ): Promise<{ data: MacroTotals | null; error: string }> => {
    try {
      if (typeof HealthConnectLibrary.initialize === 'function') {
        await HealthConnectLibrary.initialize();
      }
      const status = await HealthConnectLibrary.getSdkStatus();
      if (status !== HealthConnectLibrary.SdkAvailabilityStatus.SDK_AVAILABLE) {
        return { data: null, error: 'Health Connect not available on this device.' };
      }
      const granted    = await HealthConnectLibrary.getGrantedPermissions();
      const allGranted = HC_PERMISSIONS.every(p =>
        granted.some(g => g.recordType === p.recordType && g.accessType === p.accessType)
      );
      if (!allGranted) return { data: null, error: 'permissions_needed' };

      const start = new Date(targetDate); start.setHours(0,  0,  0,   0);
      const end   = new Date(targetDate); end.setHours(23, 59, 59, 999);

      const [nutritionRes, hydrationRes] = await Promise.all([
        HealthConnectLibrary.readRecords('Nutrition', {
          timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
        }),
        HealthConnectLibrary.readRecords('Hydration', {
          timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
        }),
      ]);

      if (!nutritionRes?.records?.length) return { data: null, error: '' };

      let cal = 0, prot = 0, fat = 0, carb = 0, fib = 0;
      const meals: MacroTotals['meals'] = [];

      for (const r of nutritionRes.records as any[]) {
        const c  = r.energy?.inKilocalories     || 0;
        const p  = r.protein?.inGrams           || 0;
        const f  = r.totalFat?.inGrams          || 0;
        const cb = r.totalCarbohydrate?.inGrams || 0;
        const fb = r.dietaryFiber?.inGrams      || 0;
        cal += c; prot += p; fat += f; carb += cb;
        fib += r.dietaryFiber?.inGrams || 0;
        meals.push({
          name: r.name || 'Meal',
          time: new Date(r.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          calories: c, protein: p, fat: f, carbs: cb, fiber: fb,
        });
      }

      const water = (hydrationRes?.records as any[] || [])
        .reduce((s: number, r: any) => s + (r.volume?.inLiters || 0), 0);

      return {
        data: {
          calories: Math.round(cal), protein: Math.round(prot),
          fat: Math.round(fat),      carbs: Math.round(carb),
          fiber: Math.round(fib),    water: Math.round(water * 1000), meals,
        },
        error: '',
      };
    } catch (e: any) {
      console.warn('[Nutrition] HC pull error:', e);
      return { data: null, error: 'unknown' };
    }
  }, []);

  // ── Save Cronometer rows to DB (backend deletes old rows first) ────────────
  const saveCronoToDB = useCallback(async (data: MacroTotals, targetDate: string) => {
    if (!user?.email || !data.meals.length) return;
    if (savedDateRef.current === targetDate) return;
    savedDateRef.current = targetDate;
    try {
      await apiClient.post('/tracker/food/bulk', {
        client_id  : user.email,
        date       : targetDate,
        data_source: 'cronometer',
        items: data.meals.map(meal => ({
          meal_type : meal.name,
          food_name : `Cronometer – ${meal.name}`,
          calories  : Math.round(meal.calories),
          protein   : Math.round(meal.protein),
          carbs     : Math.round(meal.carbs),
          fat       : Math.round(meal.fat),
          fiber     : Math.round(meal.fiber),
        })),
      });
    } catch (e) {
      console.warn('[Nutrition] DB save error:', e);
    }
  }, [user?.email]);
  
  // ── Fetch Cronometer ───────────────────────────────────────────────────────
  const fetchCrono = useCallback(async (targetDate: string, silent = false) => {
    if (!silent) setCronoState('loading');
    const { data, error } = await pullCronometer(targetDate);
    if (data) {
      setHcError('');
      setMacros(data);
      setCronoState('data');
      if (targetDate === todayStr()) saveCronoToDB(data, targetDate);
      return;
    }
    setHcError(error);
    setCronoState(
      error === 'permissions_needed' || error.includes('not available') ? 'no_hc' : 'empty'
    );
  }, [pullCronometer, saveCronoToDB]);

  // ── Load today's saved survey answers ─────────────────────────────────────
  const loadSavedSurvey = useCallback(async (targetDate: string) => {
    if (!user?.email) return;
    setSurveyLoading(true);
    try {
      const enc = encodeURIComponent(user.email);
      const res = await apiClient.get(`/tracker/${enc}?date=${targetDate}`);
      const entry = (res.data?.food || []).find((l: any) => l.data_source === 'survey');
      if (entry) {
        setSurvey({
          compliance  : entry.compliance  || null,
          hunger      : entry.hunger_score ?? 5,
          meal_timing : entry.meal_timing  || null,
        });
        setSubmitted(true);
      } else {
        setSurvey({ compliance: null, hunger: 5, meal_timing: null });
        setSubmitted(false);
      }
    } catch (_) { /* ignore */ }
    finally { setSurveyLoading(false); }
  }, [user?.email]);

  // ── On mount + date change ─────────────────────────────────────────────────
  useEffect(() => {
    if (date !== todayStr()) savedDateRef.current = ''; // allow re-save for past dates
    fetchCrono(date);
    loadSavedSurvey(date);
  }, [date]);

  // ── Polling (silent background refresh) ───────────────────────────────────
  useEffect(() => {
    if (pollerRef.current) clearInterval(pollerRef.current);
    pollerRef.current = setInterval(() => {
      if (date === todayStr()) fetchCrono(date, true);
    }, POLL_MS);
    return () => { if (pollerRef.current) clearInterval(pollerRef.current); };
  }, [date, fetchCrono]);

  // ── Request HC permissions ─────────────────────────────────────────────────
  const requestPermissions = async () => {
    try {
      await HealthConnectLibrary.requestPermission(HC_PERMISSIONS);
      setHcError('');
      fetchCrono(date);
    } catch {
      Alert.alert('Error', 'Could not request permissions.');
    }
  };

  // ── Submit / update survey (overwrites via backend DELETE+INSERT) ──────────
  const submitSurvey = async () => {
    if (!survey.compliance || !survey.meal_timing) {
      Alert.alert('Incomplete', 'Please answer all questions before submitting.');
      return;
    }
    if (!user?.email) return;
    setSaving(true);
    try {
      await apiClient.post('/tracker/food', {
        client_id   : user.email,
        date,
        meal_type   : 'survey',
        food_name   : 'Daily Check-In',
        calories    : 0,
        protein     : 0,
        carbs       : 0,
        fat         : 0,
        fiber       : 0,
        compliance  : survey.compliance,
        hunger_score: survey.hunger,
        meal_timing : survey.meal_timing,
        data_source : 'survey',
      });
      setSubmitted(true);
      Alert.alert('Saved ✓', submitted ? 'Check-in updated.' : 'Check-in saved!');
    } catch {
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  //  RENDER — shared sub-components
  // ─────────────────────────────────────────────────────────────────────────────

  const MacroPill = ({ label, value, unit, color }: {
    label: string; value: number; unit: string; color: string;
  }) => (
    <View style={[styles.macroPill, { borderTopColor: color }]}>
      <Text style={[styles.macroPillValue, { color }]}>
        {value}<Text style={styles.macroPillUnit}>{unit}</Text>
      </Text>
      <Text style={styles.macroPillLabel}>{label}</Text>
    </View>
  );

  const ChoiceButton = ({ label, selected, onPress }: {
    label: string; selected: boolean; onPress: () => void;
  }) => (
    <TouchableOpacity
      style={[styles.choiceBtn, selected && styles.choiceBtnActive]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.choiceBtnText, selected && styles.choiceBtnTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  // ─────────────────────────────────────────────────────────────────────────────
  //  RENDER — Cronometer tab
  // ─────────────────────────────────────────────────────────────────────────────
  const renderCronometer = () => {
    if (cronoState === 'loading') return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#C7312B" />
        <Text style={styles.loadingText}>Checking Cronometer…</Text>
      </View>
    );

    if (cronoState === 'no_hc') return (
      <View style={styles.centerBox}>
        <Ionicons name="alert-circle-outline" size={52} color="#C7312B" style={{ marginBottom: 12 }} />
        <Text style={styles.waitTitle}>Health Connect Unavailable</Text>
        <Text style={styles.waitBody}>
          {hcError === 'permissions_needed'
            ? 'Nutrition permissions are not granted.'
            : hcError || 'Health Connect is not available on this device.'}
        </Text>
        <TouchableOpacity style={styles.actionBtn} onPress={requestPermissions}>
          <Feather name="unlock" size={15} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.actionBtnText}>Grant Permissions</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#1E293B', marginTop: 10 }]}
          onPress={() =>
            Linking.openURL('package:com.google.android.apps.healthdata').catch(() =>
              Linking.openURL('market://details?id=com.google.android.apps.healthdata')
            )
          }
        >
          <Ionicons name="open-outline" size={15} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.actionBtnText}>Open Health Connect</Text>
        </TouchableOpacity>
      </View>
    );

    if (cronoState === 'empty') return (
      <View style={styles.centerBox}>
        <MaterialCommunityIcons name="food-off" size={58} color="#334155" style={{ marginBottom: 16 }} />
        <Text style={styles.waitTitle}>No data synced yet</Text>
        <Text style={styles.waitBody}>
          Log your meals in Cronometer and they'll appear here once Health Connect syncs.
        </Text>
        <TouchableOpacity style={styles.actionBtn} onPress={() => fetchCrono(date)}>
          <Feather name="refresh-ccw" size={15} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.actionBtnText}>Refresh</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.linkRow}
          onPress={() =>
            Linking.openURL('package:com.cronometer.android').catch(() =>
              Linking.openURL('market://details?id=com.cronometer.android')
            )
          }
        >
          <Ionicons name="nutrition-outline" size={16} color="#C7312B" style={{ marginRight: 6 }} />
          <Text style={styles.linkText}>Open Cronometer</Text>
        </TouchableOpacity>
      </View>
    );

    if (cronoState === 'data' && macros) return (
      <>
        {/* Source badge */}
        <View style={styles.sourceBadge}>
          <Ionicons name="cloud-done" size={14} color="#4ADE80" style={{ marginRight: 6 }} />
          <Text style={styles.sourceBadgeText}>
            Synced · {macros.meals.length} meal{macros.meals.length !== 1 ? 's' : ''}
          </Text>
          <TouchableOpacity onPress={() => {
            savedDateRef.current = ''; // allow re-save when user manually refreshes
            fetchCrono(date);
          }} style={{ marginLeft: 'auto' }}>
            <Feather name="refresh-ccw" size={13} color="#4ADE80" />
          </TouchableOpacity>
        </View>

        {/* Calorie hero */}
        <View style={styles.calorieHero}>
          <Text style={styles.calorieNumber}>{macros.calories}</Text>
          <Text style={styles.calorieUnit}>kcal today</Text>
        </View>

        {/* Macro pills */}
        <View style={styles.macroPillRow}>
          <MacroPill label="Protein" value={macros.protein} unit="g" color="#3B82F6" />
          <MacroPill label="Fat"     value={macros.fat}     unit="g" color="#F59E0B" />
          <MacroPill label="Carbs"   value={macros.carbs}   unit="g" color="#8B5CF6" />
          <MacroPill label="Fiber"   value={macros.fiber}   unit="g" color="#10B981" />
        </View>

        {/* Water */}
        {macros.water > 0 && (
          <View style={styles.waterRow}>
            <Ionicons name="water-outline" size={18} color="#60A5FA" style={{ marginRight: 8 }} />
            <Text style={styles.waterText}>
              Water: <Text style={{ fontWeight: '700' }}>{macros.water} ml</Text>
            </Text>
          </View>
        )}

        {/* Fiber goal */}
        <View style={styles.fiberGoalCard}>
          <Text style={styles.fiberGoalTitle}>Daily Fiber Goal</Text>
          <View style={styles.fiberGoalBar}>
            <View style={[styles.fiberGoalFill, { width: `${Math.min((macros.fiber / 38) * 100, 100)}%` as any }]} />
          </View>
          <Text style={[styles.fiberGoalText, { color: macros.fiber >= 38 ? '#4ADE80' : '#F97316' }]}>
            {macros.fiber}g / 38g
          </Text>
        </View>

        {/* Meal breakdown */}
        {macros.meals.length > 0 && (
          <View style={styles.mealsSection}>
            <Text style={styles.mealsSectionTitle}>Meal Breakdown</Text>
            {macros.meals.map((meal, i) => (
              <View key={i} style={styles.mealRow}>
                <View style={styles.mealRowLeft}>
                  <Text style={styles.mealRowName}>{meal.name}</Text>
                  <Text style={styles.mealRowTime}>{meal.time}</Text>
                </View>
                <View style={styles.mealRowRight}>
                  <Text style={styles.mealRowCal}>{Math.round(meal.calories)} kcal</Text>
                  <Text style={styles.mealRowMacro}>
                    P:{Math.round(meal.protein)}g  F:{Math.round(meal.fat)}g  C:{Math.round(meal.carbs)}g
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </>
    );

    return null;
  };

  // ─────────────────────────────────────────────────────────────────────────────
  //  RENDER — Check-In tab
  // ─────────────────────────────────────────────────────────────────────────────
  const renderCheckIn = () => {
    if (surveyLoading) return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#C7312B" />
        <Text style={styles.loadingText}>Loading today's check-in…</Text>
      </View>
    );

    return (
      <View>
        {/* Header */}
        <View style={styles.surveyHeader}>
          <MaterialCommunityIcons name="clipboard-check-outline" size={26} color="#C7312B" />
          <Text style={styles.surveyTitle}>Daily Check-In</Text>
          {submitted && (
            <View style={styles.savedBadge}>
              <Ionicons name="checkmark-circle" size={12} color="#4ADE80" style={{ marginRight: 3 }} />
              <Text style={styles.savedBadgeText}>Saved</Text>
            </View>
          )}
        </View>
        <Text style={styles.surveySubtitle}>
          {submitted
            ? 'Answers saved for today — update any time.'
            : 'Answer 3 quick questions about today.'}
        </Text>

        {/* Q1 */}
        <View style={styles.qBlock}>
          <Text style={styles.qLabel}>1. Did you follow your meal plan today?</Text>
          <View style={styles.choiceRow}>
            {(['yes', 'partially', 'no'] as const).map(opt => (
              <ChoiceButton
                key={opt}
                label={opt.charAt(0).toUpperCase() + opt.slice(1)}
                selected={survey.compliance === opt}
                onPress={() => setSurvey(s => ({ ...s, compliance: opt }))}
              />
            ))}
          </View>
        </View>

        {/* Q2 */}
        <View style={styles.qBlock}>
          <Text style={styles.qLabel}>2. How hungry were you today?</Text>
          <View style={styles.sliderRow}>
            <Text style={styles.sliderLabel}>Not hungry</Text>
            <Text style={styles.sliderValue}>{survey.hunger}</Text>
            <Text style={styles.sliderLabel}>Very hungry</Text>
          </View>
          <Slider
            style={{ width: '100%', height: 40 }}
            minimumValue={1}
            maximumValue={10}
            step={1}
            value={survey.hunger}
            onValueChange={v => setSurvey(s => ({ ...s, hunger: v }))}
            minimumTrackTintColor="#C7312B"
            maximumTrackTintColor="#E2E8F0"
            thumbTintColor="#C7312B"
          />
          <View style={styles.sliderTicks}>
            {[1,2,3,4,5,6,7,8,9,10].map(n => (
              <Text key={n} style={[styles.sliderTick, survey.hunger === n && styles.sliderTickActive]}>
                {n}
              </Text>
            ))}
          </View>
        </View>

        {/* Q3 */}
        <View style={styles.qBlock}>
          <Text style={styles.qLabel}>3. Were your meals on schedule?</Text>
          <View style={styles.choiceRow}>
            {(['yes', 'mostly', 'no'] as const).map(opt => (
              <ChoiceButton
                key={opt}
                label={opt.charAt(0).toUpperCase() + opt.slice(1)}
                selected={survey.meal_timing === opt}
                onPress={() => setSurvey(s => ({ ...s, meal_timing: opt }))}
              />
            ))}
          </View>
        </View>

        {/* Submit */}
        <TouchableOpacity
          style={[styles.submitBtn, saving && { opacity: 0.6 }]}
          onPress={submitSurvey}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitBtnText}>{submitted ? 'Update Check-In' : 'Save Check-In'}</Text>
          }
        </TouchableOpacity>
      </View>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────────
  //  ROOT RENDER
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.blueHeader}>
          <Text style={styles.headerTitle}>Nutrition</Text>
          <WeekCalendar
            weekDates={weekDates}
            onDatePress={(d: any) => setDate(d.date || d.full)}
            containerStyle={styles.calendarStyle}
          />
        </View>

        {/* Tab bar */}
        <View style={styles.tabBarWrapper}>
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'cronometer' && styles.tabBtnActive]}
              onPress={() => setActiveTab('cronometer')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="nutrition"
                size={15}
                color={activeTab === 'cronometer' ? '#fff' : '#64748B'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabBtnText, activeTab === 'cronometer' && styles.tabBtnTextActive]}>
                Cronometer
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'checkin' && styles.tabBtnActive]}
              onPress={() => setActiveTab('checkin')}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="clipboard-check-outline"
                size={15}
                color={activeTab === 'checkin' ? '#fff' : '#64748B'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabBtnText, activeTab === 'checkin' && styles.tabBtnTextActive]}>
                Check-In{submitted ? <Text style={styles.tabDot}> ●</Text> : null}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Content */}
        <View style={styles.body}>
          {activeTab === 'cronometer' ? renderCronometer() : renderCheckIn()}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <Navbar ref={navbarRef} activeScreen="Nutrition" opacityValue={navOpacity} />
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#F7F9FC' },
  scroll: { flex: 1 },

  blueHeader: {
    backgroundColor:         '#081A2F',
    paddingTop:              44,
    paddingBottom:           40,
    paddingHorizontal:       20,
    borderBottomLeftRadius:  40,
    borderBottomRightRadius: 40,
    alignItems:              'center',
    elevation:               6,
    shadowColor:             '#000',
    shadowOffset:            { width: 0, height: 4 },
    shadowOpacity:           0.3,
    shadowRadius:            6,
  },
  headerTitle:   { fontSize: 32, fontWeight: '800', color: '#FFFFFF', marginBottom: 20 },
  calendarStyle: { width: '100%', marginTop: 4 },

  // Tab bar
  tabBarWrapper: {
    paddingHorizontal: 20,
    paddingTop:        16,
    paddingBottom:     4,
    backgroundColor:   '#F7F9FC',
  },
  tabBar: {
    flexDirection:   'row',
    backgroundColor: '#E2E8F0',
    borderRadius:    14,
    padding:         4,
  },
  tabBtn: {
    flex:            1,
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'center',
    paddingVertical: 10,
    borderRadius:    11,
  },
  tabBtnActive: {
    backgroundColor: '#C7312B',
    elevation:       3,
    shadowColor:     '#C7312B',
    shadowOffset:    { width: 0, height: 2 },
    shadowOpacity:   0.3,
    shadowRadius:    4,
  },
  tabBtnText:       { fontSize: 14, fontWeight: '700', color: '#64748B' },
  tabBtnTextActive: { color: '#FFFFFF' },
  tabDot:           { color: '#4ADE80', fontSize: 10 },

  // Body card
  body: {
    backgroundColor:   '#FFFFFF',
    marginHorizontal:  20,
    marginTop:         12,
    borderRadius:      20,
    paddingVertical:   24,
    paddingHorizontal: 20,
    minHeight:         300,
    elevation:         2,
    shadowColor:       '#000',
    shadowOffset:      { width: 0, height: 1 },
    shadowOpacity:     0.06,
    shadowRadius:      4,
  },

  // Center states
  centerBox:   { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16 },
  loadingText: { marginTop: 16, fontSize: 15, color: '#64748B' },
  waitTitle:   { fontSize: 20, fontWeight: '700', color: '#081A2F', marginBottom: 10, textAlign: 'center' },
  waitBody:    { fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 21, marginBottom: 24 },

  actionBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    backgroundColor:   '#C7312B',
    paddingVertical:   12,
    paddingHorizontal: 28,
    borderRadius:      30,
    marginBottom:      12,
    elevation:         3,
  },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  linkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  linkText: { color: '#C7312B', fontSize: 14, fontWeight: '600' },

  // Cronometer data
  sourceBadge: {
    flexDirection:     'row',
    alignItems:        'center',
    backgroundColor:   '#052e16',
    paddingVertical:   8,
    paddingHorizontal: 14,
    borderRadius:      12,
    marginBottom:      20,
  },
  sourceBadgeText: { color: '#4ADE80', fontSize: 13, fontWeight: '500' },

  calorieHero:   { alignItems: 'center', marginBottom: 24 },
  calorieNumber: { fontSize: 64, fontWeight: '800', color: '#C7312B', lineHeight: 68 },
  calorieUnit:   { fontSize: 16, color: '#94A3B8', fontWeight: '500', marginTop: -4 },

  macroPillRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  macroPill: {
    flex:             1,
    backgroundColor:  '#F8FAFC',
    borderRadius:     14,
    padding:          12,
    alignItems:       'center',
    marginHorizontal: 4,
    borderTopWidth:   3,
    elevation:        1,
    shadowColor:      '#000',
    shadowOffset:     { width: 0, height: 1 },
    shadowOpacity:    0.06,
    shadowRadius:     2,
  },
  macroPillValue: { fontSize: 22, fontWeight: '800' },
  macroPillUnit:  { fontSize: 12, fontWeight: '500' },
  macroPillLabel: { fontSize: 11, color: '#94A3B8', marginTop: 2, fontWeight: '600' },

  waterRow: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: '#EFF6FF',
    padding:         12,
    borderRadius:    12,
    marginBottom:    16,
  },
  waterText: { fontSize: 14, color: '#3B82F6' },

  fiberGoalCard: {
    backgroundColor: '#F0FDF4',
    borderRadius:    16,
    padding:         16,
    marginBottom:    24,
  },
  fiberGoalTitle: { fontSize: 14, fontWeight: '700', color: '#166534', marginBottom: 10 },
  fiberGoalBar: {
    height:          8,
    backgroundColor: '#DCFCE7',
    borderRadius:    4,
    overflow:        'hidden',
    marginBottom:    6,
  },
  fiberGoalFill: { height: 8, backgroundColor: '#10B981', borderRadius: 4 },
  fiberGoalText: { fontSize: 13, fontWeight: '700', textAlign: 'right' },

  mealsSection:      { marginBottom: 16 },
  mealsSectionTitle: { fontSize: 16, fontWeight: '800', color: '#081A2F', marginBottom: 12 },
  mealRow: {
    flexDirection:     'row',
    justifyContent:    'space-between',
    alignItems:        'center',
    paddingVertical:   12,
    paddingHorizontal: 16,
    backgroundColor:   '#F8FAFC',
    borderRadius:      12,
    marginBottom:      8,
    borderLeftWidth:   4,
    borderLeftColor:   '#C7312B',
  },
  mealRowLeft:  { flex: 1 },
  mealRowRight: { alignItems: 'flex-end' },
  mealRowName:  { fontSize: 14, fontWeight: '700', color: '#081A2F' },
  mealRowTime:  { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  mealRowCal:   { fontSize: 14, fontWeight: '700', color: '#C7312B' },
  mealRowMacro: { fontSize: 11, color: '#94A3B8', marginTop: 2 },

  // Survey
  surveyHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  surveyTitle:  { fontSize: 20, fontWeight: '800', color: '#081A2F', marginLeft: 10, flex: 1 },
  surveySubtitle: { fontSize: 13, color: '#64748B', marginBottom: 24, lineHeight: 19 },

  savedBadge: {
    flexDirection:     'row',
    alignItems:        'center',
    backgroundColor:   '#F0FDF4',
    paddingHorizontal: 10,
    paddingVertical:   4,
    borderRadius:      20,
    borderWidth:       1,
    borderColor:       '#86EFAC',
  },
  savedBadgeText: { fontSize: 11, color: '#4ADE80', fontWeight: '700' },

  qBlock: { marginBottom: 24 },
  qLabel: { fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 12, lineHeight: 21 },

  choiceRow: { flexDirection: 'row', gap: 10 },
  choiceBtn: {
    flex:            1,
    paddingVertical: 11,
    borderRadius:    12,
    backgroundColor: '#F1F5F9',
    alignItems:      'center',
    borderWidth:     2,
    borderColor:     'transparent',
  },
  choiceBtnActive:     { backgroundColor: '#FEF2F2', borderColor: '#C7312B' },
  choiceBtnText:       { fontSize: 14, fontWeight: '600', color: '#64748B' },
  choiceBtnTextActive: { color: '#C7312B', fontWeight: '700' },

  sliderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sliderLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  sliderValue: { fontSize: 28, fontWeight: '800', color: '#C7312B', minWidth: 36, textAlign: 'center' },
  sliderTicks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  sliderTick:  { fontSize: 10, color: '#CBD5E1', textAlign: 'center', flex: 1 },
  sliderTickActive: { color: '#C7312B', fontWeight: '700' },

  submitBtn: {
    backgroundColor: '#C7312B',
    paddingVertical: 15,
    borderRadius:    30,
    alignItems:      'center',
    marginTop:       8,
    elevation:       4,
    shadowColor:     '#C7312B',
    shadowOffset:    { width: 0, height: 4 },
    shadowOpacity:   0.3,
    shadowRadius:    6,
  },
  submitBtnText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: 0.3 },
});

export default NutritionScreen;