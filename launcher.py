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
    frontend_dir = os.path.join(base_dir, "frontend")
    sidecar_dir = os.path.join(backend_dir, "whatsapp-sidecar")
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

    node_cmd = shutil.which("node") or "node"
    npm_cmd = shutil.which("npm") or "npm"
    ngrok_cmd = shutil.which("ngrok") or "ngrok"
    
    backend_process = None
    sidecar_process = None
    frontend_process = None
    ngrok_process = None

    print("[1/4] Starting FastAPI Backend on port 8000...")
    try:
        backend_process = subprocess.Popen(
            [venv_python, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload"],
            cwd=backend_dir,
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
        )
    except Exception as e:
        print(f"Error starting backend: {e}")
        input("Press Enter to exit...")
        return
    
    time.sleep(2)
    
    # Start WhatsApp Sidecar if available
    sidecar_script = os.path.join(sidecar_dir, "src", "index.js")
    if os.path.exists(sidecar_script) and shutil.which("node"):
        print("[2/4] Starting WhatsApp Bot Sidecar on port 3001...")
        try:
            sidecar_process = subprocess.Popen(
                [node_cmd, "src/index.js"],
                cwd=sidecar_dir,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
            )
            time.sleep(1)
        except Exception as e:
            print(f"Warning: Could not start WhatsApp sidecar ({e}).")
    else:
        print("[2/4] Skipping WhatsApp Sidecar (Node.js or sidecar script not found)...")

    # Start Frontend Dev Server if available
    if os.path.exists(os.path.join(frontend_dir, "package.json")) and shutil.which("npm"):
        print("[3/4] Starting Vite Frontend Server on port 5173...")
        try:
            frontend_process = subprocess.Popen(
                [npm_cmd, "run", "dev"],
                cwd=frontend_dir,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
            )
            time.sleep(1.5)
        except Exception as e:
            print(f"Warning: Could not start Frontend server ({e}).")
    else:
        print("[3/4] Skipping Frontend server (npm or frontend package.json not found)...")

    # Start Ngrok Tunnel if installed
    if shutil.which("ngrok"):
        print("[4/4] Exposing backend via Ngrok tunnel...")
        try:
            ngrok_process = subprocess.Popen(
                [ngrok_cmd, "http", "8000", "--domain=cheerful-trout-ace.ngrok-free.app"],
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
            )
        except Exception as e:
            print(f"Warning: Could not start ngrok ({e}).")
    else:
        print("[4/4] Skipping Ngrok (ngrok command not found in PATH)...")
    
    print("\n" + "=" * 60)
    print("STATUS          : ONLINE")
    print("Local Frontend  : http://localhost:5173")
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
            if backend_process.poll() is not None:
                print("\n[CRITICAL] Backend process stopped unexpectedly.")
                break
    except KeyboardInterrupt:
        pass
    except Exception as e:
        print(f"\nUnexpected launcher error: {e}")
    finally:
        print("\nShutting down processes...")
        for proc in [backend_process, sidecar_process, frontend_process, ngrok_process]:
            if proc and proc.poll() is None:
                try:
                    if os.name == 'nt':
                        proc.send_signal(signal.CTRL_BREAK_EVENT)
                    else:
                        proc.terminate()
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
