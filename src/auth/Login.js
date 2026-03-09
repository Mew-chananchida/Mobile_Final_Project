import React, { useState } from 'react';
import {
  StyleSheet, Text, TextInput, TouchableOpacity, View,
  Alert, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';

export default function Login({ navigation, setCurrentUser, setAppData }) {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [User, setUser]         = useState(null);

  const handleLogin = async () => {
    if (!email || !password) { Alert.alert('แจ้งเตือน', 'กรุณากรอกอีเมลและรหัสผ่าน'); return; }
    setLoading(true);
    try {
      // ── Firebase Auth Login ──
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const uid  = cred.user.uid;

      // ── โหลด profile จาก Firestore ──
      const snap = await getDoc(doc(db, 'users', uid));
      const profile = snap.exists() ? snap.data() : {};
      setCurrentUser({ uid, email: cred.user.email, ...profile });

      // ── โหลด appData ──
      const dataSnap = await getDoc(doc(db, 'users', uid, 'appData', 'main'));
      if (dataSnap.exists() && setAppData) setAppData(dataSnap.data());

    } catch (error) {
      const msg = error.code === 'auth/invalid-credential'
        ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
        : 'เกิดข้อผิดพลาด กรุณาลองใหม่';
      Alert.alert('เข้าสู่ระบบไม่สำเร็จ', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <View style={s.logoArea}>
            <View style={s.logoCircle}>
              <Ionicons name="school" size={50} color="#fff" />
            </View>
            <Text style={s.appName}>StudySync</Text>
            <Text style={s.appSub}>Academic Life Planner</Text>
          </View>

          <View style={s.card}>
            <Text style={s.title}>เข้าสู่ระบบ</Text>

            <Text style={s.label}>อีเมล</Text>
            <TextInput
              style={s.input} placeholder="example@email.com" placeholderTextColor="#ddd"
              keyboardType="email-address" autoCapitalize="none"
              value={email} onChangeText={setEmail}
            />

            <Text style={s.label}>รหัสผ่าน</Text>
            <View>
              <TextInput
                style={s.input} placeholder="รหัสผ่าน" placeholderTextColor="#ddd"
                secureTextEntry={!showPass} value={password} onChangeText={setPassword}
              />
              <TouchableOpacity style={s.eyeBtn} onPress={() => setShowPass(v => !v)}>
                <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color="#bbb" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={[s.btn, loading && { opacity: 0.7 }]} onPress={handleLogin} disabled={loading}>
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.btnText}>เข้าสู่ระบบ</Text>
              }
            </TouchableOpacity>

            <View style={s.row}>
              <Text style={s.grayText}>ยังไม่มีบัญชี? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={s.linkText}>ลงทะเบียน</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: '#fce4ec' },
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logoArea:  { alignItems: 'center', marginBottom: 32 },
  logoCircle: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: '#e91e8c',
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
    shadowColor: '#e91e8c', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4, shadowRadius: 10, elevation: 8,
  },
  appName: { fontSize: 28, fontWeight: 'bold', color: '#c2185b' },
  appSub:  { fontSize: 13, color: '#ad1457', marginTop: 4 },
  card: {
    backgroundColor: '#fff', borderRadius: 20, padding: 24, width: '100%',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  title:    { fontSize: 22, fontWeight: 'bold', color: '#333', marginBottom: 20 },
  label:    { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 4 },
  input:    { backgroundColor: '#fce4ec', borderRadius: 10, padding: 13, fontSize: 15, color: '#333', marginBottom: 14 },
  eyeBtn:   { position: 'absolute', right: 14, top: 14 },
  btn:      { backgroundColor: '#e91e8c', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 6 },
  btnText:  { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  row:      { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  grayText: { color: '#888', fontSize: 14 },
  linkText: { color: '#e91e8c', fontWeight: 'bold', fontSize: 14 },
});