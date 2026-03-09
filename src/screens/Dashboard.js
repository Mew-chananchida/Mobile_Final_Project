import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  SafeAreaView, Modal, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// 0=อา, 1=จ, 2=อ, 3=พ, 4=พฤ, 5=ศ, 6=ส
const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri'];
const DAY_TH    = { mon: 'จันทร์', tue: 'อังคาร', wed: 'พุธ', thu: 'พฤหัสบดี', fri: 'ศุกร์' };

function toMins(t = '') {
  const [h, m] = t.split(':').map(Number);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
}

/**
 * คืนวิชาถัดไปที่ใกล้ที่สุด พร้อม status:
 *   'ongoing' → กำลังเรียนอยู่
 *   'today'   → วันนี้ ยังไม่ถึงเวลา
 *   'weekday' → วันอื่นในสัปดาห์
 */
function getNextClass(classes) {
  const now     = new Date();
  const dow     = now.getDay();   // 0=อา, 1=จ … 5=ศ, 6=ส
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const sorted = (key) =>
    [...(classes[key] || [])].sort((a, b) => toMins(a.time) - toMins(b.time));

  if (dow >= 1 && dow <= 5) {
    const todayKey  = DAY_ORDER[dow - 1];  // dow=1 → 'mon', dow=4 → 'thu'
    const todayList = sorted(todayKey);

    // วิชาวันนี้ที่ยังไม่จบ (endTime > ตอนนี้) เรียงแล้วดังนั้น [find] = ใกล้ที่สุด
    const upcoming = todayList.find(c => toMins(c.endTime) > nowMins);
    if (upcoming) {
      const status = toMins(upcoming.time) <= nowMins ? 'ongoing' : 'today';
      return { ...upcoming, status, dayLabel: DAY_TH[todayKey] };
    }

    // วิชาวันนี้หมดแล้ว -> หาวันถัดไป (วน จ-ศ)
    for (let i = 1; i <= 4; i++) {
      const key = DAY_ORDER[(dow - 1 + i) % 5];
      const cls = sorted(key);
      if (cls.length > 0) return { ...cls[0], status: 'weekday', dayLabel: DAY_TH[key] };
    }
  }

  // เสาร์ (6) หรืออาทิตย์ (0) -> หาวันจ-ศ ถัดไป
  for (let i = 0; i < 5; i++) {
    const key = DAY_ORDER[i];
    const cls = sorted(key);
    if (cls.length > 0) return { ...cls[0], status: 'weekday', dayLabel: DAY_TH[key] };
  }

  return null;
}

function getDaysUntil(dateStr) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const t   = new Date(dateStr); t.setHours(0, 0, 0, 0);
  return Math.round((t - now) / 86400000);
}

function formatDateTH(d) {
  try { return new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return d; }
}

export default function Dashboard({ appData, setAppData }) {
  const [quickModal, setQuickModal] = useState(false);
  const [taskTitle,  setTaskTitle]  = useState('');
  const [tick, setTick] = useState(0);
  const [timeFilter, setTimeFilter] = useState('today'); // 'today' | 'week' | 'month'

  // refresh ทุก 1 นาที เพื่ออัปเดต Next Class อัตโนมัติ
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  const { classes, exams, activities, studyPlans, urgentTasks = [] } = appData;

  const nextClass = getNextClass(classes);

  // ── Time-Travel Filter ──
  const filterDays = timeFilter === 'today' ? [0, 0] : timeFilter === 'week' ? [0, 7] : [0, 30];
  const upcomingExams = (exams || [])
    .map(e => ({ ...e, days: getDaysUntil(e.date) }))
    .filter(e => e.days >= filterDays[0] && e.days <= filterDays[1])
    .sort((a, b) => a.days - b.days);

  const upcomingActivities = (appData.activities || [])
    .map(a => ({ ...a, days: getDaysUntil(a.date) }))
    .filter(a => a.days >= filterDays[0] && a.days <= filterDays[1]);

  const upcomingPlans = (appData.studyPlans || [])
    .map(p => ({ ...p, days: getDaysUntil(p.date) }))
    .filter(p => p.days >= filterDays[0] && p.days <= filterDays[1]);

  const totalClasses = DAY_ORDER.reduce((n, k) => n + (classes[k]?.length || 0), 0);

  const addUrgent   = () => {
    if (!taskTitle.trim()) return;
    setAppData(p => ({ ...p, urgentTasks: [...(p.urgentTasks || []), { id: Date.now(), title: taskTitle.trim(), done: false }] }));
    setTaskTitle(''); setQuickModal(false);
  };
  const toggleUrgent   = (id) => setAppData(p => ({ ...p, urgentTasks: p.urgentTasks.map(t  => t.id  === id ? { ...t,  done: !t.done  } : t) }));
  const deleteUrgent   = (id) => setAppData(p => ({ ...p, urgentTasks: p.urgentTasks.filter(t => t.id !== id) }));
  const toggleActivity = (id) => setAppData(p => ({ ...p, activities:  p.activities.map(a   => a.id  === id ? { ...a,  done: !a.done  } : a) }));
  const togglePlan     = (id) => setAppData(p => ({ ...p, studyPlans:  p.studyPlans.map(pl  => pl.id === id ? { ...pl, done: !pl.done } : pl) }));

  // badge สำหรับ Next Class
  const renderBadge = (nc) => {
    if (nc.status === 'ongoing') {
      return (
        <View style={[s.badge, { backgroundColor: '#c8e6c9' }]}>
          <Text style={[s.badgeText, { color: '#1b5e20' }]}>🟢 กำลังเรียน</Text>
        </View>
      );
    }
    if (nc.status === 'today') {
      const nowMins = new Date().getHours() * 60 + new Date().getMinutes();
      const mins    = toMins(nc.time) - nowMins;
      const label   = mins < 60 ? `อีก ${mins} นาที` : `อีก ${Math.floor(mins / 60)} ชม.`;
      return (
        <View style={[s.badge, { backgroundColor: '#fff9c4' }]}>
          <Text style={[s.badgeText, { color: '#e65100' }]}>⏰ {label}</Text>
        </View>
      );
    }
    return (
      <View style={s.badge}>
        <Text style={s.badgeText}>วัน{nc.dayLabel}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.headerTitle}>📚 StudySync</Text>
        <TouchableOpacity style={s.quickBtn} onPress={() => setQuickModal(true)}>
          <Ionicons name="add" size={18} color="#e91e8c" />
          <Text style={s.quickBtnText}> งานด่วน</Text>
        </TouchableOpacity>
      </View>

      {/* ── Time-Travel Filter ── */}
      <View style={s.filterRow}>
        {[
          { key: 'today', label: '📅 วันนี้' },
          { key: 'week',  label: '🗓️ สัปดาห์นี้' },
          { key: 'month', label: '📆 เดือนนี้' },
        ].map(f => (
          <TouchableOpacity
            key={f.key}
            style={[s.filterChip, timeFilter === f.key && s.filterChipActive]}
            onPress={() => setTimeFilter(f.key)}
          >
            <Text style={[s.filterChipText, timeFilter === f.key && s.filterChipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* NEXT CLASS */}
        <View style={s.section}>
          <Text style={s.secTitle}>🕐 Next Class</Text>
          {nextClass ? (
            <View style={[s.card, nextClass.status === 'ongoing' && s.cardOngoing]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={s.bigText}>{nextClass.subject}</Text>
                  {nextClass.code ? <Text style={s.subText}>{nextClass.code}</Text> : null}
                  <Text style={s.infoText}>🕐 {nextClass.time} – {nextClass.endTime}</Text>
                  {nextClass.room ? <Text style={s.infoText}>📍 {nextClass.room}</Text> : null}
                  {nextClass.status === 'weekday'
                    ? <Text style={[s.infoText, { color: '#e91e8c', fontWeight: '600', marginTop: 5 }]}>
                        📅 วัน{nextClass.dayLabel}
                      </Text>
                    : null}
                </View>
                {renderBadge(nextClass)}
              </View>

              {/* progress bar เมื่อกำลังเรียน */}
              {nextClass.status === 'ongoing' && (() => {
                const nowM  = new Date().getHours() * 60 + new Date().getMinutes();
                const start = toMins(nextClass.time);
                const end   = toMins(nextClass.endTime);
                const pct   = Math.min(100, Math.max(0, ((nowM - start) / (end - start)) * 100));
                const rem   = end - nowM;
                return (
                  <View style={{ marginTop: 12 }}>
                    <View style={s.progressBg}>
                      <View style={[s.progressFill, { width: `${pct}%` }]} />
                    </View>
                    <Text style={s.progressLabel}>
                      เหลืออีก {rem >= 60 ? `${Math.floor(rem / 60)} ชม. ` : ''}{rem % 60} นาที
                    </Text>
                  </View>
                );
              })()}
            </View>
          ) : (
            <View style={s.emptyCard}>
              <Text style={s.emptyText}>
                {totalClasses === 0
                  ? 'ยังไม่มีวิชาเรียน\nเพิ่มวิชาได้ที่หน้า ตารางเรียน'
                  : 'ไม่มีคาบเรียนถัดไปในสัปดาห์นี้'}
              </Text>
            </View>
          )}
        </View>

        {/* UPCOMING EXAMS */}
        <View style={s.section}>
          <Text style={s.secTitle}>
            ❗ {timeFilter === 'today' ? 'สอบวันนี้' : timeFilter === 'week' ? 'Upcoming Exams (7 วัน)' : 'Upcoming Exams (30 วัน)'}
          </Text>
          {upcomingExams.length > 0 ? upcomingExams.map((exam, i) => {
            const label = exam.days === 0 ? 'วันนี้!' : exam.days === 1 ? 'พรุ่งนี้' : `อีก ${exam.days} วัน`;
            return (
              <View key={i} style={s.card}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.bigText}>{exam.subject}</Text>
                    {exam.code ? <Text style={s.subText}>{exam.code}</Text> : null}
                    <Text style={s.infoText}>📅 {formatDateTH(exam.date)}</Text>
                    <Text style={s.infoText}>🕐 {exam.time} – {exam.endTime}</Text>
                    {exam.room ? <Text style={s.infoText}>📍 {exam.room}</Text> : null}
                  </View>
                  <View style={[s.badge, exam.days === 0 && { backgroundColor: '#ffcdd2' }]}>
                    <Text style={[s.badgeText, exam.days === 0 && { color: '#b71c1c' }]}>{label}</Text>
                  </View>
                </View>
              </View>
            );
          }) : (
            <View style={s.emptyCard}>
              <Text style={s.emptyText}>
                {timeFilter === 'today' ? 'ไม่มีการสอบวันนี้' : timeFilter === 'week' ? 'ไม่มีการสอบใน 7 วันนี้' : 'ไม่มีการสอบใน 30 วันนี้'}
              </Text>
            </View>
          )}
        </View>

        {/* ACTIVITIES */}
        {(upcomingActivities || []).length > 0 && (
          <View style={s.section}>
            <Text style={s.secTitle}>🎯 กิจกรรมนอกหลักสูตร</Text>
            {upcomingActivities.map(act => (
              <TouchableOpacity key={act.id} style={s.checkRow} onPress={() => toggleActivity(act.id)}>
                <Ionicons name={act.done ? 'checkmark-circle' : 'radio-button-off-outline'} size={26} color={act.done ? '#4caf50' : '#ddd'} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.checkTitle, act.done && s.strikeText]}>{act.name}</Text>
                  <Text style={s.checkSub}>{formatDateTH(act.date)}  {act.time} – {act.endTime}{act.location ? `\n📍 ${act.location}` : ''}</Text>
                </View>
                {act.done && <View style={s.doneBadge}><Text style={s.doneBadgeText}>✓ เสร็จ</Text></View>}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* STUDY PLANS */}
        {(upcomingPlans || []).length > 0 && (
          <View style={s.section}>
            <Text style={s.secTitle}>📖 แผนการอ่านหนังสือ</Text>
            {upcomingPlans.map(pl => (
              <TouchableOpacity key={pl.id} style={s.checkRow} onPress={() => togglePlan(pl.id)}>
                <Ionicons name={pl.done ? 'checkmark-circle' : 'radio-button-off-outline'} size={26} color={pl.done ? '#4caf50' : '#ddd'} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.checkTitle, pl.done && s.strikeText]}>{pl.name}</Text>
                  <Text style={s.checkSub}>{pl.subject}{'\n'}{formatDateTH(pl.date)}  {pl.time} – {pl.endTime}</Text>
                </View>
                {pl.done && <View style={s.doneBadge}><Text style={s.doneBadgeText}>✓ เสร็จ</Text></View>}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* URGENT TASKS */}
        {urgentTasks.length > 0 && (
          <View style={s.section}>
            <Text style={s.secTitle}>⚡ งานด่วน</Text>
            {urgentTasks.map(t => (
              <View key={t.id} style={s.checkRow}>
                <TouchableOpacity onPress={() => toggleUrgent(t.id)}>
                  <Ionicons name={t.done ? 'checkmark-circle' : 'radio-button-off-outline'} size={26} color={t.done ? '#4caf50' : '#ddd'} style={{ marginRight: 12 }} />
                </TouchableOpacity>
                <Text style={[s.checkTitle, { flex: 1 }, t.done && s.strikeText]}>{t.title}</Text>
                <TouchableOpacity onPress={() => deleteUrgent(t.id)} style={{ padding: 4 }}>
                  <Ionicons name="trash-outline" size={18} color="#ffab91" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* STATS */}
        <View style={s.statsRow}>
          <View style={s.statBox}><Text style={s.statNum}>{totalClasses}</Text><Text style={s.statLabel}>วิชาเรียน</Text></View>
          <View style={s.statBox}><Text style={s.statNum}>{(exams || []).length}</Text><Text style={s.statLabel}>การสอบ</Text></View>
          <View style={s.statBox}><Text style={s.statNum}>{(activities || []).length}</Text><Text style={s.statLabel}>กิจกรรม</Text></View>
        </View>
      </ScrollView>

      {/* Quick Add Modal */}
      <Modal visible={quickModal} transparent animationType="fade">
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>⚡ เพิ่มงานด่วน</Text>
            <TextInput style={s.modalInput} placeholder="ชื่องาน..." value={taskTitle} onChangeText={setTaskTitle} autoFocus />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => { setQuickModal(false); setTaskTitle(''); }}>
                <Text style={{ color: '#666' }}>ยกเลิก</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmBtn} onPress={addUrgent}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>เพิ่ม</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: '#fff' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#fce4ec' },
  headerTitle:  { fontSize: 18, fontWeight: 'bold', color: '#c2185b' },
  quickBtn:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fce4ec', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  quickBtnText: { color: '#e91e8c', fontWeight: '600', fontSize: 14 },
  filterRow:    { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10, gap: 8, backgroundColor: '#fff' },
  filterChip:   { flex: 1, paddingVertical: 7, borderRadius: 16, backgroundColor: '#f5f5f5', alignItems: 'center' },
  filterChipActive:  { backgroundColor: '#fce4ec' },
  filterChipText:    { fontSize: 12, color: '#aaa', fontWeight: '600' },
  filterChipTextActive: { color: '#e91e8c' },
  scroll:       { padding: 16, paddingBottom: 30 },
  section:      { backgroundColor: '#fce4ec', borderRadius: 16, padding: 14, marginBottom: 14 },
  secTitle:     { fontSize: 15, fontWeight: 'bold', color: '#333', marginBottom: 10 },
  card:         { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 6 },
  cardOngoing:  { borderLeftWidth: 4, borderLeftColor: '#4caf50' },
  emptyCard:    { backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 12, padding: 20, alignItems: 'center' },
  emptyText:    { color: '#bbb', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  bigText:      { fontSize: 17, fontWeight: 'bold', color: '#222' },
  subText:      { fontSize: 13, color: '#888', marginTop: 2 },
  infoText:     { fontSize: 13, color: '#555', marginTop: 3 },
  badge:        { backgroundColor: '#f8bbd9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, alignSelf: 'flex-start' },
  badgeText:    { color: '#c2185b', fontWeight: 'bold', fontSize: 12 },
  progressBg:   { height: 6, backgroundColor: '#e8f5e9', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: '#4caf50', borderRadius: 3 },
  progressLabel:{ fontSize: 11, color: '#388e3c', marginTop: 4, textAlign: 'right' },
  checkRow:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 6 },
  checkTitle:   { fontSize: 15, fontWeight: '600', color: '#222' },
  checkSub:     { fontSize: 12, color: '#888', marginTop: 3, lineHeight: 18 },
  strikeText:   { textDecorationLine: 'line-through', color: '#bbb' },
  doneBadge:    { backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  doneBadgeText:{ color: '#388e3c', fontSize: 11, fontWeight: 'bold' },
  statsRow:     { flexDirection: 'row', gap: 10, marginBottom: 8 },
  statBox:      { flex: 1, backgroundColor: '#fce4ec', borderRadius: 14, padding: 14, alignItems: 'center' },
  statNum:      { fontSize: 26, fontWeight: 'bold', color: '#e91e8c' },
  statLabel:    { fontSize: 12, color: '#888', marginTop: 3 },
  overlay:      { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center' },
  modal:        { backgroundColor: '#fff', borderRadius: 18, padding: 24, width: '82%' },
  modalTitle:   { fontSize: 17, fontWeight: 'bold', marginBottom: 14 },
  modalInput:   { backgroundColor: '#fce4ec', borderRadius: 10, padding: 12, fontSize: 15, marginBottom: 16 },
  modalBtns:    { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelBtn:    { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f5f5f5' },
  confirmBtn:   { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 8, backgroundColor: '#e91e8c' },
});