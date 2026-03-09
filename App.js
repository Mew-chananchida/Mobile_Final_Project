import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebaseConfig';

import * as ImagePicker from 'expo-image-picker';

import Login    from './src/auth/Login';
import Register from './src/auth/Register';
import Dashboard from './src/screens/Dashboard';
import Timetable from './src/screens/Timetable';
import Planner   from './src/screens/Planner';
import Profile   from './src/screens/Profile';

const Tab   = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const ICONS = {
  Dashboard: 'home-outline',
  Timetable: 'calendar-outline',
  Planner:   'list-outline',
  Profile:   'person-outline',
};
const TAB_LABELS = {
  Dashboard: 'หน้าหลัก',
  Timetable: 'ตารางเรียน',
  Planner:   'แพลนเนอร์',
  Profile:   'โปรไฟล์',
};

const CLOUDINARY_URL    = 'https://api.cloudinary.com/v1_1/dz8ibji8v/image/upload';
const CLOUDINARY_PRESET = 'AcademicPlanner';

const INITIAL_APP_DATA = {
  classes:     { mon: [], tue: [], wed: [], thu: [], fri: [] },
  exams:       [],
  activities:  [],
  studyPlans:  [],
  urgentTasks: [],
};

function MainTabs({ currentUser, setCurrentUser, appData, setAppData, handleSave, pickImage, imageUri, loading }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => <Ionicons name={ICONS[route.name]} size={size} color={color} />,
        tabBarLabel: TAB_LABELS[route.name],
        tabBarActiveTintColor: '#e91e8c',
        tabBarInactiveTintColor: '#aaa',
        headerShown: false,
        tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 4 },
        tabBarLabelStyle: { fontSize: 11 },
      })}
    >
      <Tab.Screen name="Dashboard">
        {(p) => <Dashboard {...p} currentUser={currentUser} appData={appData} setAppData={setAppData} />}
      </Tab.Screen>
      <Tab.Screen name="Timetable">
        {(p) => <Timetable {...p} appData={appData} setAppData={setAppData} />}
      </Tab.Screen>
      <Tab.Screen name="Planner">
        {(p) => <Planner {...p} appData={appData} setAppData={setAppData} />}
      </Tab.Screen>
      <Tab.Screen name="Profile">
        {(p) => (
          <Profile
            {...p}
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            appData={appData}
            setAppData={setAppData}
            handleSave={handleSave}
            pickImage={pickImage}
            imageUri={imageUri}
            loading={loading}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [appData, setAppData]         = useState(INITIAL_APP_DATA);
  const [imageUri, setImageUri]       = useState(null);
  const [loading, setLoading]         = useState(false);
  const [initializing, setInitializing] = useState(true); // รอ Firebase Auth โหลด

  // ── ฟัง Auth State: ถ้า login อยู่แล้ว → โหลด user data จาก Firestore ──
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (snap.exists()) {
            setCurrentUser({ uid: firebaseUser.uid, email: firebaseUser.email, ...snap.data() });
          }
          // โหลด appData
          const dataSnap = await getDoc(doc(db, 'users', firebaseUser.uid, 'appData', 'main'));
          if (dataSnap.exists()) setAppData(dataSnap.data());
        } catch (e) {
          console.error('โหลดข้อมูล error:', e);
        }
      } else {
        setCurrentUser(null);
        setAppData(INITIAL_APP_DATA);
      }
      setInitializing(false);
    });
    return unsubscribe;
  }, []);

  // ── Sync appData → Firestore ทุกครั้งที่ appData เปลี่ยน ──
  useEffect(() => {
    if (!currentUser?.uid) return;
    setDoc(doc(db, 'users', currentUser.uid, 'appData', 'main'), appData)
      .catch(e => console.error('sync appData error:', e));
  }, [appData]);

  // ── เลือกรูป ──────────────────────────────────────────────
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8,
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  // ── อัปโหลด Cloudinary ────────────────────────────────────
  const uploadToCloudinary = async (uri) => {
    const formData = new FormData();
    formData.append('file', { uri, type: 'image/jpeg', name: 'profile_image.jpg' });
    formData.append('upload_preset', CLOUDINARY_PRESET);
    const res  = await fetch(CLOUDINARY_URL, { method: 'POST', body: formData });
    const data = await res.json();
    if (!data.secure_url) throw new Error('Cloudinary upload failed');
    return data.secure_url;
  };

  // ── handleSave: บันทึก profile + รูป → Firestore ─────────
  const handleSave = async ({ profileData = {}, newImageUri = null } = {}) => {
    if (!currentUser?.uid) return;
    setLoading(true);
    try {
      let imageUrl = currentUser?.image || null;
      if (newImageUri) imageUrl = await uploadToCloudinary(newImageUri);

      const updatedUser = { ...currentUser, ...profileData, image: imageUrl };
      await setDoc(doc(db, 'users', currentUser.uid), {
        fullname: updatedUser.fullname || '',
        faculty:  updatedUser.faculty  || '',
        year:     updatedUser.year     || '',
        email:    updatedUser.email    || '',
        image:    imageUrl,
      });

      setCurrentUser(updatedUser);
      setImageUri(imageUrl);
    } catch (e) {
      console.error('handleSave error:', e);
    } finally {
      setLoading(false);
    }
  };

  // ── Logout ────────────────────────────────────────────────
  const handleSetCurrentUser = (user) => {
    setCurrentUser(user);
    if (user === null) {
      setAppData(INITIAL_APP_DATA);
      setImageUri(null);
    }
  };

  // ── Loading screen ────────────────────────────────────────
  if (initializing) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#e91e8c" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {currentUser ? (
            <Stack.Screen name="Main">
              {(p) => (
                <MainTabs
                  {...p}
                  currentUser={currentUser}
                  setCurrentUser={handleSetCurrentUser}
                  appData={appData}
                  setAppData={setAppData}
                  handleSave={handleSave}
                  pickImage={pickImage}
                  imageUri={imageUri}
                  loading={loading}
                />
              )}
            </Stack.Screen>
          ) : (
            <>
              <Stack.Screen name="Login">
                {(p) => <Login {...p} setCurrentUser={handleSetCurrentUser} setAppData={setAppData} />}
              </Stack.Screen>
              <Stack.Screen name="Register">
                {(p) => <Register {...p} />}
              </Stack.Screen>
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  root:          { flex: 1, paddingTop: Constants.statusBarHeight, backgroundColor: '#fff' },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
});