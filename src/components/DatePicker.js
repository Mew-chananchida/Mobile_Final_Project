import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal,
} from 'react-native';

const ITEM_H = 48;
const PAD = 2;

function Wheel({ items, selected, onSelect, width = 80 }) {
  const ref = useRef(null);

  useEffect(() => {
    const idx = items.indexOf(selected);
    if (idx >= 0) {
      setTimeout(() => ref.current?.scrollTo({ y: idx * ITEM_H, animated: false }), 80);
    }
  }, [selected, items]);

  const onMomentumEnd = (e) => {
    const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
    const clamped = Math.max(0, Math.min(idx, items.length - 1));
    onSelect(items[clamped]);
  };

  return (
    <View style={[wStyles.wrap, { width }]}>
      <View style={wStyles.bar} pointerEvents="none" />
      <View style={wStyles.fadeTop} pointerEvents="none" />
      <View style={wStyles.fadeBot} pointerEvents="none" />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        nestedScrollEnabled={true}
        onMomentumScrollEnd={onMomentumEnd}
        onScrollEndDrag={onMomentumEnd}
        contentContainerStyle={{ paddingVertical: PAD * ITEM_H }}
        style={{ height: (PAD * 2 + 1) * ITEM_H }}
      >
        {items.map((item) => {
          const active = item === selected;
          return (
            <TouchableOpacity
              key={item}
              style={wStyles.item}
              onPress={() => {
                onSelect(item);
                const idx = items.indexOf(item);
                ref.current?.scrollTo({ y: idx * ITEM_H, animated: true });
              }}
            >
              <Text style={[wStyles.text, active && wStyles.activeText]}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

function getDaysInMonth(year, month) {
  return new Date(parseInt(year), parseInt(month), 0).getDate();
}

const currentYear = new Date().getFullYear();
const YEARS  = Array.from({ length: 7 }, (_, i) => String(currentYear - 1 + i));
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

function parseDateStr(str) {
  const parts = (str || '').split('-');
  const y = YEARS.includes(parts[0]) ? parts[0] : String(currentYear);
  const m = parts[1] && /^\d{2}$/.test(parts[1]) ? parts[1] : '01';
  const d = parts[2] && /^\d{2}$/.test(parts[2]) ? parts[2] : '01';
  return { y, m, d };
}

export default function DatePicker({ visible, value = '', title = 'เลือกวันที่', onConfirm, onCancel }) {
  const init = parseDateStr(value);
  const [y, setY] = useState(init.y);
  const [m, setM] = useState(init.m);
  const [d, setD] = useState(init.d);

  useEffect(() => {
    if (visible) {
      const p = parseDateStr(value);
      setY(p.y); setM(p.m); setD(p.d);
    }
  }, [visible]);

  // clamp วันเมื่อเดือน/ปีเปลี่ยน
  useEffect(() => {
    const maxDay = getDaysInMonth(y, m);
    if (parseInt(d) > maxDay) setD(String(maxDay).padStart(2, '0'));
  }, [y, m]);

  const daysInMonth = getDaysInMonth(y, m);
  const DAYS = Array.from({ length: daysInMonth }, (_, i) => String(i + 1).padStart(2, '0'));

  const displayDate = () => {
    try {
      return new Date(`${y}-${m}-${d}`).toLocaleDateString('th-TH', {
        day: 'numeric', month: 'long', year: 'numeric',
      });
    } catch { return `${d}/${m}/${y}`; }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={pStyles.overlay}>
        <View style={pStyles.sheet}>
          <View style={pStyles.header}>
            <TouchableOpacity onPress={onCancel}>
              <Text style={pStyles.cancel}>ยกเลิก</Text>
            </TouchableOpacity>
            <Text style={pStyles.title}>{title}</Text>
            <TouchableOpacity onPress={() => onConfirm(`${y}-${m}-${d}`)}>
              <Text style={pStyles.confirm}>ตกลง</Text>
            </TouchableOpacity>
          </View>

          <View style={pStyles.colLabels}>
            <Text style={[pStyles.colLabel, { width: 70 }]}>วัน</Text>
            <Text style={[pStyles.colLabel, { width: 80 }]}>เดือน</Text>
            <Text style={[pStyles.colLabel, { width: 90 }]}>ปี (ค.ศ.)</Text>
          </View>

          <View style={pStyles.wheels}>
            <Wheel items={DAYS}   selected={d} onSelect={setD} width={70} />
            <View style={pStyles.sep} />
            <Wheel items={MONTHS} selected={m} onSelect={setM} width={80} />
            <View style={pStyles.sep} />
            <Wheel items={YEARS}  selected={y} onSelect={setY} width={90} />
          </View>

          <View style={pStyles.preview}>
            <Text style={pStyles.previewText}>{displayDate()}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const wStyles = StyleSheet.create({
  wrap: { position: 'relative' },
  item: { height: ITEM_H, justifyContent: 'center', alignItems: 'center' },
  text: { fontSize: 20, color: '#ccc', fontWeight: '400' },
  activeText: { fontSize: 26, color: '#e91e8c', fontWeight: 'bold' },
  bar: {
    position: 'absolute', top: PAD * ITEM_H, left: 4, right: 4, height: ITEM_H,
    borderRadius: 10, backgroundColor: '#fce4ec', zIndex: 0,
  },
  fadeTop: {
    position: 'absolute', top: 0, left: 0, right: 0, height: PAD * ITEM_H,
    backgroundColor: 'rgba(255,255,255,0.82)', zIndex: 2,
  },
  fadeBot: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: PAD * ITEM_H,
    backgroundColor: 'rgba(255,255,255,0.82)', zIndex: 2,
  },
});

const pStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet:   { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 36 },
  header:  {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 22, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  title:   { fontSize: 16, fontWeight: '700', color: '#333' },
  cancel:  { fontSize: 15, color: '#888' },
  confirm: { fontSize: 15, color: '#e91e8c', fontWeight: '700' },
  colLabels: {
    flexDirection: 'row', justifyContent: 'center',
    paddingTop: 12, gap: 8,
  },
  colLabel: { fontSize: 12, color: '#bbb', textAlign: 'center' },
  wheels: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingTop: 4, paddingHorizontal: 16,
  },
  sep: { width: 10 },
  preview: { alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  previewText: { fontSize: 15, color: '#e91e8c', fontWeight: '600' },
});