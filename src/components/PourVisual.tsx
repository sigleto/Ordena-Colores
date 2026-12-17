import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Tube } from '../domain/game';
import { TubeSkin } from '../shop';
import { palette } from '../theme';

export type TubeLayout = { x: number; y: number; width: number; height: number };
export type PourAnimation = {
  progress: Animated.Value;
  direction: 1 | -1;
  role: 'source' | 'target';
  source: TubeLayout;
  target: TubeLayout;
  amount: number;
  color: number;
  reduceMotion: boolean;
};

const interpolate = (progress: Animated.Value, inputRange: number[], outputRange: number[]) =>
  progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

export function PourStream({ animation, targetCount }: { animation: PourAnimation; targetCount: number }) {
  if (animation.reduceMotion) return null;
  const { progress, target, amount, color } = animation;
  const length = 186 - targetCount * 31;
  const drainedLength = length - amount * 31;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={{
        position: 'absolute', left: target.x + target.width / 2 - 2.5,
        top: target.y - 22, width: 5, height: length, borderRadius: 3,
        backgroundColor: palette.liquids[color % palette.liquids.length],
        opacity: interpolate(progress, [0, 1, 1.08, 2.08, 2.2, 3], [0, 0, .9, .9, 0, 0]),
        transform: [
          { translateY: interpolate(progress, [1, 2.2], [0, (drainedLength - length) / 2]) },
          { scaleY: interpolate(progress, [1, 2.2], [1, drainedLength / length]) },
        ],
      }} />
      <Animated.View style={{
        position: 'absolute', left: target.x + target.width / 2 - 15,
        top: target.y + 160 - targetCount * 31, width: 30, height: 6,
        borderRadius: 15, borderWidth: 1.5, borderColor: '#FFFFFFAA',
        opacity: interpolate(progress, [1, 1.15, 2.1, 2.3], [0, .65, .5, 0]),
        transform: [
          { translateY: interpolate(progress, [1, 2.2], [0, -amount * 31]) },
          { scaleX: interpolate(progress, [1, 1.3, 1.6, 1.9, 2.2], [.5, 1, .7, 1, .6]) },
        ],
      }} />
    </View>
  );
}

function TubeArtwork({ skin, children }: { skin: TubeSkin; children?: React.ReactNode }) {
  return (
    <View style={styles.tube}>
      <View style={[styles.glass, { backgroundColor: skin.glassColor }]}>{children}</View>
      <Svg width={62} height={170} style={styles.outline}>
        <Path d="M5 5 V136 Q5 160 31 160 Q57 160 57 136 V5" fill="none" stroke={skin.outlineColor} strokeWidth={4} />
        <Path d="M5 5 H57 M13 16 V128" stroke={skin.highlightColor} strokeWidth={3} strokeLinecap="round" opacity={.35} />
      </Svg>
    </View>
  );
}

export function TubePreview({ skin }: { skin: TubeSkin }) {
  return (
    <View style={styles.preview}>
      <View style={styles.previewArtwork}>
        <TubeArtwork skin={skin}>
          {[0, 1].map((layer) => (
            <View key={layer} style={[styles.liquid, {
              bottom: layer * 31,
              height: 31,
              backgroundColor: palette.liquids[(layer + 1) % palette.liquids.length],
            }]} />
          ))}
        </TubeArtwork>
      </View>
    </View>
  );
}

export function TubeView({ tube, selected, daltonic, animation, skin, onPress }: {
  tube: Tube; selected: boolean; daltonic: boolean;
  animation: PourAnimation | null; skin: TubeSkin; onPress: () => void;
}) {
  const source = animation?.role === 'source';
  const moving = source && !animation.reduceMotion;
  const progress = animation?.progress;
  // The mouth is 77 points above the transform centre. At 70 degrees it
  // lands exactly over the receiving tube, including moves between rows.
  const angle = 70 * Math.PI / 180;
  const dx = animation ? animation.target.x + animation.target.width / 2
    - animation.source.x - animation.source.width / 2 - animation.direction * 77 * Math.sin(angle) : 0;
  const dy = animation ? animation.target.y - 22 - animation.source.y - 89 + 77 * Math.cos(angle) : 0;
  const base = source ? tube.slice(0, tube.length - animation.amount) : tube;
  const transferHeight = (animation?.amount ?? 0) * 31;
  const fill = progress ? interpolate(progress, [1, 2.2], source ? [1, 0] : [0, 1]) : 0;
  return (
    <Pressable onPress={onPress} style={styles.touch} accessibilityRole="button">
      <Animated.View style={[styles.tube, selected && styles.selected, {
        transform: [
          { translateX: moving && progress ? interpolate(progress, [0, .35, 1, 2.2, 3], [0, dx * .15, dx, dx, 0]) : 0 },
          { translateY: moving && progress ? interpolate(progress, [0, .35, 1, 2.2, 3], [-12, Math.min(-32, dy - 18), dy, dy, 0]) : selected ? -12 : 0 },
          { rotate: moving && progress ? progress.interpolate({ inputRange: [0, .35, 1, 2.2, 3], outputRange: ['0deg', '0deg', `${animation.direction * 70}deg`, `${animation.direction * 70}deg`, '0deg'], extrapolate: 'clamp' }) : '0deg' },
        ],
      }]}>
        <TubeArtwork skin={skin}>
          {base.map((color, layer) => <View key={layer} style={[styles.liquid, {
            bottom: layer * 31, height: 31,
            backgroundColor: palette.liquids[color % palette.liquids.length],
          }]} />)}
          {animation && <Animated.View style={[styles.liquid, {
            bottom: base.length * 31, height: transferHeight,
            backgroundColor: palette.liquids[animation.color % palette.liquids.length],
            transform: [
              { translateY: Animated.multiply(Animated.subtract(1, fill), transferHeight / 2) },
              { scaleY: fill },
            ],
          }]} />}
        </TubeArtwork>
        {daltonic && tube.length > 0 && <Text style={styles.symbol}>{'ABCDEFG'[tube[tube.length - 1] % 7]}</Text>}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: { height: 178, width: 66, alignItems: 'center' },
  tube: { height: 178, width: 66 },
  preview: { height: 122, width: 66, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  previewArtwork: { transform: [{ scale: .68 }] },
  selected: { backgroundColor: '#FFFFFF08', borderRadius: 34 },
  glass: { position: 'absolute', left: 12, right: 12, top: 16, bottom: 14, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, overflow: 'hidden' },
  liquid: { position: 'absolute', left: 0, right: 0, opacity: .96 },
  outline: { position: 'absolute', left: 2, top: 8 },
  symbol: { position: 'absolute', bottom: 18, alignSelf: 'center', color: palette.text, fontWeight: '900', fontSize: 18 },
});
