import React, { useState } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  SafeAreaView, Modal, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TimePicker from '../components/TimePicker';
import DatePicker from '../components/DatePicker';

const todayDate = new Date();
const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

const EMPTY_ACT = { name: '', date: todayStr, time: '09:00', endTime: '16:00', location: '' };
const EMPTY_PLAN = { name: '', subject: '', date: todayStr, time: '18:00', endTime: '20:00' };

function formatDateTH(d) {
  try { return new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return d; }
}

function toMins(t = '') { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); }
function hasOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(e1) > toMins(s2);
}
function getDayKey(date) {
  const day = new Date(date).getDay(); // 0-6
  const map = {
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
  };
  return map[day] || null;
}

function getAllConflicts({ date, time, endTime }, appData, exclude = {}) {
  const conflicts = [];

  // 🔵 EXAMS
  (appData.exams || []).forEach(exam => {
    if (
      exam.date === date &&
      exam.id !== exclude.examId &&
      hasOverlap(time, endTime, exam.time, exam.endTime)
    ) {
      conflicts.push(`📝 สอบ ${exam.subject} (${exam.time}-${exam.endTime})`);
    }
  });

  // 🟡 CLASSES
  const dayKey = getDayKey(date);
  if (dayKey && appData.classes?.[dayKey]) {
    appData.classes[dayKey].forEach(cls => {
      if (
        cls.id !== exclude.classId &&
        hasOverlap(time, endTime, cls.time, cls.endTime)
      ) {
        conflicts.push(`📚 เรียน ${cls.subject} (${cls.time}-${cls.endTime})`);
      }
    });
  }

  // 🟢 ACTIVITIES
  (appData.activities || []).forEach(act => {
    if (
      act.date === date &&
      act.id !== exclude.activityId &&
      hasOverlap(time, endTime, act.time, act.endTime)
    ) {
      conflicts.push(`🎯 กิจกรรม ${act.name} (${act.time}-${act.endTime})`);
    }
  });

  // 🟣 STUDY PLANS
  (appData.studyPlans || []).forEach(plan => {
    if (
      plan.date === date &&
      plan.id !== exclude.planId &&
      hasOverlap(time, endTime, plan.time, plan.endTime)
    ) {
      conflicts.push(`📖 แผน ${plan.name} (${plan.time}-${plan.endTime})`);
    }
  });

  return conflicts;
}

export default function Planner({ appData, setAppData }) {
  const [tab, setTab] = useState('activity');
  const [actModal, setActModal] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [actForm, setActForm] = useState(EMPTY_ACT);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN);
  const [editActId, setEditActId] = useState(null);
  const [editPlanId, setEditPlanId] = useState(null);

  // TimePicker
  const [tpVisible, setTpVisible] = useState(false);
  const [tpTarget, setTpTarget] = useState(null);

  // DatePicker
  const [dpVisible, setDpVisible] = useState(false);
  const [dpTarget, setDpTarget] = useState(null); // 'act' | 'plan'

  const { activities, studyPlans } = appData;

  const openTP = (form, field) => { setTpTarget({ form, field }); setTpVisible(true); };
  const onTPConfirm = (val) => {
    if (!tpTarget) return;
    if (tpTarget.form === 'act') setActForm(p => ({ ...p, [tpTarget.field]: val }));
    else setPlanForm(p => ({ ...p, [tpTarget.field]: val }));
    setTpVisible(false);
  };

  const openDP = (form) => { setDpTarget(form); setDpVisible(true); };
  const onDPConfirm = (val) => {
    if (dpTarget === 'act') setActForm(p => ({ ...p, date: val }));
    else setPlanForm(p => ({ ...p, date: val }));
    setDpVisible(false);
  };

  const tpValue = tpTarget ? (tpTarget.form === 'act' ? actForm[tpTarget.field] : planForm[tpTarget.field]) : '08:00';
  const dpValue = dpTarget === 'act' ? actForm.date : planForm.date;

  // ─── ACTIVITY CRUD ───
  const saveActivity = () => {
    if (!actForm.name) { Alert.alert('แจ้งเตือน', 'กรุณาระบุชื่อกิจกรรม'); return; }
    if (!actForm.date) { Alert.alert('แจ้งเตือน', 'กรุณาเลือกวันที่จัด'); return; }
    if (toMins(actForm.endTime) <= toMins(actForm.time)) {
      Alert.alert('แจ้งเตือน', 'เวลาจบต้องมากกว่าเวลาเริ่ม'); return;
    }
    // ── Conflict Detection ──
    const conflicts = getAllConflicts(
      actForm,
      appData,
      { activityId: editActId }
    );

    if (conflicts.length > 0) {
      Alert.alert(
        '⚠️ เวลาทับซ้อน',
        `ช่วงเวลานี้ชนกับ:\n\n${conflicts.join('\n')}\n\nกรุณาเลือกเวลาใหม่`,
        [{ text: 'ตกลง' }]
      );
      return;
    }
    setAppData(p => ({
      ...p,
      activities: editActId
        ? p.activities.map(a => a.id === editActId ? { ...actForm, id: editActId, done: a.done } : a)
        : [...p.activities, { ...actForm, id: Date.now(), done: false }],
    }));
    setActForm(EMPTY_ACT); setEditActId(null); setActModal(false);
  };

  const deleteActivity = (id) =>
    Alert.alert('ลบกิจกรรม', 'ต้องการลบกิจกรรมนี้ใช่ไหม?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ', style: 'destructive', onPress: () =>
          setAppData(p => ({ ...p, activities: p.activities.filter(a => a.id !== id) }))
      },
    ]);

  const toggleActivity = (id) =>
    setAppData(p => ({ ...p, activities: p.activities.map(a => a.id === id ? { ...a, done: !a.done } : a) }));

  const savePlan = () => {
    if (!planForm.name) {
      Alert.alert('แจ้งเตือน', 'กรุณาระบุชื่อแผน');
      return;
    }

    if (!planForm.date) {
      Alert.alert('แจ้งเตือน', 'กรุณาเลือกวันที่');
      return;
    }

    if (toMins(planForm.endTime) <= toMins(planForm.time)) {
      Alert.alert('แจ้งเตือน', 'เวลาจบต้องมากกว่าเวลาเริ่ม');
      return;
    }

    // 🔥 FULL CONFLICT CHECK (ชนทุกอย่าง)
    const conflicts = getAllConflicts(
      planForm,
      appData,
      { planId: editPlanId } // กันชนตัวเองตอน edit
    );

    if (conflicts.length > 0) {
      Alert.alert(
        '⚠️ เวลาทับซ้อน',
        `ช่วงเวลานี้ชนกับ:\n\n${conflicts.join('\n')}\n\nกรุณาเลือกเวลาใหม่`,
        [{ text: 'ตกลง' }]
      );
      return;
    }

    setAppData(p => ({
      ...p,
      studyPlans: editPlanId
        ? p.studyPlans.map(pl =>
          pl.id === editPlanId
            ? { ...planForm, id: editPlanId, done: pl.done }
            : pl
        )
        : [...p.studyPlans, { ...planForm, id: Date.now(), done: false }],
    }));

    setPlanForm(EMPTY_PLAN);
    setEditPlanId(null);
    setPlanModal(false);
  };

  const deletePlan = (id) =>
    Alert.alert('ลบแผน', 'ต้องการลบแผนการเรียนนี้ใช่ไหม?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ', style: 'destructive', onPress: () =>
          setAppData(p => ({ ...p, studyPlans: p.studyPlans.filter(pl => pl.id !== id) }))
      },
    ]);

  const togglePlan = (id) =>
    setAppData(p => ({ ...p, studyPlans: p.studyPlans.map(pl => pl.id === id ? { ...pl, done: !pl.done } : pl) }));

  const doneCount = (list) => list.filter(x => x.done).length;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.tabRow}>
        <TouchableOpacity style={[s.tabBtn, tab === 'activity' && s.tabActive]} onPress={() => setTab('activity')}>
          <Text style={[s.tabText, tab === 'activity' && s.tabActiveText]}>🎯 กิจกรรมนอกหลักสูตร</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.tabBtn, tab === 'plan' && s.tabActive]} onPress={() => setTab('plan')}>
          <Text style={[s.tabText, tab === 'plan' && s.tabActiveText]}>📖 แผนการอ่าน</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ══ ACTIVITY TAB ══ */}
        {tab === 'activity' ? (
          <>
            {activities.length > 0 && (
              <View style={s.progressBar}>
                <Text style={s.progressText}>เสร็จแล้ว {doneCount(activities)}/{activities.length}</Text>
                <View style={s.barBg}>
                  <View style={[s.barFill, { width: `${(doneCount(activities) / activities.length) * 100}%` }]} />
                </View>
              </View>
            )}

            {activities.map(act => (
              <View key={act.id} style={[s.itemCard, act.done && s.itemCardDone]}>
                <TouchableOpacity onPress={() => toggleActivity(act.id)} style={{ marginRight: 12 }}>
                  <Ionicons
                    name={act.done ? 'checkmark-circle' : 'radio-button-off-outline'}
                    size={28} color={act.done ? '#4caf50' : '#ddd'}
                  />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={[s.itemName, act.done && s.strikeText]}>{act.name}</Text>
                  <Text style={s.itemSub}>📅 {formatDateTH(act.date)}</Text>
                  <Text style={s.itemSub}>🕐 {act.time} – {act.endTime}</Text>
                  {act.location ? <Text style={s.itemSub}>📍 {act.location}</Text> : null}
                </View>
                <View style={s.cardBtns}>
                  <TouchableOpacity
                    onPress={() => { setActForm({ ...act }); setEditActId(act.id); setActModal(true); }}
                    style={s.iconBtn}>
                    <Ionicons name="pencil-outline" size={16} color="#888" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteActivity(act.id)} style={s.iconBtn}>
                    <Ionicons name="trash-outline" size={16} color="#ffab91" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <TouchableOpacity style={s.addCard} onPress={() => { setActForm(EMPTY_ACT); setEditActId(null); setActModal(true); }}>
              <Ionicons name="add-circle-outline" size={22} color="#bbb" />
              <Text style={s.addCardText}> เพิ่มกิจกรรมนอกหลักสูตร</Text>
            </TouchableOpacity>
          </>
        ) : (
          /* ══ PLAN TAB ══ */
          <>
            {studyPlans.length > 0 && (
              <View style={s.progressBar}>
                <Text style={s.progressText}>เสร็จแล้ว {doneCount(studyPlans)}/{studyPlans.length}</Text>
                <View style={s.barBg}>
                  <View style={[s.barFill, { width: `${(doneCount(studyPlans) / studyPlans.length) * 100}%`, backgroundColor: '#7c4dff' }]} />
                </View>
              </View>
            )}

            {studyPlans.map(pl => (
              <View key={pl.id} style={[s.itemCard, pl.done && s.itemCardDone]}>
                <TouchableOpacity onPress={() => togglePlan(pl.id)} style={{ marginRight: 12 }}>
                  <Ionicons
                    name={pl.done ? 'checkmark-circle' : 'radio-button-off-outline'}
                    size={28} color={pl.done ? '#7c4dff' : '#ddd'}
                  />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={[s.itemName, pl.done && s.strikeText]}>{pl.name}</Text>
                  {pl.subject ? <Text style={s.itemSub}>📚 {pl.subject}</Text> : null}
                  <Text style={s.itemSub}>📅 {formatDateTH(pl.date)}</Text>
                  <Text style={s.itemSub}>🕐 {pl.time} – {pl.endTime}</Text>
                </View>
                <View style={s.cardBtns}>
                  <TouchableOpacity
                    onPress={() => { setPlanForm({ ...pl }); setEditPlanId(pl.id); setPlanModal(true); }}
                    style={s.iconBtn}>
                    <Ionicons name="pencil-outline" size={16} color="#888" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deletePlan(pl.id)} style={s.iconBtn}>
                    <Ionicons name="trash-outline" size={16} color="#ffab91" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <TouchableOpacity style={s.addCard} onPress={() => { setPlanForm(EMPTY_PLAN); setEditPlanId(null); setPlanModal(true); }}>
              <Ionicons name="add-circle-outline" size={22} color="#bbb" />
              <Text style={s.addCardText}> เพิ่มแผนการอ่านหนังสือ</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* ─── ACTIVITY MODAL ─── */}
      <Modal visible={actModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={s.bottomSheet}>
              <Text style={s.sheetTitle}>{editActId ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรมนอกหลักสูตร'}</Text>

              <Text style={s.fLabel}>ชื่อกิจกรรม *</Text>
              <TextInput style={s.fInput} value={actForm.name}
                onChangeText={t => setActForm(p => ({ ...p, name: t }))} />

              <Text style={s.fLabel}>วันที่จัด *</Text>
              <TouchableOpacity style={s.dateBtn} onPress={() => openDP('act')}>
                <Ionicons name="calendar-outline" size={16} color="#e91e8c" />
                <Text style={s.dateBtnText}>
                  {actForm.date ? `  ${formatDateTH(actForm.date)}` : '  เลือกวันที่'}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาเริ่ม</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('act', 'time')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {actForm.time}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาจบ</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('act', 'endTime')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {actForm.endTime}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={s.fLabel}>สถานที่</Text>
              <TextInput style={s.fInput} value={actForm.location}
                onChangeText={t => setActForm(p => ({ ...p, location: t }))} />

              <View style={s.sheetBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setActModal(false); setActForm(EMPTY_ACT); setEditActId(null); }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>ยกเลิก</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={saveActivity}>
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>{editActId ? 'บันทึก' : 'เพิ่ม'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ─── PLAN MODAL ─── */}
      <Modal visible={planModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={s.bottomSheet}>
              <Text style={s.sheetTitle}>{editPlanId ? 'แก้ไขแผนการเรียน' : 'เพิ่มแผนการอ่านหนังสือ'}</Text>

              <Text style={s.fLabel}>ชื่อแผน *</Text>
              <TextInput style={s.fInput} value={planForm.name}
                onChangeText={t => setPlanForm(p => ({ ...p, name: t }))} />

              <Text style={s.fLabel}>ชื่อรายวิชา</Text>
              <TextInput style={s.fInput} value={planForm.subject}
                onChangeText={t => setPlanForm(p => ({ ...p, subject: t }))} />

              <Text style={s.fLabel}>วันที่ทำ *</Text>
              <TouchableOpacity style={s.dateBtn} onPress={() => openDP('plan')}>
                <Ionicons name="calendar-outline" size={16} color="#e91e8c" />
                <Text style={s.dateBtnText}>
                  {planForm.date ? `  ${formatDateTH(planForm.date)}` : '  เลือกวันที่'}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาเริ่ม</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('plan', 'time')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {planForm.time}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาจบ</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('plan', 'endTime')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {planForm.endTime}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.sheetBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setPlanModal(false); setPlanForm(EMPTY_PLAN); setEditPlanId(null); }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>ยกเลิก</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={savePlan}>
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>{editPlanId ? 'บันทึก' : 'เพิ่ม'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ─── TIME PICKER ─── */}
      <TimePicker
        visible={tpVisible}
        value={tpValue}
        title={tpTarget?.field === 'time' ? 'เลือกเวลาเริ่ม' : 'เลือกเวลาจบ'}
        onConfirm={onTPConfirm}
        onCancel={() => setTpVisible(false)}
      />

      {/* ─── DATE PICKER ─── */}
      <DatePicker
        visible={dpVisible}
        value={dpValue}
        title={dpTarget === 'act' ? 'เลือกวันที่จัดกิจกรรม' : 'เลือกวันที่อ่านหนังสือ'}
        onConfirm={onDPConfirm}
        onCancel={() => setDpVisible(false)}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  tabRow: { flexDirection: 'row', padding: 14, gap: 8 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 20, backgroundColor: '#f5f5f5', alignItems: 'center' },
  tabActive: { backgroundColor: '#fce4ec' },
  tabText: { fontSize: 13, color: '#888', fontWeight: '600' },
  tabActiveText: { color: '#e91e8c' },
  scroll: { padding: 14, paddingBottom: 30 },
  progressBar: { marginBottom: 14 },
  progressText: { fontSize: 13, color: '#888', marginBottom: 6 },
  barBg: { height: 8, backgroundColor: '#f0f0f0', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: '#4caf50', borderRadius: 4 },
  itemCard: {
    backgroundColor: '#fce4ec', borderRadius: 14, padding: 14,
    marginBottom: 8, flexDirection: 'row', alignItems: 'flex-start',
  },
  itemCardDone: { backgroundColor: '#f1f8e9', opacity: 0.85 },
  itemName: { fontSize: 15, fontWeight: 'bold', color: '#222' },
  itemSub: { fontSize: 12, color: '#666', marginTop: 3 },
  strikeText: { textDecorationLine: 'line-through', color: '#aaa' },
  cardBtns: { gap: 4 },
  iconBtn: { padding: 6, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.7)', marginBottom: 2 },
  addCard: {
    backgroundColor: '#f5f5f5', borderRadius: 14, padding: 22,
    alignItems: 'center', flexDirection: 'row', justifyContent: 'center',
  },
  addCardText: { color: '#bbb', fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  bottomSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  sheetTitle: { fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 },
  fLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  fInput: { backgroundColor: '#fce4ec', borderRadius: 10, padding: 12, fontSize: 15 },
  timeBtn: { backgroundColor: '#fce4ec', borderRadius: 10, padding: 13, flexDirection: 'row', alignItems: 'center' },
  timeBtnText: { fontSize: 16, color: '#e91e8c', fontWeight: '700' },
  dateBtn: { backgroundColor: '#fce4ec', borderRadius: 10, padding: 13, flexDirection: 'row', alignItems: 'center' },
  dateBtnText: { fontSize: 15, color: '#e91e8c', fontWeight: '600', flex: 1 },
  sheetBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 20 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 10, backgroundColor: '#f5f5f5' },
  saveBtn: { paddingHorizontal: 28, paddingVertical: 11, borderRadius: 10, backgroundColor: '#e91e8c' },
});