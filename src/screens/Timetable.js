import React, { useState } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  SafeAreaView, Modal, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TimePicker from '../components/TimePicker';
import DatePicker from '../components/DatePicker';

const DAYS = [
  { label: 'จันทร์', key: 'mon', bg: '#fffde7', accent: '#f9a825' },
  { label: 'อังคาร', key: 'tue', bg: '#fce4ec', accent: '#e91e8c' },
  { label: 'พุธ', key: 'wed', bg: '#e8f5e9', accent: '#388e3c' },
  { label: 'พฤหัสบดี', key: 'thu', bg: '#fff3e0', accent: '#e65100' },
  { label: 'ศุกร์', key: 'fri', bg: '#e3f2fd', accent: '#1565c0' },
];

const todayDate = new Date();
const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

const EMPTY_CLS = { subject: '', code: '', room: '', day: 'mon', time: '08:00', endTime: '10:00' };
const EMPTY_EXAM = { subject: '', code: '', room: '', date: todayStr, time: '09:00', endTime: '12:00', note: '' };

function toMins(t = '') {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function hasOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(e1) > toMins(s2);
}

function findClassConflicts(classList, startTime, endTime, excludeId = null) {
  return classList.filter(c =>
    c.id !== excludeId &&
    hasOverlap(startTime, endTime, c.time, c.endTime)
  );
}

function formatDateTH(d) {
  try {
    return new Date(d).toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return d;
  }
}

function getDaysUntil(dateStr) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const t = new Date(dateStr); t.setHours(0, 0, 0, 0);
  return Math.round((t - now) / 86400000);
}

export default function Timetable({ appData, setAppData }) {
  const [tab, setTab] = useState('class');
  const [clsModal, setClsModal] = useState(false);
  const [examModal, setExamModal] = useState(false);
  const [clsForm, setClsForm] = useState(EMPTY_CLS);
  const [examForm, setExamForm] = useState(EMPTY_EXAM);
  const [editClsId, setEditClsId] = useState(null);
  const [editExamId, setEditExamId] = useState(null);

  const [tpVisible, setTpVisible] = useState(false);
  const [tpTarget, setTpTarget] = useState(null);
  const [dpVisible, setDpVisible] = useState(false);

  const { classes, exams } = appData;

  const openTP = (form, field) => {
    setTpTarget({ form, field });
    setTpVisible(true);
  };

  const onTPConfirm = (val) => {
    if (!tpTarget) return;
    if (tpTarget.form === 'cls') {
      setClsForm(p => ({ ...p, [tpTarget.field]: val }));
    } else {
      setExamForm(p => ({ ...p, [tpTarget.field]: val }));
    }
    setTpVisible(false);
  };

  const onDPConfirm = (val) => {
    setExamForm(p => ({ ...p, date: val }));
    setDpVisible(false);
  };

  const tpValue = tpTarget
    ? (tpTarget.form === 'cls'
      ? clsForm[tpTarget.field]
      : examForm[tpTarget.field])
    : '08:00';

  /* ================= CLASS ================= */

  const saveClass = () => {
    if (!clsForm.subject) {
      Alert.alert('แจ้งเตือน', 'กรุณาระบุชื่อวิชา');
      return;
    }

    if (toMins(clsForm.endTime) <= toMins(clsForm.time)) {
      Alert.alert('แจ้งเตือน', 'เวลาจบต้องมากกว่าเวลาเริ่ม');
      return;
    }

    const dayList = appData.classes[clsForm.day] || [];
    const conflicts = findClassConflicts(
      dayList,
      clsForm.time,
      clsForm.endTime,
      editClsId
    );

    if (conflicts.length > 0) {
      const names = conflicts
        .map(c => `• ${c.subject} (${c.time}–${c.endTime})`)
        .join('\n');

      Alert.alert(
        '⚠️ เวลาซ้อนทับ!',
        `เวลาที่เลือกทับซ้อนกับวิชาที่มีอยู่แล้ว:\n\n${names}\n\nกรุณาเลือกเวลาอื่น`,
        [{ text: 'ตกลง' }]
      );
      return;
    }

    setAppData(prev => {
      const list = prev.classes[clsForm.day] || [];
      const updated = editClsId
        ? list.map(c =>
          c.id === editClsId
            ? { ...clsForm, id: editClsId }
            : c
        )
        : [...list, { ...clsForm, id: Date.now() }];

      return {
        ...prev,
        classes: {
          ...prev.classes,
          [clsForm.day]: updated
        }
      };
    });

    setClsForm(EMPTY_CLS);
    setEditClsId(null);
    setClsModal(false);
  };

  const deleteClass = (day, id) => {
    const cls = (appData.classes[day] || []).find(c => c.id === id);
    if (!cls) return;

    // ── หาวิชาที่มีชื่อ+รหัสเดียวกันในทุกวัน ──
    const isSameSubject = (c) =>
      c.subject === cls.subject &&
      (cls.code ? c.code === cls.code : true);

    const allDays = ['mon', 'tue', 'wed', 'thu', 'fri'];
    const linkedClassCount = allDays.reduce((acc, d) => {
      return acc + (appData.classes[d] || []).filter(c => c.id !== id && isSameSubject(c)).length;
    }, 0);

    const linkedExams = (appData.exams || [])
      .filter(e => e.subject === cls.subject && (cls.code ? e.code === cls.code : true));

    const linkedPlans = (appData.studyPlans || [])
      .filter(p => p.subject === cls.subject);

    const linkedActivities = (appData.activities || [])
      .filter(a =>
        a.subject === cls.subject ||
        (!a.subject &&
          typeof a.name === 'string' &&
          a.name.toLowerCase().includes(cls.subject.toLowerCase()))
      );

    const codeLabel = cls.code ? ` (${cls.code})` : '';
    const cascadeParts = [];
    if (linkedClassCount > 0) cascadeParts.push(`• วิชาเดียวกันวันอื่น ${linkedClassCount} รายการ`);
    if (linkedExams.length > 0) cascadeParts.push(`• ตารางสอบ ${linkedExams.length} รายการ`);
    if (linkedPlans.length > 0) cascadeParts.push(`• แผนการอ่าน ${linkedPlans.length} รายการ`);
    if (linkedActivities.length > 0) cascadeParts.push(`• กิจกรรม ${linkedActivities.length} รายการ`);
    const cascadeMsg = cascadeParts.length > 0
      ? `\n\n⚠️ รายการที่จะถูกลบด้วย:\n${cascadeParts.join('\n')}`
      : '';

    Alert.alert(
      'ลบวิชา',
      `ต้องการลบวิชา "${cls.subject}${codeLabel}" ใช่ไหม?${cascadeMsg}`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ลบ',
          style: 'destructive',
          onPress: () =>
            setAppData(prev => ({
              ...prev,
              // ลบวิชาชื่อ+รหัสเดียวกันทุกวัน
              classes: Object.fromEntries(
                allDays.map(d => [
                  d,
                  (prev.classes[d] || []).filter(c => !isSameSubject(c)),
                ])
              ),
              exams: (prev.exams || [])
                .filter(e => !(e.subject === cls.subject && (cls.code ? e.code === cls.code : true))),
              studyPlans: (prev.studyPlans || [])
                .filter(p => p.subject !== cls.subject),
              activities: (prev.activities || [])
                .filter(a => {
                  const subjectMatch = a.subject === cls.subject;
                  const nameMatch = !a.subject && typeof a.name === 'string' &&
                    a.name.toLowerCase().includes(cls.subject.toLowerCase());
                  return !(subjectMatch || nameMatch);
                }),
            })),
        },
      ]
    );
  };

  /* ================= EXAM ================= */

  const saveExam = () => {
    if (!examForm.subject) {
      Alert.alert('แจ้งเตือน', 'กรุณาระบุชื่อวิชา');
      return;
    }

    if (!examForm.date) {
      Alert.alert('แจ้งเตือน', 'กรุณาเลือกวันสอบ');
      return;
    }

    if (toMins(examForm.endTime) <= toMins(examForm.time)) {
      Alert.alert('แจ้งเตือน', 'เวลาจบต้องมากกว่าเวลาเริ่ม');
      return;
    }

    const sameDay = (appData.exams || [])
      .filter(e => e.date === examForm.date && e.id !== editExamId);

    const conflicts = sameDay.filter(e =>
      hasOverlap(
        examForm.time,
        examForm.endTime,
        e.time,
        e.endTime
      )
    );

    if (conflicts.length > 0) {
      const names = conflicts
        .map(e => `• ${e.subject} (${e.time}–${e.endTime})`)
        .join('\n');

      Alert.alert(
        '⚠️ เวลาสอบซ้อนทับ!',
        `เวลาสอบทับซ้อนกับรายการที่มีอยู่แล้ว:\n\n${names}\n\nกรุณาเลือกเวลาอื่น`,
        [{ text: 'ตกลง' }]
      );
      return;
    }

    setAppData(prev => {
      if (editExamId) {
        return {
          ...prev,
          exams: prev.exams.map(e =>
            e.id === editExamId
              ? { ...examForm, id: editExamId }
              : e
          )
        };
      }

      return {
        ...prev,
        exams: [
          ...prev.exams,
          { ...examForm, id: Date.now() }
        ]
      };
    });

    setExamForm(EMPTY_EXAM);
    setEditExamId(null);
    setExamModal(false);
  };

  return (
    <SafeAreaView style={s.safe}>
      {/* ─── TAB ─── */}
      <View style={s.tabRow}>
        <TouchableOpacity style={[s.tabBtn, tab === 'class' && s.tabActive]} onPress={() => setTab('class')}>
          <Text style={[s.tabText, tab === 'class' && s.tabActiveText]}>📚 ตารางเรียน</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.tabBtn, tab === 'exam' && s.tabActive]} onPress={() => setTab('exam')}>
          <Text style={[s.tabText, tab === 'exam' && s.tabActiveText]}>📝 ตารางสอบ</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ══ CLASS TAB ══ */}
        {tab === 'class' ? (
          <>
            <TouchableOpacity style={s.addRowBtn} onPress={() => { setClsForm(EMPTY_CLS); setEditClsId(null); setClsModal(true); }}>
              <Ionicons name="add-circle" size={20} color="#e91e8c" />
              <Text style={s.addRowText}> เพิ่มวิชาเรียน</Text>
            </TouchableOpacity>

            {DAYS.map(day => {
              const list = [...(classes[day.key] || [])].sort((a, b) => toMins(a.time) - toMins(b.time));
              return (
                <View key={day.key} style={[s.dayBlock, { backgroundColor: day.bg }]}>
                  <View style={s.dayHeader}>
                    <Text style={[s.dayLabel, { color: day.accent }]}>{day.label}</Text>
                    {list.length > 0 && (
                      <View style={[s.countBadge, { borderColor: day.accent }]}>
                        <Text style={[s.countText, { color: day.accent }]}>{list.length} วิชา</Text>
                      </View>
                    )}
                  </View>
                  {list.length === 0
                    ? <Text style={s.emptyDay}>ยังไม่มีวิชาเรียนในวันนี้</Text>
                    : list.map(cls => (
                      <View key={cls.id} style={s.clsCard}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.clsName}>{cls.subject}</Text>
                          {cls.code ? <Text style={s.clsSub}>{cls.code}</Text> : null}
                          <Text style={s.clsInfo}>🕐 {cls.time} – {cls.endTime}</Text>
                          {cls.room ? <Text style={s.clsInfo}>📍 {cls.room}</Text> : null}
                        </View>
                        <View style={s.cardActions}>
                          <TouchableOpacity onPress={() => editClass(cls, day.key)} style={s.actionBtn}>
                            <Ionicons name="pencil-outline" size={16} color="#888" />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => deleteClass(day.key, cls.id)} style={s.actionBtn}>
                            <Ionicons name="trash-outline" size={16} color="#ffab91" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  }
                </View>
              );
            })}
          </>
        ) : (
          /* ══ EXAM TAB ══ */
          <>
            {(exams || []).length > 0
              ? [...exams].sort((a, b) => new Date(a.date) - new Date(b.date)).map(exam => {
                const days = getDaysUntil(exam.date);
                const countdown = days < 0 ? 'ผ่านไปแล้ว'
                  : days === 0 ? 'วันนี้!'
                    : days === 1 ? 'พรุ่งนี้'
                      : `อีก ${days} วัน`;
                return (
                  <View key={exam.id} style={s.examCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.clsName}>{exam.subject}</Text>
                      {exam.code ? <Text style={s.clsSub}>{exam.code}</Text> : null}
                      <Text style={s.clsInfo}>📅 {formatDateTH(exam.date)}</Text>
                      <Text style={s.clsInfo}>🕐 {exam.time} – {exam.endTime}</Text>
                      {exam.room ? <Text style={s.clsInfo}>📍 {exam.room}</Text> : null}
                      {exam.note ? <Text style={[s.clsInfo, { color: '#aaa' }]}>📝 {exam.note}</Text> : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <View style={[
                        s.countBadge,
                        days === 0 && { backgroundColor: '#ffcdd2', borderColor: '#e53935' },
                        days < 0 && { backgroundColor: '#eee', borderColor: '#bbb' },
                      ]}>
                        <Text style={[s.countText, days < 0 && { color: '#aaa' }, days === 0 && { color: '#b71c1c' }]}>
                          {countdown}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 4 }}>
                        <TouchableOpacity onPress={() => editExam(exam)} style={s.actionBtn}>
                          <Ionicons name="pencil-outline" size={16} color="#888" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => deleteExam(exam.id)} style={s.actionBtn}>
                          <Ionicons name="trash-outline" size={16} color="#ffab91" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
              : null
            }
            <TouchableOpacity style={s.addCard} onPress={() => { setExamForm(EMPTY_EXAM); setEditExamId(null); setExamModal(true); }}>
              <Ionicons name="add" size={20} color="#bbb" />
              <Text style={s.addCardText}> เพิ่มรายวิชาสอบ</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* ─── CLASS MODAL ─── */}
      <Modal visible={clsModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={s.bottomSheet}>
              <Text style={s.sheetTitle}>{editClsId ? 'แก้ไขวิชาเรียน' : 'เพิ่มรายวิชาเรียน'}</Text>

              <Text style={s.fLabel}>ชื่อวิชา *</Text>
              <TextInput style={s.fInput} value={clsForm.subject}
                onChangeText={t => setClsForm(p => ({ ...p, subject: t }))} />

              <Text style={s.fLabel}>รหัสวิชา</Text>
              <TextInput style={s.fInput} value={clsForm.code}
                onChangeText={t => setClsForm(p => ({ ...p, code: t }))} />

              <Text style={s.fLabel}>ห้องเรียน</Text>
              <TextInput style={s.fInput} value={clsForm.room}
                onChangeText={t => setClsForm(p => ({ ...p, room: t }))} />

              <Text style={s.fLabel}>วันเรียน</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 4 }}>
                  {DAYS.map(d => (
                    <TouchableOpacity key={d.key}
                      style={[s.dayChip, clsForm.day === d.key && { backgroundColor: d.bg, borderColor: d.accent }]}
                      onPress={() => setClsForm(p => ({ ...p, day: d.key }))}>
                      <Text style={[s.dayChipText, clsForm.day === d.key && { color: d.accent, fontWeight: 'bold' }]}>
                        {d.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาเริ่ม</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('cls', 'time')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {clsForm.time}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาจบ</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('cls', 'endTime')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {clsForm.endTime}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.sheetBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setClsModal(false); setClsForm(EMPTY_CLS); setEditClsId(null); }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>ยกเลิก</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={saveClass}>
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>{editClsId ? 'บันทึก' : 'เพิ่ม'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ─── EXAM MODAL ─── */}
      <Modal visible={examModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={s.bottomSheet}>
              <Text style={s.sheetTitle}>{editExamId ? 'แก้ไขรายวิชาสอบ' : 'เพิ่มรายวิชาสอบ'}</Text>

              <Text style={s.fLabel}>ชื่อวิชา *</Text>
              <TextInput style={s.fInput} value={examForm.subject}
                onChangeText={t => setExamForm(p => ({ ...p, subject: t }))} />

              <Text style={s.fLabel}>รหัสวิชา</Text>
              <TextInput style={s.fInput} value={examForm.code}
                onChangeText={t => setExamForm(p => ({ ...p, code: t }))} />

              <Text style={s.fLabel}>ห้องสอบ</Text>
              <TextInput style={s.fInput} value={examForm.room}
                onChangeText={t => setExamForm(p => ({ ...p, room: t }))} />

              <Text style={s.fLabel}>วันสอบ *</Text>
              <TouchableOpacity style={s.dateBtn} onPress={() => setDpVisible(true)}>
                <Ionicons name="calendar-outline" size={16} color="#e91e8c" />
                <Text style={s.dateBtnText}>
                  {examForm.date ? `  ${formatDateTH(examForm.date)}` : '  เลือกวันสอบ'}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาเริ่ม</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('exam', 'time')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {examForm.time}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fLabel}>เวลาจบ</Text>
                  <TouchableOpacity style={s.timeBtn} onPress={() => openTP('exam', 'endTime')}>
                    <Ionicons name="time-outline" size={16} color="#e91e8c" />
                    <Text style={s.timeBtnText}> {examForm.endTime}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={s.fLabel}>หมายเหตุ</Text>
              <TextInput style={[s.fInput, { height: 72, textAlignVertical: 'top' }]}
                multiline value={examForm.note}
                onChangeText={t => setExamForm(p => ({ ...p, note: t }))} />

              <View style={s.sheetBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setExamModal(false); setExamForm(EMPTY_EXAM); setEditExamId(null); }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>ยกเลิก</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={saveExam}>
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>{editExamId ? 'บันทึก' : 'เพิ่ม'}</Text>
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
        value={examForm.date}
        title="เลือกวันสอบ"
        onConfirm={onDPConfirm}
        onCancel={() => setDpVisible(false)}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  tabRow: { flexDirection: 'row', padding: 14, gap: 10 },
  tabBtn: { flex: 1, paddingVertical: 11, borderRadius: 20, backgroundColor: '#f5f5f5', alignItems: 'center' },
  tabActive: { backgroundColor: '#fce4ec' },
  tabText: { fontSize: 14, color: '#888', fontWeight: '600' },
  tabActiveText: { color: '#e91e8c' },
  scroll: { padding: 14, paddingBottom: 30 },
  addRowBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 12 },
  addRowText: { color: '#e91e8c', fontWeight: '700', fontSize: 15 },
  dayBlock: { borderRadius: 16, padding: 14, marginBottom: 10 },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  dayLabel: { fontSize: 16, fontWeight: 'bold' },
  emptyDay: { color: '#ccc', fontSize: 13, textAlign: 'center', paddingVertical: 8 },
  clsCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 6,
    flexDirection: 'row', alignItems: 'flex-start',
  },
  clsName: { fontSize: 15, fontWeight: 'bold', color: '#222' },
  clsSub: { fontSize: 12, color: '#888', marginTop: 2 },
  clsInfo: { fontSize: 12, color: '#555', marginTop: 3 },
  cardActions: { flexDirection: 'row', gap: 4, paddingLeft: 8 },
  actionBtn: { padding: 6, borderRadius: 8, backgroundColor: '#f5f5f5' },
  examCard: {
    backgroundColor: '#fce4ec', borderRadius: 14, padding: 14,
    marginBottom: 10, flexDirection: 'row', alignItems: 'flex-start',
  },
  countBadge: {
    borderWidth: 1, borderColor: '#f8bbd9', backgroundColor: '#fff',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
  },
  countText: { color: '#c2185b', fontWeight: 'bold', fontSize: 12 },
  addCard: {
    backgroundColor: '#f5f5f5', borderRadius: 14, padding: 22,
    alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginBottom: 10,
  },
  addCardText: { color: '#bbb', fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  bottomSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 36,
  },
  sheetTitle: { fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 18 },
  fLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  fInput: { backgroundColor: '#fce4ec', borderRadius: 10, padding: 12, fontSize: 15 },
  dayChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1.5, borderColor: '#eee', backgroundColor: '#fafafa',
  },
  dayChipText: { fontSize: 14, color: '#888' },
  timeBtn: { backgroundColor: '#fce4ec', borderRadius: 10, padding: 13, flexDirection: 'row', alignItems: 'center' },
  timeBtnText: { fontSize: 16, color: '#e91e8c', fontWeight: '700' },
  dateBtn: { backgroundColor: '#fce4ec', borderRadius: 10, padding: 13, flexDirection: 'row', alignItems: 'center' },
  dateBtnText: { fontSize: 15, color: '#e91e8c', fontWeight: '600', flex: 1 },
  sheetBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 20 },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 10, backgroundColor: '#f5f5f5' },
  saveBtn: { paddingHorizontal: 28, paddingVertical: 11, borderRadius: 10, backgroundColor: '#e91e8c' },
});