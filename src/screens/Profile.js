import React, { useState } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  SafeAreaView, Modal, TextInput, Alert, Image, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';

const INITIAL_DATA = {
  classes:    { mon: [], tue: [], wed: [], thu: [], fri: [] },
  exams:      [], activities: [], studyPlans: [], urgentTasks: [],
};

const CLOUDINARY_URL    = 'https://api.cloudinary.com/v1_1/dz8ibji8v/image/upload';
const CLOUDINARY_PRESET = 'AcademicPlanner';

export default function Profile({ currentUser, setCurrentUser, appData, setAppData }) {
  const [editModal,   setEditModal]   = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [saving, setSaving]           = useState(false);
  const [form, setForm] = useState({
    fullname: currentUser?.fullname || '',
    faculty:  currentUser?.faculty  || '',
    year:     currentUser?.year     || '',
  });
  const [image, setImage] = useState(currentUser?.image || null);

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

  // ── บันทึก Profile → Firestore + Cloudinary ──
  const saveProfile = async () => {
    if (!form.fullname || !form.faculty || !form.year) {
      Alert.alert('แจ้งเตือน', 'กรุณากรอกข้อมูลให้ครบ'); return;
    }
    setSaving(true);
    try {
      let imageUrl = currentUser?.image || null;
      // ถ้ารูปเปลี่ยน (เป็น local uri ไม่ใช่ https) → อัปโหลดใหม่
      if (image && !image.startsWith('http')) {
        imageUrl = await uploadToCloudinary(image);
      } else {
        imageUrl = image;
      }

      const updatedProfile = { ...form, image: imageUrl, email: currentUser.email };
      await setDoc(doc(db, 'users', currentUser.uid), updatedProfile);

      setCurrentUser(p => ({ ...p, ...updatedProfile }));
      setEditModal(false);
      Alert.alert('✅ สำเร็จ', 'บันทึกข้อมูลเรียบร้อยแล้ว');
    } catch (e) {
      console.error('saveProfile error:', e);
      Alert.alert('❌ ผิดพลาด', 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  // ── Logout ──
  const handleLogout = async () => {
    await signOut(auth);
    setCurrentUser(null);
  };

  // ── Clear All Data ──
  const confirmClearAll = async () => {
    try {
      await setDoc(doc(db, 'users', currentUser.uid, 'appData', 'main'), INITIAL_DATA);
      setAppData(INITIAL_DATA);
      setDeleteModal(false);
      Alert.alert('ล้างข้อมูลแล้ว', 'ข้อมูลทั้งหมดถูกลบเรียบร้อย');
    } catch (e) {
      Alert.alert('ผิดพลาด', 'ลบข้อมูลไม่สำเร็จ');
    }
  };

  const totalClasses = Object.values(appData.classes || {}).flat().length;
  const stats = [
    { label: 'วิชาเรียน',   value: totalClasses,                     icon: 'book-outline' },
    { label: 'การสอบ',      value: (appData.exams || []).length,      icon: 'document-text-outline' },
    { label: 'กิจกรรม',     value: (appData.activities || []).length, icon: 'flag-outline' },
    { label: 'แผนการเรียน', value: (appData.studyPlans || []).length, icon: 'list-outline' },
  ];
  const displayImage = image || currentUser?.image;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Avatar */}
        <View style={s.heroArea}>
          <TouchableOpacity onPress={pickImage}>
            {displayImage
              ? <Image source={{ uri: displayImage }} style={s.avatar} />
              : <View style={s.avatarEmpty}><Text style={{ fontSize: 36 }}>📷</Text></View>
            }
            <View style={s.editAvatarBadge}>
              <Ionicons name="camera" size={14} color="#fff" />
            </View>
          </TouchableOpacity>
          <Text style={s.heroName}>{currentUser?.fullname || 'ชื่อผู้ใช้'}</Text>
          <Text style={s.heroSub}>
            {currentUser?.faculty || ''}{currentUser?.year ? ` • ปี ${currentUser.year}` : ''}
          </Text>
        </View>

        {/* Stats */}
        <View style={s.statsGrid}>
          {stats.map(st => (
            <View key={st.label} style={s.statItem}>
              <Ionicons name={st.icon} size={20} color="#e91e8c" />
              <Text style={s.statNum}>{st.value}</Text>
              <Text style={s.statLabel}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* Info */}
        <View style={s.infoCard}>
          <InfoRow icon="person-outline" label="ชื่อ - นามสกุล" value={currentUser?.fullname} />
          <InfoRow icon="school-outline" label="คณะ/สาขา"       value={currentUser?.faculty} />
          <InfoRow icon="layers-outline" label="ชั้นปี"          value={currentUser?.year} />
          <InfoRow icon="mail-outline"   label="อีเมล"           value={currentUser?.email} />
        </View>

        {/* Edit */}
        <TouchableOpacity style={s.editBtn} onPress={() => {
          setForm({ fullname: currentUser?.fullname || '', faculty: currentUser?.faculty || '', year: currentUser?.year || '' });
          setImage(currentUser?.image || null);
          setEditModal(true);
        }}>
          <Ionicons name="pencil-outline" size={16} color="#1565c0" />
          <Text style={s.editBtnText}> แก้ไขข้อมูล</Text>
        </TouchableOpacity>

        {/* Logout */}
        <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color="#fff" />
          <Text style={s.logoutText}> ออกจากระบบ</Text>
        </TouchableOpacity>

        {/* Danger Zone */}
        <View style={s.dangerCard}>
          <Text style={s.dangerTitle}>⚠️ DANGER ZONE</Text>
          <Text style={s.dangerDesc}>การล้างข้อมูลจะลบตารางเรียน ตารางสอบ กิจกรรม และแผนการเรียนทั้งหมด</Text>
          <TouchableOpacity style={s.deleteBtn} onPress={() => setDeleteModal(true)}>
            <Ionicons name="trash" size={16} color="#fff" />
            <Text style={s.deleteBtnText}> ลบข้อมูลทั้งหมด</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={editModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.bottomSheet}>
            <Text style={s.sheetTitle}>แก้ไขข้อมูลส่วนตัว</Text>
            <TouchableOpacity onPress={pickImage} style={{ alignSelf: 'center', marginBottom: 16 }}>
              {image
                ? <Image source={{ uri: image }} style={s.modalAvatar} />
                : <View style={[s.avatarEmpty, { width: 80, height: 80, borderRadius: 40 }]}><Text style={{ fontSize: 26 }}>📷</Text></View>
              }
            </TouchableOpacity>
            {[
              { label: 'ชื่อ - นามสกุล', key: 'fullname' },
              { label: 'คณะ/สาขา',       key: 'faculty' },
              { label: 'ชั้นปี',          key: 'year', kb: 'numeric' },
            ].map(f => (
              <View key={f.key}>
                <Text style={s.fLabel}>{f.label}</Text>
                <TextInput style={s.fInput} keyboardType={f.kb || 'default'}
                  value={form[f.key]} onChangeText={t => setForm(p => ({ ...p, [f.key]: t }))} />
              </View>
            ))}
            <View style={s.sheetBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setEditModal(false)}>
                <Text style={{ color: '#666', fontWeight: '600' }}>ยกเลิก</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={saveProfile} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: 'bold' }}>บันทึก</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Modal */}
      <Modal visible={deleteModal} transparent animationType="fade">
        <View style={s.fullOverlay}>
          <View style={s.confirmCard}>
            <Text style={s.confirmTitle}>คุณแน่ใจหรือไม่?</Text>
            <Text style={{ color: '#555', marginBottom: 16, lineHeight: 22 }}>
              ข้อมูลทั้งหมดจะถูกลบอย่างถาวรและไม่สามารถย้อนกลับได้
            </Text>
            <View style={s.confirmBtns}>
              <TouchableOpacity style={s.cancelBtn2} onPress={() => setDeleteModal(false)}>
                <Text style={{ color: '#666', fontWeight: '600' }}>ยกเลิก</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmDeleteBtn} onPress={confirmClearAll}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>ยืนยันการลบ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <View style={ir.row}>
      <Ionicons name={icon} size={18} color="#e91e8c" style={{ marginRight: 10 }} />
      <View style={{ flex: 1 }}>
        <Text style={ir.label}>{label}</Text>
        <Text style={ir.value}>{value || '–'}</Text>
      </View>
    </View>
  );
}
const ir = StyleSheet.create({
  row:   { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
  label: { fontSize: 11, color: '#aaa', marginBottom: 2 },
  value: { fontSize: 15, color: '#333', fontWeight: '500' },
});

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: '#fff' },
  scroll: { padding: 20, paddingBottom: 40 },
  heroArea: { alignItems: 'center', marginBottom: 20 },
  avatar:   { width: 110, height: 110, borderRadius: 55, borderWidth: 3, borderColor: '#f8bbd9' },
  avatarEmpty: {
    width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: '#f8bbd9',
    justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff5f8',
  },
  editAvatarBadge: {
    position: 'absolute', bottom: 4, right: 4, backgroundColor: '#e91e8c',
    width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center',
  },
  heroName:  { fontSize: 22, fontWeight: 'bold', color: '#222', marginTop: 12 },
  heroSub:   { fontSize: 14, color: '#888', marginTop: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  statItem:  { flex: 1, minWidth: '44%', backgroundColor: '#fce4ec', borderRadius: 14, padding: 14, alignItems: 'center', gap: 4 },
  statNum:   { fontSize: 22, fontWeight: 'bold', color: '#e91e8c' },
  statLabel: { fontSize: 12, color: '#888' },
  infoCard:  { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#fce4ec' },
  editBtn:   { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', backgroundColor: '#e3f2fd', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, marginBottom: 14 },
  editBtnText: { color: '#1565c0', fontWeight: '600', fontSize: 14 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#7c3aed', borderRadius: 12, padding: 14, marginBottom: 24 },
  logoutText:{ color: '#fff', fontWeight: 'bold', fontSize: 15 },
  dangerCard:  { borderWidth: 2, borderColor: '#e53935', borderRadius: 16, padding: 18 },
  dangerTitle: { fontSize: 18, fontWeight: 'bold', color: '#e53935', marginBottom: 8 },
  dangerDesc:  { fontSize: 13, color: '#c62828', lineHeight: 20, marginBottom: 16 },
  deleteBtn:   { backgroundColor: '#e53935', borderRadius: 10, padding: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  deleteBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  modalOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  bottomSheet:   { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  sheetTitle:    { fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 },
  modalAvatar:   { width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: '#f8bbd9' },
  fLabel:        { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  fInput:        { backgroundColor: '#fce4ec', borderRadius: 10, padding: 12, fontSize: 15 },
  sheetBtns:     { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 20 },
  cancelBtn:     { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 10, backgroundColor: '#f5f5f5' },
  saveBtn:       { paddingHorizontal: 28, paddingVertical: 11, borderRadius: 10, backgroundColor: '#e91e8c' },
  fullOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  confirmCard:   { backgroundColor: '#fff', borderRadius: 20, padding: 24 },
  confirmTitle:  { fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 12 },
  confirmBtns:   { flexDirection: 'row', gap: 10, marginTop: 12 },
  cancelBtn2:    { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: '#f5f5f5', alignItems: 'center' },
  confirmDeleteBtn: { flex: 2, paddingVertical: 12, borderRadius: 10, backgroundColor: '#e53935', alignItems: 'center' },
});