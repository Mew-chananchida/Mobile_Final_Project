import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal,
} from 'react-native';

const ITEM_H = 48;
const PAD = 2;

function Wheel({ items, selected, onSelect }) {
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
    <View style={wStyles.wrap}>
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

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINS  = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export default function TimePicker({ visible, value = '08:00', title = 'เลือกเวลา', onConfirm, onCancel }) {
  const parts = value.split(':');
  const [h, setH] = useState(parts[0] || '08');
  const [m, setM] = useState(parts[1] || '00');

  useEffect(() => {
    if (visible) {
      const p = value.split(':');
      setH(p[0] || '08');
      setM(p[1] || '00');
    }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={pStyles.overlay}>
        <View style={pStyles.sheet}>
          <View style={pStyles.header}>
            <TouchableOpacity onPress={onCancel}>
              <Text style={pStyles.cancel}>ยกเลิก</Text>
            </TouchableOpacity>
            <Text style={pStyles.title}>{title}</Text>
            <TouchableOpacity onPress={() => onConfirm(`${h}:${m}`)}>
              <Text style={pStyles.confirm}>ตกลง</Text>
            </TouchableOpacity>
          </View>

          <View style={pStyles.wheels}>
            <Wheel items={HOURS} selected={h} onSelect={setH} />
            <Text style={pStyles.colon}>:</Text>
            <Wheel items={MINS}  selected={m} onSelect={setM} />
          </View>

          <View style={pStyles.preview}>
            <Text style={pStyles.previewText}>{h}:{m} น.</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const wStyles = StyleSheet.create({
  wrap: { width: 80, position: 'relative' },
  item: { height: ITEM_H, justifyContent: 'center', alignItems: 'center' },
  text: { fontSize: 22, color: '#ccc', fontWeight: '400' },
  activeText: { fontSize: 28, color: '#e91e8c', fontWeight: 'bold' },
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
  wheels:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
  colon:   { fontSize: 30, fontWeight: 'bold', color: '#444', marginHorizontal: 12 },
  preview: { alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  previewText: { fontSize: 16, color: '#e91e8c', fontWeight: '600' },
});