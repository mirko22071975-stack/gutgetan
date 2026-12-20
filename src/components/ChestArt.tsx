import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';

/** Kleine, ruhende Schatztruhe (gleiche Gestalt wie in „Was hat mir heute gutgetan?“). */
export function ChestArt({ w = 56 }: { w?: number }) {
  const { colors } = useTheme();
  const wood = colors.gold;
  const band = 'rgba(0,0,0,0.18)';
  const bw = Math.max(3, Math.round(w * 0.077));
  const inset = Math.round(w * 0.17);
  const bands = (bottom: number) => (
    <>
      <View style={{ position: 'absolute', left: inset, top: 0, bottom: 0, width: bw, backgroundColor: band }} />
      <View style={{ position: 'absolute', right: inset, top: 0, bottom: 0, width: bw, backgroundColor: band }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottom, backgroundColor: band }} />
    </>
  );
  const lidH = Math.round(w * 0.29);
  const bodyH = Math.round(w * 0.52);
  return (
    <View style={{ width: w, alignItems: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={{ width: w, height: lidH, borderTopLeftRadius: w * 0.17, borderTopRightRadius: w * 0.17, backgroundColor: wood, overflow: 'hidden' }}>
        {bands(Math.max(2, Math.round(w * 0.05)))}
      </View>
      <View style={{ width: w, height: bodyH, marginTop: Math.max(1, w * 0.02), borderBottomLeftRadius: w * 0.1, borderBottomRightRadius: w * 0.1, backgroundColor: wood, overflow: 'hidden' }}>
        {bands(Math.max(2, Math.round(w * 0.06)))}
      </View>
      <View
        style={{
          position: 'absolute',
          top: lidH - w * 0.06,
          width: w * 0.19,
          height: w * 0.23,
          borderRadius: w * 0.05,
          backgroundColor: colors.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: Math.max(2, w * 0.04), height: w * 0.085, borderRadius: 2, backgroundColor: wood }} />
      </View>
    </View>
  );
}
