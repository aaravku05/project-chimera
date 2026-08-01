import subprocess
import time
import os
import sys
import signal
import shutil

def main():
    print("=" * 60)
    print("         PROJECT CHIMERA - COGNITION SYSTEM LAUNCHER")
    print("=" * 60)
    
    # Get base directory of the launcher
    if getattr(sys, 'frozen', False):
        exe_dir = os.path.dirname(sys.executable)
        if os.path.exists(os.path.join(exe_dir, "backend")):
            base_dir = exe_dir
        elif os.path.exists(os.path.join(os.path.dirname(exe_dir), "backend")):
            base_dir = os.path.dirname(exe_dir)
        else:
            base_dir = exe_dir
    else:
        base_dir = os.path.dirname(os.path.abspath(__file__))
    
    backend_dir = os.path.join(base_dir, "backend")
    venv_python = os.path.join(backend_dir, ".venv", "Scripts", "python.exe")
    
    if not os.path.exists(venv_python):
        sys_python = shutil.which("python") or sys.executable
        if os.path.exists(os.path.join(backend_dir, "app", "main.py")):
            print(f"Notice: Custom virtualenv not found at {venv_python}. Using system Python: {sys_python}")
            venv_python = sys_python
        else:
            print(f"Error: Backend directory not found at: {backend_dir}")
            input("Press Enter to exit...")
            return

    # Locate node executable for WhatsApp sidecar
    node_cmd = shutil.which("node") or "node"
    sidecar_dir = os.path.join(backend_dir, "whatsapp-sidecar")
    sidecar_script = os.path.join(sidecar_dir, "src", "index.js")
    
    sidecar_process = None

    print("[1/3] Starting FastAPI Backend on port 8000...")
    try:
        backend_process = subprocess.Popen(
            [venv_python, "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"],
            cwd=backend_dir,
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
        )
    except Exception as e:
        print(f"Error starting backend: {e}")
        input("Press Enter to exit...")
        return
    
    # Give backend a moment to bind to the port
    time.sleep(2)
    
    # Start WhatsApp Sidecar if available
    if os.path.exists(sidecar_script) and shutil.which("node"):
        print("[2/3] Starting WhatsApp Bot Sidecar on port 3001...")
        try:
            sidecar_process = subprocess.Popen(
                [node_cmd, "src/index.js"],
                cwd=sidecar_dir,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
            )
            time.sleep(1)
        except Exception as e:
            print(f"Warning: Could not start WhatsApp sidecar ({e}). Phone verification will run offline.")
    else:
        print("[2/3] Skipping WhatsApp Sidecar (Node.js or sidecar script not found)...")

    # Locate ngrok executable
    ngrok_cmd = shutil.which("ngrok") or "ngrok"

    print("[3/3] Exposing backend via Ngrok permanent URL...")
    print("Permanent URL: https://cheerful-trout-ace.ngrok-free.app")
    
    ngrok_process = None
    try:
        ngrok_process = subprocess.Popen(
            [ngrok_cmd, "http", "8000", "--domain=cheerful-trout-ace.ngrok-free.app"],
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
        )
    except Exception as e:
        print(f"Warning: Could not start ngrok ({e}). Backend will run locally only.")
    
    print("\n" + "=" * 60)
    print("STATUS          : ONLINE")
    print("Local Backend   : http://localhost:8000")
    if sidecar_process:
        print("WhatsApp Bot    : http://localhost:3001")
    if ngrok_process:
        print("Ngrok Tunnel    : https://cheerful-trout-ace.ngrok-free.app")
    print("=" * 60)
    print("Keep this window open. Press Ctrl+C to safely shut down all servers.")
    
    try:
        while True:
            time.sleep(1)
            # Check if processes crashed
            if backend_process.poll() is not None:
                print("\n[CRITICAL] Backend process stopped unexpectedly.")
                break
            if sidecar_process and sidecar_process.poll() is not None:
                print("\n[WARNING] WhatsApp sidecar process stopped unexpectedly.")
                break
            if ngrok_process and ngrok_process.poll() is not None:
                print("\n[WARNING] Ngrok process stopped unexpectedly.")
                break
    except KeyboardInterrupt:
        pass
    except Exception as e:
        print(f"\nUnexpected launcher error: {e}")
    finally:
        print("\nShutting down processes...")
        try:
            if backend_process and backend_process.poll() is None:
                if os.name == 'nt':
                    backend_process.send_signal(signal.CTRL_BREAK_EVENT)
                else:
                    backend_process.terminate()
            if sidecar_process and sidecar_process.poll() is None:
                if os.name == 'nt':
                    sidecar_process.send_signal(signal.CTRL_BREAK_EVENT)
                else:
                    sidecar_process.terminate()
            if ngrok_process and ngrok_process.poll() is None:
                if os.name == 'nt':
                    ngrok_process.send_signal(signal.CTRL_BREAK_EVENT)
                else:
                    ngrok_process.terminate()
        except Exception:
            pass
        time.sleep(1)
        print("Shutdown complete.")

if __name__ == "__main__":
    try:
        main()
    except Exception as err:
        print(f"\n[FATAL ERROR] {err}")
        input("Press Enter to exit...")
