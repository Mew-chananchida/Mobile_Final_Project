import React, { useState } from 'react';
import {
  StyleSheet, Text, TextInput, TouchableOpacity, View,
  Alert, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Image, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';

const CLOUDINARY_URL    = 'https://api.cloudinary.com/v1_1/dz8ibji8v/image/upload';
const CLOUDINARY_PRESET = 'AcademicPlanner';

export default function Register({ navigation }) {
  const [image, setImage]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm]     = useState({
    fullname: '', faculty: '', year: '', email: '', password: '', confirmpassword: '',
  });

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const r = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!r.canceled) setImage(r.assets[0].uri);
  };

  const uploadToCloudinary = async (uri) => {
    const formData = new FormData();
    formData.append('file', { uri, type: 'image/jpeg', name: 'profile.jpg' });
    formData.append('upload_preset', CLOUDINARY_PRESET);
    const res  = await fetch(CLOUDINARY_URL, { method: 'POST', body: formData });
    const data = await res.json();
    return data.secure_url || null;
  };

  const submit = async () => {
    const { fullname, faculty, year, email, password, confirmpassword } = form;
    if (!fullname || !faculty || !year || !email || !password || !confirmpassword) {
      Alert.alert('แจ้งเตือน', 'กรุณากรอกข้อมูลให้ครบทุกช่อง'); return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) { Alert.alert('ผิดพลาด', 'รูปแบบอีเมลไม่ถูกต้อง'); return; }
    if (password.length < 6) { Alert.alert('ผิดพลาด', 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'); return; }
    if (password !== confirmpassword) { Alert.alert('ผิดพลาด', 'รหัสผ่านไม่ตรงกัน'); return; }

    setLoading(true);
    try {
      // ── สร้าง Firebase Auth User ──
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const uid  = cred.user.uid;

      // ── อัปโหลดรูป (ถ้ามี) ──
      let imageUrl = null;
      if (image) imageUrl = await uploadToCloudinary(image);

      // ── บันทึก profile ลง Firestore ──
      await setDoc(doc(db, 'users', uid), {
        fullname, faculty, year, email, image: imageUrl, createdAt: new Date(),
      });

      Alert.alert('สำเร็จ', 'ลงทะเบียนเรียบร้อยแล้ว', [
        { text: 'ตกลง', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (error) {
      const msg = error.code === 'auth/email-already-in-use'
        ? 'อีเมลนี้ถูกใช้งานแล้ว'
        : 'เกิดข้อผิดพลาด กรุณาลองใหม่';
      Alert.alert('ลงทะเบียนไม่สำเร็จ', msg);
    } finally {
      setLoading(false);
    }
  };

  const FIELDS = [
    { label: 'ชื่อ - นามสกุล',  key: 'fullname' },
    { label: 'คณะ/สาขา',        key: 'faculty' },
    { label: 'ชั้นปี',           key: 'year',            kb: 'numeric' },
    { label: 'อีเมล',            key: 'email',           kb: 'email-address', cap: 'none' },
    { label: 'รหัสผ่าน',        key: 'password',        secure: true },
    { label: 'ยืนยันรหัสผ่าน', key: 'confirmpassword', secure: true },
  ];

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={pickImage} style={s.avatarWrap}>
            {image
              ? <Image source={{ uri: image }} style={s.avatar} />
              : <View style={s.avatarEmpty}><Text style={{ fontSize: 36 }}>📷</Text></View>
            }
          </TouchableOpacity>

          <View style={s.card}>
            {FIELDS.map(f => (
              <View key={f.key}>
                <Text style={s.label}>{f.label}</Text>
                <TextInput
                  style={s.input}
                  secureTextEntry={f.secure}
                  keyboardType={f.kb || 'default'}
                  autoCapitalize={f.cap || 'words'}
                  value={form[f.key]}
                  onChangeText={t => set(f.key, t)}
                />
              </View>
            ))}
          </View>

          <TouchableOpacity style={[s.btn, loading && { opacity: 0.7 }]} onPress={submit} disabled={loading}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.btnText}>บันทึกข้อมูล</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Login')} style={{ marginTop: 14 }}>
            <Text style={s.link}>มีบัญชีแล้ว? เข้าสู่ระบบ</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: '#fff' },
  container:  { flexGrow: 1, alignItems: 'center', padding: 24, paddingTop: 20 },
  avatarWrap: { marginBottom: 18 },
  avatar:     { width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: '#f8bbd9' },
  avatarEmpty: {
    width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: '#f8bbd9',
    justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff5f8',
  },
  card:    { backgroundColor: '#fce4ec', borderRadius: 18, padding: 20, width: '100%', marginBottom: 24 },
  label:   { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6, marginTop: 10 },
  input:   { backgroundColor: '#fff', borderRadius: 10, padding: 13, fontSize: 15, color: '#333' },
  btn:     { backgroundColor: '#e91e8c', borderRadius: 20, paddingHorizontal: 44, paddingVertical: 13 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  link:    { color: '#e91e8c', fontSize: 14, marginTop: 4 },
});