import { useEffect, useState } from "react";
import styles from "./InitialBootLoader.module.css";

const DUST_PARTICLES = [
  { left: "8%", top: "78%", size: 6, delay: "-0.8s" },
  { left: "14%", top: "58%", size: 8, delay: "-2.9s" },
  { left: "18%", top: "32%", size: 6, delay: "-4.2s" },
  { left: "24%", top: "84%", size: 9, delay: "-1.7s" },
  { left: "26%", top: "18%", size: 6, delay: "-3.5s" },
  { left: "10%", top: "42%", size: 5, delay: "-5.1s" },
  { left: "68%", top: "22%", size: 6, delay: "-1.1s" },
  { left: "74%", top: "76%", size: 8, delay: "-3.2s" },
  { left: "78%", top: "42%", size: 6, delay: "-0.5s" },
  { left: "84%", top: "64%", size: 9, delay: "-2.6s" },
  { left: "88%", top: "28%", size: 6, delay: "-4.4s" },
  { left: "90%", top: "78%", size: 7, delay: "-0.9s" },
  // Extra bubbles for large screens (>= 768px)
  { left: "5%", top: "20%", size: 7, delay: "-1.4s", desktopOnly: true },
  { left: "12%", top: "88%", size: 10, delay: "-3.8s", desktopOnly: true },
  { left: "22%", top: "48%", size: 7, delay: "-2.2s", desktopOnly: true },
  { left: "32%", top: "70%", size: 8, delay: "-4.7s", desktopOnly: true },
  { left: "35%", top: "26%", size: 6, delay: "-0.4s", desktopOnly: true },
  { left: "42%", top: "86%", size: 7, delay: "-2.8s", desktopOnly: true },
  { left: "58%", top: "14%", size: 7, delay: "-1.9s", desktopOnly: true },
  { left: "64%", top: "84%", size: 8, delay: "-3.1s", desktopOnly: true },
  { left: "70%", top: "52%", size: 6, delay: "-4.9s", desktopOnly: true },
  { left: "82%", top: "16%", size: 9, delay: "-0.7s", desktopOnly: true },
  { left: "94%", top: "48%", size: 8, delay: "-2.4s", desktopOnly: true },
  { left: "95%", top: "88%", size: 6, delay: "-3.9s", desktopOnly: true },
  { left: "6%", top: "64%", size: 9, delay: "-5.3s", desktopOnly: true },
  { left: "29%", top: "12%", size: 8, delay: "-1.6s", desktopOnly: true },
];

const GEAR_PATH = "M 128.43 53.54 L 129.59 40.86 Q 129.92 37.28 133.21 37.28 L 139.79 37.28 Q 143.08 37.28 143.41 40.86 L 144.57 53.54 A 61.00 61.00 0 0 1 162.40 58.77 L 170.24 48.74 Q 172.44 45.90 175.21 47.68 L 180.74 51.24 Q 183.51 53.02 181.85 56.20 L 175.98 67.50 A 61.00 61.00 0 0 1 188.15 81.54 L 200.16 77.33 Q 203.55 76.15 204.92 79.14 L 207.65 85.12 Q 209.02 88.11 205.90 89.90 L 194.85 96.22 A 61.00 61.00 0 0 1 197.50 114.62 L 209.88 117.57 Q 213.37 118.41 212.91 121.66 L 211.97 128.17 Q 211.50 131.43 207.92 131.24 L 195.20 130.59 A 61.00 61.00 0 0 1 187.48 147.50 L 196.30 156.68 Q 198.79 159.27 196.63 161.75 L 192.33 166.73 Q 190.17 169.21 187.26 167.12 L 176.91 159.69 A 61.00 61.00 0 0 1 161.28 169.74 L 163.73 182.23 Q 164.42 185.76 161.27 186.68 L 154.96 188.54 Q 151.80 189.46 150.48 186.13 L 145.79 174.29 A 61.00 61.00 0 0 1 127.21 174.29 L 122.52 186.13 Q 121.20 189.46 118.04 188.54 L 111.73 186.68 Q 108.58 185.76 109.27 182.23 L 111.72 169.74 A 61.00 61.00 0 0 1 96.09 159.69 L 85.74 167.12 Q 82.83 169.21 80.67 166.73 L 76.37 161.75 Q 74.21 159.27 76.70 156.68 L 85.52 147.50 A 61.00 61.00 0 0 1 77.80 130.59 L 65.08 131.24 Q 61.50 131.43 61.03 128.17 L 60.09 121.66 Q 59.63 118.41 63.12 117.57 L 75.50 114.62 A 61.00 61.00 0 0 1 78.15 96.22 L 67.10 89.90 Q 63.98 88.11 65.35 85.12 L 68.08 79.14 Q 69.45 76.15 72.84 77.33 L 84.85 81.54 A 61.00 61.00 0 0 1 97.02 67.50 L 91.15 56.20 Q 89.49 53.02 92.26 51.24 L 97.79 47.68 Q 100.56 45.90 102.76 48.74 L 110.60 58.77 Z";
const CENTER_MASK_PATH = "M 136 67.5 C 122 89.5, 108.5 113, 108.5 135 C 108.5 151, 114 164, 121.5 173.5 L 150.5 173.5 C 158 164, 163.5 151, 163.5 135 C 163.5 113, 150 89.5, 136 67.5 Z";
const CENTER_PETAL_PATH = "M 136 67.5 C 122 89.5, 108.5 113, 108.5 135 C 108.5 151, 114 164, 121.5 173.5 C 119.2 161, 119.5 148, 120 137 C 120.5 122.5, 127.5 109, 136 99 C 144.5 109, 151.5 122.5, 152 137 C 152.5 148, 152.8 161, 150.5 173.5 C 158 164, 163.5 151, 163.5 135 C 163.5 113, 150 89.5, 136 67.5 Z";
const MID_LEFT_PATH = "M 32 109.5 C 59 115, 87 127, 102.5 143.5 C 114 155.5, 121.5 170.5, 125 187 C 118 171.5, 107.5 157, 92 146.5 C 77 136.5, 63 132.5, 53 132 C 58.5 147.5, 66.5 162, 77.5 175 C 87.5 186.5, 99 195.5, 110 202 C 90.5 197.5, 72.5 186.5, 58 170 C 44.5 154.5, 36 133, 32 109.5 Z";
const MID_RIGHT_PATH = "M 240.00 109.50 C 213.00 115.00 185.00 127.00 169.50 143.50 C 158.00 155.50 150.50 170.50 147.00 187.00 C 154.00 171.50 164.50 157.00 180.00 146.50 C 195.00 136.50 209.00 132.50 219.00 132.00 C 213.50 147.50 205.50 162.00 194.50 175.00 C 184.50 186.50 173.00 195.50 162.00 202.00 C 181.50 197.50 199.50 186.50 214.00 170.00 C 227.50 154.50 236.00 133.00 240.00 109.50 Z";
const BOT_LEFT_PATH = "M 9.0 192.5 C 26.5 189.5, 44.5 184.5, 61.5 180.5 C 56.0 187.2, 49.0 192.2, 40.5 195.5 C 52.0 209.0, 70.0 218.5, 90.0 218.5 C 107.0 218.5, 122.5 214.0, 136.0 208.5 C 120.0 217.5, 99.0 223.5, 73.5 223.5 C 43.0 223.5, 20.5 211.0, 9.0 192.5 Z";
const BOT_RIGHT_PATH = "M 263.00 192.50 C 245.50 189.50 227.50 184.50 210.50 180.50 C 216.00 187.20 223.00 192.20 231.50 195.50 C 220.00 209.00 202.00 218.50 182.00 218.50 C 165.00 218.50 149.50 214.00 136.00 208.50 C 152.00 217.50 173.00 223.50 198.50 223.50 C 229.00 223.50 251.50 211.00 263.00 192.50 Z";

const VEC_CHARS = [
  { ch: "V", delay: "0.00s" },
  { ch: "E", delay: "0.06s" },
  { ch: "C", delay: "0.12s" },
];

const CONNECT_CHARS = [
  { ch: "C", delay: "0.20s" },
  { ch: "o", delay: "0.25s" },
  { ch: "n", delay: "0.30s" },
  { ch: "n", delay: "0.35s" },
  { ch: "e", delay: "0.40s" },
  { ch: "c", delay: "0.45s" },
  { ch: "t", delay: "0.50s" },
];

export default function InitialBootLoader({ onComplete }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), 3200);
    const doneTimer = setTimeout(() => {
      onComplete?.();
    }, 3550);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`${styles.bootOverlay} ${exiting ? styles.bootOverlayExiting : ""}`}
      role="status"
      aria-label="Loading VEC Connect"
    >
      <div className={styles.bgEffect} aria-hidden="true">
        {DUST_PARTICLES.map((p, idx) => (
          <i
            key={idx}
            className={`${styles.dustDot} ${idx % 2 === 0 ? styles.dustDotYellow : styles.dustDotBrown} ${p.desktopOnly ? styles.dustDotDesktop : ""}`}
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      <div className={styles.content}>
        <div className={styles.logoWrap}>
          <svg className={styles.logoSvg} viewBox="0 24 272 206" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <mask id="vecGearMaskBoot" maskUnits="userSpaceOnUse" x="0" y="0" width="272" height="230">
                <rect x="0" y="0" width="272" height="230" fill="white" />
                <rect x="0" y="139" width="272" height="91" fill="black" />
                <path d={CENTER_MASK_PATH} fill="black" stroke="black" strokeWidth="6.8" strokeLinejoin="round" />
                <path d={MID_LEFT_PATH} fill="black" stroke="black" strokeWidth="6.8" strokeLinejoin="round" />
                <path d={MID_RIGHT_PATH} fill="black" stroke="black" strokeWidth="6.8" strokeLinejoin="round" />
              </mask>
            </defs>

            <g className={styles.fillLayer}>
              <g mask="url(#vecGearMaskBoot)">
                <path className={styles.gearSpin} d={GEAR_PATH} fill="#FFC905" />
              </g>
              <g fill="#F38120">
                <path d={CENTER_PETAL_PATH} />
                <path d={MID_LEFT_PATH} />
                <path d={MID_RIGHT_PATH} />
                <path d={BOT_LEFT_PATH} />
                <path d={BOT_RIGHT_PATH} />
              </g>
            </g>

            <path
              className={`${styles.drawStroke} ${styles.drawGear}`}
              pathLength="100"
              d={GEAR_PATH}
              stroke="#FFC905"
              mask="url(#vecGearMaskBoot)"
            />
            <path className={`${styles.drawStroke} ${styles.drawCenter}`} pathLength="100" d={CENTER_PETAL_PATH} stroke="#F38120" />
            <path className={`${styles.drawStroke} ${styles.drawMid}`} pathLength="100" d={MID_LEFT_PATH} stroke="#F38120" />
            <path className={`${styles.drawStroke} ${styles.drawMid}`} pathLength="100" d={MID_RIGHT_PATH} stroke="#F38120" />
            <path className={`${styles.drawStroke} ${styles.drawBot}`} pathLength="100" d={BOT_LEFT_PATH} stroke="#F38120" />
            <path className={`${styles.drawStroke} ${styles.drawBot}`} pathLength="100" d={BOT_RIGHT_PATH} stroke="#F38120" />
          </svg>
        </div>

        <div className={styles.titleBlock}>
          <span className={styles.titleVec}>
            {VEC_CHARS.map((item, i) => (
              <span key={i} className={styles.ch} style={{ animationDelay: item.delay }}>
                {item.ch}
              </span>
            ))}
          </span>
          <span className={styles.titleConnect}>
            {CONNECT_CHARS.map((item, i) => (
              <span key={i} className={styles.ch} style={{ animationDelay: item.delay }}>
                {item.ch}
              </span>
            ))}
          </span>
        </div>

        <p className={styles.tagline}>Learn. Connect. Grow.</p>
      </div>
    </div>
  );
}
