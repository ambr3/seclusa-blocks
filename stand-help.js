window.STAND_COPY = {
  "sounds": [
    { "label": "All sound", "key": "blockfall-sound-enabled", "legacyKey": "ssc.pref_key_sound_enabled" },
    { "label": "Music", "key": "blockfall-music-muted", "on": "false", "off": "true", "defaultOn": false },
    { "label": "Effects", "key": "blockfall-sfx-muted", "on": "false", "off": "true" }
  ],
  "rules": [
    "Stack 14 named tools inside the 9×16 vault. Only full rows clear.",
    "QUAD clears four rows in one lock for a heavy score bonus.",
    "Streak climbs on consecutive clearing locks, boosting score up to ×2.0.",
    "Vault charges on every cleared line and pays a bonus at 10.",
    "Pressure starts at your chosen slider level (1–100) and rises every 8 lines.",
    "Swipe (portrait & phones): drag left/right to move, tap or swipe up to rotate, drag down to soft-drop, flick down to hard-drop.",
    "Tablet landscape: dedicated Hard Drop on one side, Rotate + arrows + Soft Drop on the other (swap sides in Settings)."
  ],
  "keys": [
    { "action": "Move", "caps": ["←", "→"] },
    { "action": "Rotate", "caps": ["↑"] },
    { "action": "Soft drop", "caps": ["↓"] },
    { "action": "Hard drop", "caps": ["Space"] },
    { "action": "Pause", "caps": ["P"] }
  ],
  "about": [
    "Privacy-first falling-block puzzle. Scores and settings stay on this device — no accounts, no ads, no network calls.",
    "Open source under GPL-3.0."
  ]
};
