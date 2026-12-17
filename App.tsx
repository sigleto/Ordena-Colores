import 'react-native-gesture-handler';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useAudioPlayer } from 'expo-audio';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { PourAnimation, PourStream, TubeLayout, TubePreview, TubeView } from './src/components/PourVisual';
import {
  applyMove, findSolution, isValidMove, isVictory, pourableAmount, Tube,
} from './src/domain/game';
import {
  Difficulty, DIFFICULTIES, generateDailySeed, generateLevel,
  seedFromText,
} from './src/domain/generator';
import { defaultSave, loadSave, saveSave, SaveData } from './src/persistence';
import { purchaseOrEquipTube, TUBE_SKINS } from './src/shop';
import { palette } from './src/theme';

type Screen =
  | 'home' | 'modes' | 'difficulty' | 'game' | 'stats'
  | 'shop' | 'daily' | 'settings';

function AppContent() {
  const [screen, setScreen] = useState<Screen>('home');
  const [save, setSave] = useState<SaveData>(defaultSave);
  const [saveLoaded, setSaveLoaded] = useState(false);
  const [shopNotice, setShopNotice] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [tubes, setTubes] = useState<Tube[]>([]);
  const [initialTubes, setInitialTubes] = useState<Tube[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [history, setHistory] = useState<Tube[][]>([]);
  const [moves, setMoves] = useState(0);
  const [paused, setPaused] = useState(false);
  const [victory, setVictory] = useState(false);
  const [level, setLevel] = useState(1);
  const [isDailyGame, setIsDailyGame] = useState(false);
  const [lastReward, setLastReward] = useState(0);
  const [pouring, setPouring] = useState<{
    from: number;
    to: number;
    direction: 1 | -1;
    color: number;
    amount: number;
    source: TubeLayout;
    target: TubeLayout;
  } | null>(null);
  const [coinPulse] = useState(() => new Animated.Value(1));
  const [pourProgress] = useState(() => new Animated.Value(0));
  const tubeLayouts = useRef<Record<number, TubeLayout>>({});
  const pourOne = useAudioPlayer(require('./assets/pour-1.wav'));
  const pourTwo = useAudioPlayer(require('./assets/pour-2.wav'));
  const pourThree = useAudioPlayer(require('./assets/pour-3.wav'));
  const pourFour = useAudioPlayer(require('./assets/pour-4.wav'));
  const soundGeneration = useRef(0);
  const levelSound = useAudioPlayer(require('./assets/level-complete.wav'));
  const { width } = useWindowDimensions();

  useEffect(() => {
    loadSave().then((loadedSave) => {
      setSave(loadedSave);
      setSaveLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!saveLoaded) return;
    saveSave(save).catch(() => undefined);
  }, [save, saveLoaded]);

  useEffect(() => () => {
    soundGeneration.current += 1;
    pourProgress.stopAnimation();
  }, [pourProgress]);

  const startGame = (mode: Difficulty | 'daily' = difficulty, gameLevel = level) => {
    const daily = mode === 'daily';
    const actual = daily ? 'normal' : mode;
    const seed = daily ? generateDailySeed() : seedFromText(`ordenacolores-${gameLevel}-${mode}`);
    const generated = generateLevel(actual as Difficulty, seed);
    setDifficulty(actual as Difficulty);
    setIsDailyGame(daily);
    setTubes(generated);
    setInitialTubes(generated.map((tube) => [...tube]));
    setHistory([]);
    setMoves(0);
    setSelected(null);
    setVictory(false);
    setPaused(false);
    setScreen('game');
  };

  const tapTube = (index: number) => {
    if (paused || victory || pouring) return;
    if (save.settings.haptics) Haptics.selectionAsync();
    if (selected === null) {
      if (tubes[index].length > 0) setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }
    if (isValidMove(tubes, selected, index)) {
      const from = selected;
      const amount = pourableAmount(tubes[selected], tubes[index]);
      const next = applyMove(tubes, { from: selected, to: index, amount });
      const sourceLayout = tubeLayouts.current[from];
      const targetLayout = tubeLayouts.current[index];
      if (!sourceLayout || !targetLayout) return;
      const horizontalDelta = sourceLayout && targetLayout
        ? targetLayout.x + targetLayout.width / 2 - sourceLayout.x - sourceLayout.width / 2
        : index - from;
      setSelected(null);
      setPouring({
        from,
        to: index,
        direction: Math.abs(horizontalDelta) < 1 && targetLayout
          ? (targetLayout.x + targetLayout.width / 2 < (width - 24) / 2 ? -1 : 1)
          : horizontalDelta >= 0 ? 1 : -1,
        color: tubes[from][tubes[from].length - 1],
        amount,
        source: sourceLayout,
        target: targetLayout,
      });
      const bubbleSound = [pourOne, pourTwo, pourThree, pourFour][amount - 1];
      const generation = ++soundGeneration.current;
      // Seek ahead of the lift; never let delayed audio spill into another move.
      const soundReady = save.settings.sound
        ? bubbleSound.seekTo(0).then(() => true).catch(() => false)
        : Promise.resolve(false);
      const flowDuration = 340 + amount * 140;
      pourProgress.setValue(0);
      Animated.timing(pourProgress, {
        toValue: 1,
        duration: save.settings.reduceMotion ? 70 : 360,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished: lifted }) => {
        if (!lifted) { setPouring(null); return; }
        void soundReady.then((ready) => {
          if (ready && soundGeneration.current === generation) {
            bubbleSound.volume = 0.7;
            bubbleSound.play();
          }
        });
        Animated.timing(pourProgress, {
          toValue: 2.2,
          duration: flowDuration,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(({ finished }) => {
          soundGeneration.current += 1;
          bubbleSound.pause();
          if (!finished) {
            setPouring(null);
            return;
          }

          Animated.timing(pourProgress, {
            toValue: 3,
            duration: save.settings.reduceMotion ? 70 : 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(({ finished: returned }) => {
            if (!returned) { setPouring(null); return; }
            setHistory((items) => [...items, tubes.map((tube) => [...tube])]);
            setTubes(next);
            setPouring(null);
            setMoves((value) => value + 1);
            setSave((value) => ({ ...value, totalMoves: value.totalMoves + 1 }));
            if (!isVictory(next)) return;

            setVictory(true);
            const dateKey = new Date().toISOString().slice(0, 10);
            const alreadyCompletedDaily = isDailyGame && save.dailyCompleted.includes(dateKey);
            const reward = isDailyGame
              ? (alreadyCompletedDaily ? 0 : 50)
              : 20 + DIFFICULTIES[difficulty].colors * 2;
            const levelKey = isDailyGame ? `daily-${dateKey}` : `${difficulty}-${level}`;
            setLastReward(reward);
            setSave((value) => ({
              ...value,
              coins: value.coins + reward,
              completed: value.completed + 1,
              dailyCompleted: isDailyGame && !alreadyCompletedDaily
                ? [...value.dailyCompleted, dateKey]
                : value.dailyCompleted,
              bestMoves: {
                ...value.bestMoves,
                [levelKey]: Math.min(
                  value.bestMoves[levelKey] ?? Number.MAX_SAFE_INTEGER,
                  moves + 1,
                ),
              },
            }));
            if (save.settings.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            if (save.settings.sound) {
              levelSound.seekTo(0);
              levelSound.play();
            }
            Animated.sequence([
              Animated.timing(coinPulse, { toValue: 1.25, duration: 180, useNativeDriver: true }),
              Animated.timing(coinPulse, { toValue: 1, duration: 180, useNativeDriver: true }),
            ]).start();
          });
        });
      });
    }
  };

  const undo = () => {
    if (pouring || history.length === 0) return;
    const previous = history[history.length - 1];
    setTubes(previous);
    setHistory((items) => items.slice(0, -1));
    setMoves((value) => Math.max(0, value - 1));
    setSelected(null);
    setSave((value) => ({ ...value, undosUsed: value.undosUsed + 1 }));
  };

  const hint = () => {
    if (pouring) return;
    const solution = findSolution(tubes, 10000);
    if (!solution?.length) return;
    setSave((value) => ({ ...value, hintsUsed: value.hintsUsed + 1, coins: Math.max(0, value.coins - 5) }));
    setSelected(solution[0].from);
  };

  const restart = () => {
    if (pouring) return;
    setTubes(initialTubes.map((tube) => [...tube]));
    setHistory([]);
    setMoves(0);
    setSelected(null);
    setVictory(false);
  };

  const header = (title: string, back: Screen = 'home') => (
    <View style={styles.header}>
      <Pressable style={styles.iconButton} onPress={() => {
        if (!pouring) setScreen(back);
      }}>
        <Text style={styles.iconButtonText}>‹</Text>
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <Animated.Text style={[styles.coinBadge, { transform: [{ scale: coinPulse }] }]}>◉ {save.coins}</Animated.Text>
    </View>
  );

  const tubeSize = Math.max(48, Math.min(62, (width - 32) / Math.max(6, DIFFICULTIES[difficulty].tubes)));
  const tubeColumns = tubeSize < 52 ? 4 : 5;

  if (screen === 'home') {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.homeScroll}>
          <View style={styles.homeTop}>
            <Text style={styles.brand}>ORDENA</Text>
            <Text style={styles.brandAccent}>COLORES</Text>
            <Animated.View style={[styles.heroTubes, { transform: [{ scale: coinPulse }] }]}>
              {[0, 1, 2].map((item) => (
                <View key={item} style={[styles.heroTube, { transform: [{ rotate: `${item === 1 ? 8 : -8}deg` }] }]} />
              ))}
            </Animated.View>
          </View>
          <Pressable style={styles.playButton} onPress={() => setScreen('modes')}>
            <Text style={styles.playButtonText}>JUGAR</Text>
          </Pressable>
          <View style={styles.quickGrid}>
            {([
              ['daily', '◷', 'Reto diario'],
              ['shop', '◆', 'Tienda'],
              ['stats', '▥', 'Estadísticas'],
              ['settings', '⚙', 'Ajustes'],
            ] as [Screen, string, string][]).map(([target, icon, label]) => (
              <Pressable key={target} style={styles.quickCard} onPress={() => setScreen(target)}>
                <Text style={styles.quickIcon}>{icon}</Text>
                <Text style={styles.quickText}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (screen === 'modes') {
    return (
      <SafeAreaView style={styles.container}>
        {header('Modos', 'home')}
        <ScrollView contentContainerStyle={styles.content}>
          {[
            ['Aventura', 'Niveles ilimitados', 'difficulty'],
            ['Clásico', 'Elige tu dificultad', 'difficulty'],
            ['Reto diario', 'Un tablero nuevo cada día', 'daily'],
            ['Relajante', 'Sin tiempo ni penalizaciones', 'difficulty'],
            ['Contrarreloj', 'Resuelve antes de que acabe', 'difficulty'],
          ].map(([title, subtitle, target]) => (
            <Pressable key={title} style={styles.modeCard} onPress={() => target === 'daily'
              ? setScreen('daily')
              : setScreen('difficulty')}>
              <View>
                <Text style={styles.cardTitle}>{title}</Text>
                <Text style={styles.cardSubtitle}>{subtitle}</Text>
              </View>
              <Text style={styles.cardArrow}>›</Text>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (screen === 'difficulty') {
    return (
      <SafeAreaView style={styles.container}>
        {header('Dificultad', 'modes')}
        <ScrollView contentContainerStyle={styles.content}>
          {(Object.keys(DIFFICULTIES) as Difficulty[]).map((item) => (
            <Pressable key={item} style={styles.modeCard} onPress={() => startGame(item)}>
              <View>
                <Text style={styles.cardTitle}>{DIFFICULTIES[item].label}</Text>
                <Text style={styles.cardSubtitle}>{DIFFICULTIES[item].colors} colores · {DIFFICULTIES[item].tubes} tubos</Text>
              </View>
              <Text style={styles.cardArrow}>›</Text>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (screen === 'daily') {
    const dateKey = new Date().toISOString().slice(0, 10);
    return (
      <SafeAreaView style={styles.container}>
        {header('Reto diario', 'home')}
        <View style={styles.dailyCard}>
          <Text style={styles.dailyLabel}>HOY</Text>
          <Text style={styles.dailyTitle}>El tablero de {dateKey}</Text>
          <Text style={styles.cardSubtitle}>{save.dailyCompleted.includes(dateKey) ? 'Completado' : 'Recompensa especial: 50 monedas'}</Text>
          <Pressable style={styles.playButton} onPress={() => startGame('daily')}>
            <Text style={styles.playButtonText}>RESOLVER</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (screen === 'stats') {
    return (
      <SafeAreaView style={styles.container}>
        {header('Estadísticas', 'home')}
        <View style={styles.statsGrid}>
          {[
            ['Completados', save.completed],
            ['Movimientos', save.totalMoves],
            ['Pistas', save.hintsUsed],
            ['Deshacer', save.undosUsed],
          ].map(([label, value]) => (
            <View key={String(label)} style={styles.statCard}>
              <Text style={styles.statValue}>{String(value)}</Text>
              <Text style={styles.cardSubtitle}>{label}</Text>
            </View>
          ))}
        </View>
      </SafeAreaView>
    );
  }

  if (screen === 'shop') {
    return (
      <SafeAreaView style={styles.container}>
        {header('Tienda', 'home')}
        <View style={styles.shopIntro}>
          <Text style={styles.cardSubtitle}>Desbloquea estilos para tus tubos y equípalos en tus partidas.</Text>
          <Text style={styles.shopBalance}>◉ {save.coins} monedas</Text>
          {!!shopNotice && <Text style={styles.shopNotice} accessibilityLiveRegion="polite">{shopNotice}</Text>}
        </View>
        <ScrollView contentContainerStyle={styles.shopGrid}>
          {TUBE_SKINS.map((item) => {
            const owned = save.purchased.includes(item.id);
            const equipped = save.equipped.tube === item.id;
            const missingCoins = Math.max(0, item.price - save.coins);
            return (
              <View key={item.id} style={styles.shopCard}>
                <TubePreview skin={item} />
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.skinDescription}>{item.description}</Text>
                {!owned && missingCoins > 0 && (
                  <Text style={styles.insufficientText}>Te faltan {missingCoins} monedas</Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !saveLoaded || (!owned && missingCoins > 0) }}
                  disabled={!saveLoaded || (!owned && missingCoins > 0)}
                  style={[
                    styles.buyButton,
                    equipped && styles.equippedButton,
                    owned && !equipped && styles.ownedButton,
                    (!saveLoaded || (!owned && missingCoins > 0)) && styles.disabledButton,
                  ]}
                  onPress={() => {
                    const transaction = purchaseOrEquipTube(save, item.id);
                    if (transaction.result === 'purchased' || transaction.result === 'equipped') {
                      setSave(transaction.save);
                      setShopNotice(transaction.result === 'purchased'
                        ? `${item.name} comprado y equipado.`
                        : `${item.name} equipado.`);
                    }
                  }}
                >
                  <Text style={styles.buyText}>
                    {equipped ? 'Equipado' : owned ? 'Equipar' : saveLoaded ? `Comprar · ◉ ${item.price}` : 'Cargando…'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (screen === 'settings') {
    const toggleSetting = (key: keyof SaveData['settings']) => {
      setSave((value) => ({
        ...value,
        settings: { ...value.settings, [key]: !value.settings[key] },
      }));
    };
    return (
      <SafeAreaView style={styles.container}>
        {header('Ajustes', 'home')}
        <View style={styles.content}>
          {([
            ['sound', 'Sonidos'],
            ['haptics', 'Vibraciones'],
            ['daltonic', 'Modo daltonismo'],
            ['reduceMotion', 'Reducir animaciones'],
          ] as [keyof SaveData['settings'], string][]).map(([key, label]) => (
            <Pressable key={key} style={styles.settingRow} onPress={() => toggleSetting(key)}>
              <Text style={styles.cardTitle}>{label}</Text>
              <View style={[styles.toggle, save.settings[key] && styles.toggleOn]}>
                <View style={[styles.toggleKnob, save.settings[key] && styles.toggleKnobOn]} />
              </View>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    );
  }

  const columns = tubeColumns;
  const equippedSkin = TUBE_SKINS.find((item) => item.id === save.equipped.tube) ?? TUBE_SKINS[0];
  const activeAnimation: PourAnimation | null = pouring
    ? {
      progress: pourProgress, direction: pouring.direction, role: 'source',
      source: pouring.source, target: pouring.target,
      amount: pouring.amount, color: pouring.color, reduceMotion: save.settings.reduceMotion,
    } : null;
  return (
    <SafeAreaView style={styles.container}>
      {header(`Nivel ${level} · ${moves} movimientos`, 'modes')}
      <View style={styles.gameBoard}>
        <View style={[styles.tubeGrid, { maxWidth: width - 24 }]}>
          {tubes.map((tube, index) => (
            <View
              key={index}
              style={{ width: `${100 / columns}%`, alignItems: 'center', zIndex: pouring?.from === index ? 3 : 0 }}
              onLayout={(event) => {
                tubeLayouts.current[index] = event.nativeEvent.layout;
              }}
            >
              <TubeView
                tube={tube}
                selected={selected === index}
                daltonic={save.settings.daltonic}
                skin={equippedSkin}
                animation={activeAnimation && pouring && (pouring.from === index || pouring.to === index)
                  ? {
                    ...activeAnimation,
                    role: pouring.from === index ? 'source' : 'target',
                  }
                  : null}
                onPress={() => tapTube(index)}
              />
            </View>
          ))}
          {pouring && activeAnimation && (
            <PourStream animation={activeAnimation} targetCount={tubes[pouring.to].length} />
          )}
        </View>
      </View>
      <View style={styles.gameControls}>
        <Pressable style={styles.controlButton} onPress={undo}><Text style={styles.controlText}>↶ Deshacer</Text></Pressable>
        <Pressable style={[styles.controlButton, styles.hintButton]} onPress={hint}><Text style={styles.controlText}>✦ Pista · 5</Text></Pressable>
        <Pressable style={styles.controlButton} onPress={restart}><Text style={styles.controlText}>↻ Reiniciar</Text></Pressable>
        <Pressable style={styles.controlButton} onPress={() => {
          if (!pouring) setPaused(true);
        }}><Text style={styles.controlText}>Ⅱ Pausa</Text></Pressable>
      </View>

      <Modal visible={paused} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Juego en pausa</Text>
            <Pressable style={styles.playButton} onPress={() => setPaused(false)}>
              <Text style={styles.playButtonText}>CONTINUAR</Text>
            </Pressable>
            <Pressable style={styles.modalSecondary} onPress={() => setScreen('home')}>
              <Text style={styles.controlText}>Salir al inicio</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={victory} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>¡Nivel completado!</Text>
            <Text style={styles.cardSubtitle}>{moves} movimientos</Text>
            <Animated.Text style={[styles.reward, { transform: [{ scale: coinPulse }] }]}>★  {lastReward}</Animated.Text>
            {!isDailyGame && (
              <Pressable style={styles.playButton} onPress={() => {
                const nextLevel = level + 1;
                setLevel(nextLevel);
                startGame(difficulty, nextLevel);
              }}>
                <Text style={styles.playButtonText}>SIGUIENTE NIVEL</Text>
              </Pressable>
            )}
            <Pressable style={styles.modalSecondary} onPress={() => setScreen('home')}>
              <Text style={styles.controlText}>Volver al inicio</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background },
  header: { height: 70, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: palette.text, fontSize: 18, fontWeight: '800' },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center' },
  iconButtonText: { color: palette.text, fontSize: 34, lineHeight: 36 },
  coinBadge: { color: palette.gold, backgroundColor: palette.surface, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, fontWeight: '800' },
  homeScroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 18, paddingBottom: 24 },
  homeTop: { height: 360, width: '100%', alignItems: 'center', justifyContent: 'center' },
  brand: { color: palette.text, fontSize: 44, fontWeight: '900', letterSpacing: 3 },
  brandAccent: { color: palette.primary, fontSize: 38, fontWeight: '900', letterSpacing: 5, marginTop: -8 },
  heroTubes: { flexDirection: 'row', alignItems: 'flex-end', height: 180, gap: 16, marginTop: 12 },
  heroTube: { width: 58, height: 150, borderRadius: 28, borderWidth: 4, borderColor: '#E8EEFF', backgroundColor: '#FF5D8F66', borderTopWidth: 8 },
  playButton: { width: '88%', maxWidth: 360, height: 64, borderRadius: 32, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', shadowColor: palette.primary, shadowOpacity: .55, shadowRadius: 18, elevation: 8, marginVertical: 10 },
  playButtonText: { color: palette.text, fontSize: 20, fontWeight: '900', letterSpacing: 2 },
  quickGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12 },
  quickCard: { width: '48%', height: 88, borderRadius: 20, backgroundColor: palette.surface, marginBottom: 12, alignItems: 'center', justifyContent: 'center' },
  quickIcon: { color: palette.cyan, fontSize: 24, marginBottom: 5 },
  quickText: { color: palette.text, fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  modeCard: { height: 82, borderRadius: 18, backgroundColor: palette.surface, marginBottom: 12, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: palette.text, fontSize: 17, fontWeight: '800' },
  cardSubtitle: { color: palette.muted, marginTop: 5 },
  cardArrow: { color: palette.cyan, fontSize: 34 },
  dailyCard: { margin: 18, borderRadius: 24, backgroundColor: palette.surface, height: 310, alignItems: 'center', justifyContent: 'center', padding: 18 },
  dailyLabel: { color: palette.gold, fontWeight: '900', letterSpacing: 3 },
  dailyTitle: { color: palette.text, fontSize: 24, fontWeight: '900', marginVertical: 12, textAlign: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, justifyContent: 'space-between' },
  statCard: { width: '48%', height: 120, backgroundColor: palette.surface, borderRadius: 18, marginBottom: 12, alignItems: 'center', justifyContent: 'center' },
  statValue: { color: palette.cyan, fontSize: 34, fontWeight: '900' },
  shopIntro: { paddingHorizontal: 18, paddingBottom: 8, alignItems: 'center' },
  shopBalance: { color: palette.gold, fontWeight: '900', marginTop: 8 },
  shopNotice: { color: palette.success, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  shopGrid: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingTop: 6, justifyContent: 'space-between' },
  shopCard: { width: '48%', minHeight: 258, borderRadius: 18, backgroundColor: palette.surface, marginBottom: 12, alignItems: 'center', padding: 10 },
  skinDescription: { color: palette.muted, fontSize: 12, minHeight: 30, textAlign: 'center', marginTop: 4 },
  insufficientText: { color: palette.danger, fontSize: 11, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  buyButton: { minHeight: 38, minWidth: 110, borderRadius: 19, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', marginTop: 'auto', paddingHorizontal: 10 },
  equippedButton: { backgroundColor: palette.success },
  ownedButton: { backgroundColor: palette.surface2 },
  disabledButton: { backgroundColor: palette.surface2, opacity: .65 },
  buyText: { color: palette.text, fontWeight: '800' },
  settingRow: { height: 74, borderRadius: 18, backgroundColor: palette.surface, marginBottom: 12, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#424762', padding: 3 },
  toggleOn: { backgroundColor: palette.primary },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: palette.text },
  toggleKnobOn: { transform: [{ translateX: 22 }] },
  gameBoard: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  tubeGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', rowGap: 4, position: 'relative' },
  gameControls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 8, paddingBottom: 10 },
  controlButton: { minWidth: 76, height: 48, borderRadius: 24, backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  hintButton: { backgroundColor: palette.primary },
  controlText: { color: palette.text, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: '#050718CC', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 380, borderRadius: 28, backgroundColor: palette.surface, alignItems: 'center', padding: 24 },
  modalTitle: { color: palette.text, fontSize: 28, fontWeight: '900', marginBottom: 8, textAlign: 'center' },
  modalSecondary: { height: 48, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  reward: { color: palette.gold, fontSize: 38, fontWeight: '900', marginVertical: 18 },
});
