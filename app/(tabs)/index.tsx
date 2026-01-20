import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";

const { width, height } = Dimensions.get("window");

/* ---------- EASY MODE CONSTANTS ---------- */
const GRAVITY = 0.35;
const JUMP_FORCE = -7.5;
const PIPE_WIDTH = 65;
const PIPE_GAP_BASE = 220;
const BIRD_SIZE = 40;
const FLOOR_HEIGHT = 90;

type Pipe = { x: number; gapY: number; passed: boolean };

export default function FlappyBird() {
  /* ---------- GAME REFS ---------- */
  const birdY = useRef(height / 2);
  const velocity = useRef(0);
  const pipes = useRef<Pipe[]>([]);
  const animationRef = useRef<number | null>(null);
  const speed = useRef(2.6);

  /* ---------- ANIMATIONS ---------- */
  const cloud1X = useRef(new Animated.Value(-150)).current;
  const cloud2X = useRef(new Animated.Value(width)).current;
  const grassX = useRef(new Animated.Value(0)).current;

  /* ---------- SETTINGS ---------- */
  const [showSettings, setShowSettings] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [vibrateOnCrash, setVibrateOnCrash] = useState(true);

  /* ---------- STATE ---------- */
  const [, setTick] = useState(0);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  /* ---------- SOUNDS ---------- */
  const jumpSound = useRef<Audio.Sound | null>(null);
  const hitSound = useRef<Audio.Sound | null>(null);
  const scoreSound = useRef<Audio.Sound | null>(null);

  /* ---------- LOAD DATA ---------- */
  useEffect(() => {
    (async () => {
      jumpSound.current = (await Audio.Sound.createAsync(
        require("../../assets/sounds/jump.mp3")
      )).sound;

      hitSound.current = (await Audio.Sound.createAsync(
        require("../../assets/sounds/hit.mp3")
      )).sound;

      scoreSound.current = (await Audio.Sound.createAsync(
        require("../../assets/sounds/score.mp3")
      )).sound;

      const saved = await AsyncStorage.getItem("HIGH_SCORE");
      if (saved) setHighScore(Number(saved));
    })();

    return () => {
      jumpSound.current?.unloadAsync();
      hitSound.current?.unloadAsync();
      scoreSound.current?.unloadAsync();
    };
  }, []);

  /* ---------- CLOUD + GRASS ANIMATION ---------- */
  useEffect(() => {
    const animateCloud = (cloud: Animated.Value, duration: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(cloud, {
            toValue: width + 160,
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(cloud, {
            toValue: -160,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };

    animateCloud(cloud1X, 32000);
    animateCloud(cloud2X, 48000);

    Animated.loop(
      Animated.timing(grassX, {
        toValue: -40,
        duration: 900,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  /* ---------- HELPERS ---------- */
  const randomGap = (gap: number) =>
    Math.random() * (height - gap - 260) + 130;

  /* ---------- START GAME ---------- */
  const startGame = () => {
    birdY.current = height / 2;
    velocity.current = 0;
    speed.current = 2.6;
    pipes.current = [
      { x: width + 120, gapY: randomGap(PIPE_GAP_BASE), passed: false },
    ];
    setScore(0);
    setGameOver(false);
    loop();
  };

  /* ---------- JUMP (ONLY BUTTON) ---------- */
  const jump = async () => {
    if (!gameOver) {
      velocity.current = JUMP_FORCE;
      soundOn && (await jumpSound.current?.replayAsync());
    }
  };

  /* ---------- GAME LOOP ---------- */
  const loop = () => {
    animationRef.current = requestAnimationFrame(loop);

    velocity.current += GRAVITY;
    birdY.current += velocity.current;

    pipes.current.forEach((p) => (p.x -= speed.current));

    if (pipes.current[pipes.current.length - 1].x < width / 2) {
      pipes.current.push({
        x: width + 120,
        gapY: randomGap(Math.max(170, PIPE_GAP_BASE - score * 1.5)),
        passed: false,
      });
    }

    pipes.current = pipes.current.filter((p) => p.x > -PIPE_WIDTH);

    pipes.current.forEach(async (p) => {
      if (!p.passed && p.x + PIPE_WIDTH < width / 2) {
        p.passed = true;
        setScore((s) => s + 1);
        speed.current += 0.05;
        soundOn && (await scoreSound.current?.replayAsync());
      }

      const birdTop = birdY.current;
      const birdBottom = birdTop + BIRD_SIZE;

      const pipeTop = p.gapY - PIPE_GAP_BASE / 2;
      const pipeBottom = p.gapY + PIPE_GAP_BASE / 2;

      if (
        p.x < width / 2 + BIRD_SIZE &&
        p.x + PIPE_WIDTH > width / 2 &&
        (birdTop < pipeTop || birdBottom > pipeBottom)
      ) {
        endGame();
      }
    });

    if (birdY.current < 0 || birdY.current > height - FLOOR_HEIGHT) {
      endGame();
    }

    setTick((t) => t + 1);
  };

  /* ---------- END GAME ---------- */
  const endGame = async () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    setGameOver(true);
    soundOn && (await hitSound.current?.replayAsync());
    vibrateOnCrash && Vibration.vibrate(250);

    if (score > highScore) {
      setHighScore(score);
      await AsyncStorage.setItem("HIGH_SCORE", score.toString());
    }
  };

  useEffect(() => {
    startGame();
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  const bgColor = darkMode ? "#1B1E23" : "#6EC6FF";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bgColor }}>
      <View style={[styles.container, { backgroundColor: bgColor }]}>
        {/* Clouds */}
        <Animated.View style={[styles.cloud, { top: 90, transform: [{ translateX: cloud1X }] }]} />
        <Animated.View style={[styles.cloudLarge, { top: 150, transform: [{ translateX: cloud2X }] }]} />

        <Text style={styles.score}>Score: {score}</Text>
        <Text style={styles.highScore}>Best: {highScore}</Text>
        <Text style={styles.easy}>Easy Mode</Text>

        {/* Bird */}
        <View style={[styles.bird, { top: birdY.current }]}>
          <Text style={styles.birdFace}>🐦</Text>
        </View>

        {/* Pipes */}
        {pipes.current.map((p, i) => (
          <React.Fragment key={i}>
            <View style={[styles.pipe, { left: p.x, height: p.gapY - PIPE_GAP_BASE / 2 }]} />
            <View style={[styles.pipe, { left: p.x, top: p.gapY + PIPE_GAP_BASE / 2, height }]} />
          </React.Fragment>
        ))}

        {/* Ground + Grass */}
        <View style={styles.ground}>
          <Animated.View style={[styles.grass, { transform: [{ translateX: grassX }] }]} />
          <Animated.View style={[styles.grass, { left: 40, transform: [{ translateX: grassX }] }]} />
        </View>

        {/* TAP BUTTON */}
        {!gameOver && (
          <Pressable style={styles.tapBtn} onPress={jump}>
            <Text style={styles.tapText}>TAP</Text>
          </Pressable>
        )}

        {/* GAME OVER */}
        {gameOver && (
          <View style={styles.overlay}>
            <Text style={styles.gameOver}>Game Over</Text>
            <Text style={styles.finalScore}>Score: {score}</Text>
            <Text style={styles.finalScore}>Best: {highScore}</Text>
            <Pressable style={styles.restartBtn} onPress={startGame}>
              <Text style={styles.restartText}>PLAY AGAIN</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* SETTINGS */}
      <Pressable style={styles.bottomSettingsBtn} onPress={() => setShowSettings(true)}>
        <Text style={styles.settingsIcon}>⚙️</Text>
      </Pressable>

      <Modal visible={showSettings} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Settings</Text>

            <Pressable onPress={() => setSoundOn(!soundOn)}>
              <Text style={styles.option}>🔊 Sound: {soundOn ? "ON" : "OFF"}</Text>
            </Pressable>

            <Pressable onPress={() => setDarkMode(!darkMode)}>
              <Text style={styles.option}>{darkMode ? "🌙 Dark Mode" : "☀️ Light Mode"}</Text>
            </Pressable>

            <Pressable onPress={() => setVibrateOnCrash(!vibrateOnCrash)}>
              <Text style={styles.option}>
                📳 Vibration: {vibrateOnCrash ? "ON" : "OFF"}
              </Text>
            </Pressable>

            <Pressable style={styles.closeBtn} onPress={() => setShowSettings(false)}>
              <Text style={styles.closeText}>CLOSE</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ---------- STYLES ---------- */
const styles = StyleSheet.create({
  container: { flex: 1 },

  cloud: {
    position: "absolute",
    width: 100,
    height: 45,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 30,
  },
  cloudLarge: {
    position: "absolute",
    width: 150,
    height: 60,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 35,
  },

  bird: {
    position: "absolute",
    left: width / 2 - BIRD_SIZE / 2,
    width: BIRD_SIZE,
    height: BIRD_SIZE,
    backgroundColor: "#FFD54F",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    elevation: 6,
  },
  birdFace: { fontSize: 26 },

  pipe: {
    position: "absolute",
    width: PIPE_WIDTH,
    backgroundColor: "#43A047",
  },

  ground: {
    position: "absolute",
    bottom: 0,
    height: FLOOR_HEIGHT,
    width,
    backgroundColor: "#8D6E63",
    borderTopWidth: 8,
    borderTopColor: "#4CAF50",
  },

  grass: {
    position: "absolute",
    top: 0,
    width: 40,
    height: 12,
    backgroundColor: "#66BB6A",
    borderRadius: 6,
  },

  tapBtn: {
    position: "absolute",
    bottom: 130,
    alignSelf: "center",
    backgroundColor: "#FFD700",
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 30,
    elevation: 6,
  },
  tapText: {
    fontSize: 18,
    fontWeight: "bold",
  },

  score: { position: "absolute", top: 40, left: 20, color: "#fff", fontWeight: "bold" },
  highScore: { position: "absolute", top: 40, right: 20, color: "#fff", fontWeight: "bold" },
  easy: { position: "absolute", top: 70, alignSelf: "center", color: "#fff", opacity: 0.7 },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },

  gameOver: { fontSize: 36, color: "#FFD700", fontWeight: "bold" },
  finalScore: { color: "#fff", marginTop: 6 },

  restartBtn: {
    marginTop: 20,
    backgroundColor: "#FFD700",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 30,
  },
  restartText: { fontWeight: "bold" },

  bottomSettingsBtn: {
    position: "absolute",
    bottom: 20,
    right: 20,
    backgroundColor: "#FFD700",
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
  },
  settingsIcon: { fontSize: 22 },

  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: 260,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "bold", textAlign: "center", marginBottom: 14 },
  option: { fontSize: 16, marginVertical: 6 },

  closeBtn: {
    marginTop: 12,
    backgroundColor: "#FFD700",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  closeText: { fontWeight: "bold" },
});
