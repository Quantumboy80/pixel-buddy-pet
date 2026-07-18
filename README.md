# Sayan Pixel Buddy - Standalone Windows Desktop Cursor Pet 👾

An interactive, 16-bit retro pixel art desktop companion that crawls globally on your Windows screen and chases your mouse cursor, inspired by the classic **Oneko Cat**.

---

## ✨ Features

* **Cursor Chasing**: The character follows the Windows mouse cursor globally across all windows.
* **Pixel-Art Scale**: Crisp `32x32` pixels retro sprite rendering.
* **Instant Wakeup**: The pet automatically and silently wakes up and starts running the moment cursor movement is detected.
* **Snoozing**: Stands idle for 4 seconds when the cursor stops, then wiggles and falls asleep.
* **Dragging**: Pick up the pet using the left mouse button and throw it anywhere on your screen.
* **Action Menu**: Right-click the pet to:
  * 🍪 **Feed Cookie**: Triggers a happy jump.
  * ☕ **Give Coffee**: Boosts speed to overclock mode (moves at double speed for 5 seconds!).
  * 🚪 **Close Pet**: Cleanly exits the app.

---

## 🚀 How to Run (Python)

If you have Python installed, you can run the source code directly:

1. Clone this repository.
2. Install the Pillow dependency:
   ```bash
   pip install Pillow
   ```
3. Run the pet script:
   ```bash
   python desktop_pet.py
   ```

---

## 🛠️ How it was compiled to a Standalone Executable

The standalone `.exe` was packaged using PyInstaller:

```bash
pip install pyinstaller
python -m PyInstaller --onefile --noconsole --add-data "assets;assets" desktop_pet.py
```

This compiles a single, self-contained `desktop_pet.exe` under the `dist/` directory that runs without Python installed.
