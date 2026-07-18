import tkinter as tk
from PIL import Image, ImageTk, ImageDraw
import math
import time
import os
import threading
import sys

def get_resource_path(relative_path):
    """ Get absolute path to resource, works for dev and for PyInstaller """
    try:
        base_path = sys._MEIPASS
    except Exception:
        base_path = os.path.dirname(os.path.abspath(__file__))
    return os.path.join(base_path, relative_path)

# --- Desktop Cursor Pet App ---
class DesktopPet:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("Pixel Buddy")
        
        # Sizing and Window Settings (Size matches standard Oneko: 32x32)
        self.pet_size = 32
        self.root.overrideredirect(True) # Borderless window
        self.root.wm_attributes("-topmost", True) # Always on top
        
        # Transparency Mask on Windows
        # We replace backgrounds with Magenta (#FF00FF) and set it as transparent
        self.trans_color = '#FF00FF'
        self.root.config(bg=self.trans_color)
        self.root.wm_attributes("-transparentcolor", self.trans_color)
        
        # Sprite Label
        self.label = tk.Label(self.root, bg=self.trans_color, bd=0, highlightthickness=0)
        self.label.pack()
        
        # State Machine Variables
        self.state = 'idle' # idle, chasing, sleeping
        self.pet_x = self.root.winfo_screenwidth() // 2 - 16
        self.pet_y = self.root.winfo_screenheight() // 2 - 16
        
        # Pointer Target coordinates
        self.mouse_x = self.pet_x + 16
        self.mouse_y = self.pet_y + 16
        
        # Chase parameters
        self.speed = 8
        self.chase_threshold = 24 # Closer threshold since size is 32px
        self.idle_time = 0
        self.frame_toggle = True
        
        # Loading processed assets
        self.frames = {}
        self.load_and_process_sprites()
        
        # Dragging variables
        self.is_dragging = False
        self.drag_offset_x = 0
        self.drag_offset_y = 0
        
        # Event bindings on the label
        self.label.bind("<Button-1>", self.start_drag)
        self.label.bind("<B1-Motion>", self.drag)
        self.label.bind("<ButtonRelease-1>", self.stop_drag)
        self.label.bind("<Double-Button-1>", self.on_double_click)
        
        # Menu via Right Click
        self.create_context_menu()
        self.label.bind("<Button-3>", self.show_context_menu)
        
        # Position window initially
        self.update_window_position()
        
        # Start core loop (runs at 100ms / 10 FPS for pixel aesthetic)
        self.tick()

    # --- Load & Clean Sprites (Flood-fill backgrounds) ---
    def load_and_process_sprites(self):
        assets_dir = get_resource_path('assets')
        
        sprite_files = {
            'idle': 'pixel_idle.png',
            'run1': 'pixel_run1.png',
            'run2': 'pixel_run2.png',
            'sleep': 'pixel_sleep.png'
        }
        
        for name, filename in sprite_files.items():
            path = os.path.join(assets_dir, filename)
            if os.path.exists(path):
                # Clean up and resize sprite
                img = self.clean_background(path)
                
                # Create standard frame
                self.frames[name] = ImageTk.PhotoImage(img)
                
                # Create horizontally flipped frame (for running left/right)
                flipped_img = img.transpose(Image.FLIP_LEFT_RIGHT)
                self.frames[f"{name}_flipped"] = ImageTk.PhotoImage(flipped_img)
            else:
                print(f"Warning: Sprite not found at {path}")

    def clean_background(self, file_path):
        # Open and convert to RGBA
        img = Image.open(file_path).convert("RGBA")
        img = img.resize((self.pet_size, self.pet_size), Image.Resampling.NEAREST)
        
        # Replace white background with Magenta (#FF00FF)
        draw = ImageDraw.Draw(img)
        magenta_color = (255, 0, 255, 255)
        
        w, h = img.size
        # Border flood fills
        for start_point in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
            pixel = img.getpixel(start_point)
            # If the pixel is close to white, flood fill it
            if pixel[0] > 220 and pixel[1] > 220 and pixel[2] > 220:
                try:
                    ImageDraw.floodfill(img, start_point, magenta_color, thresh=40)
                except Exception:
                    ImageDraw.floodfill(img, start_point, magenta_color)
                    
        return img

    # --- Right Click Context Menu ---
    def create_context_menu(self):
        self.menu = tk.Menu(self.root, tearoff=0)
        self.menu.add_command(label="🍪 Feed Cookie", command=self.feed_cookie)
        self.menu.add_command(label="☕ Give Coffee (Zoomies!)", command=self.give_coffee)
        self.menu.add_separator()
        self.menu.add_command(label="🚪 Close Pet", command=self.root.destroy)

    def show_context_menu(self, event):
        self.menu.post(event.x_root, event.y_root)

    # --- Interaction Handlers ---
    def feed_cookie(self):
        if self.state == 'sleeping':
            self.wake_up()
        self.jump_bounce()

    def give_coffee(self):
        if self.state == 'sleeping':
            self.wake_up()
        self.speed = 15 # temporary zoomies speed
        self.jump_bounce()
        self.root.after(5000, self.reset_speed)

    def reset_speed(self):
        self.speed = 8

    def jump_bounce(self):
        original_y = self.pet_y
        def jump_up():
            self.pet_y -= 15
            self.update_window_position()
            self.root.after(100, fall_down)
            
        def fall_down():
            self.pet_y = original_y
            self.update_window_position()
            
        jump_up()

    # --- Mouse Dragging Event Listeners ---
    def start_drag(self, event):
        self.is_dragging = True
        self.idle_time = 0
        self.drag_offset_x = event.x
        self.drag_offset_y = event.y
        self.state = 'idle'
        self.set_sprite('idle')

    def drag(self, event):
        if not self.is_dragging:
            return
        self.pet_x = event.x_root - self.drag_offset_x
        self.pet_y = event.y_root - self.drag_offset_y
        self.update_window_position()

    def stop_drag(self, event):
        self.is_dragging = False
        self.mouse_x, self.mouse_y = self.root.winfo_pointerxy()

    def on_double_click(self, event):
        if self.state == 'sleeping':
            self.wake_up()
        else:
            self.jump_bounce()

    def wake_up(self):
        self.state = 'idle'
        self.idle_time = 0
        self.set_sprite('idle')

    # --- Sprite Setter ---
    def set_sprite(self, name):
        if name in self.frames:
            self.label.config(image=self.frames[name])
        else:
            self.label.config(image=self.frames.get('idle'))

    # --- Loop Ticks ---
    def update_window_position(self):
        self.root.geometry(f"{self.pet_size}x{self.pet_size}+{int(self.pet_x)}+{int(self.pet_y)}")

    def tick(self):
        # Query global cursor positions
        self.mouse_x, self.mouse_y = self.root.winfo_pointerxy()
        
        # If user is manually dragging, skip motion updates
        if self.is_dragging:
            self.root.after(100, self.tick)
            return

        # Center point of the pet
        centerX = self.pet_x + self.pet_size // 2
        centerY = self.pet_y + self.pet_size // 2
        
        dx = self.mouse_x - centerX
        dy = self.mouse_y - centerY
        distance = math.sqrt(dx*dx + dy*dy)

        # Chase cursor if distance exceeds threshold
        if distance > self.chase_threshold:
            # Wake up instantly if mouse moves, and start chasing
            if self.state == 'sleeping' or self.state == 'idle':
                self.state = 'chasing'
                self.idle_time = 0

            angle = math.atan2(dy, dx)
            self.pet_x += math.cos(angle) * self.speed
            self.pet_y += math.sin(angle) * self.speed
            
            # Constrain positions to desktop bounds
            max_x = self.root.winfo_screenwidth() - self.pet_size
            max_y = self.root.winfo_screenheight() - self.pet_size
            self.pet_x = max(0, min(max_x, self.pet_x))
            self.pet_y = max(0, min(max_y, self.pet_y))
            
            self.update_window_position()
            
            # Alternate walk frames
            self.frame_toggle = not self.frame_toggle
            frame_key = 'run1' if self.frame_toggle else 'run2'
            
            # Flip image depending on horizontal travel direction
            if dx < 0:
                self.set_sprite(frame_key)
            else:
                self.set_sprite(f"{frame_key}_flipped")
        else:
            # Caught up with mouse target
            if self.state == 'chasing':
                self.state = 'idle'
                self.set_sprite('idle')
                self.idle_time = 0
            elif self.state == 'idle':
                self.idle_time += 1
                # After 4 seconds of idle (40 ticks), sleep
                if self.idle_time > 40:
                    self.state = 'sleeping'
                    self.set_sprite('sleep')

        self.root.after(100, self.tick)


# Run program
if __name__ == "__main__":
    app = DesktopPet()
    app.root.mainloop()
