import subprocess
import time
import os
import sys
import signal

def main():
    print("=" * 60)
    print("         PROJECT CHIMERA - COGNITION SYSTEM LAUNCHER")
    print("=" * 60)
    
    # Get base directory of the launcher
    if getattr(sys, 'frozen', False):
        base_dir = os.path.dirname(sys.executable)
    else:
        base_dir = os.path.dirname(os.path.abspath(__file__))
    
    backend_dir = os.path.join(base_dir, "backend")
    venv_python = os.path.join(backend_dir, ".venv", "Scripts", "python.exe")
    
    if not os.path.exists(venv_python):
        print(f"Error: Python virtual environment not found at: {venv_python}")
        input("Press Enter to exit...")
        return

    print("[1/2] Starting FastAPI Backend on port 8000...")
    backend_process = subprocess.Popen(
        [venv_python, "-m", "uvicorn", "app.main:app", "--host", "::", "--port", "8000"],
        cwd=backend_dir,
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
    )
    
    # Give backend a moment to bind to the port
    time.sleep(2)
    
    print("[2/2] Exposing backend via Ngrok permanent URL...")
    print("Permanent URL: https://cheerful-trout-ace.ngrok-free.app")
    
    # Attempt to locate ngrok in Path or system environment
    ngrok_cmd = "ngrok"
    ngrok_process = subprocess.Popen(
        [ngrok_cmd, "http", "8000", "--domain=cheerful-trout-ace.ngrok-free.app"],
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
    )
    
    print("\n" + "=" * 60)
    print("STATUS: ONLINE")
    print("URL   : https://cheerful-trout-ace.ngrok-free.app")
    print("=" * 60)
    print("Keep this window open. Press Ctrl+C to safely shut down both servers.")
    
    try:
        while True:
            time.sleep(1)
            # Check if processes crashed
            if backend_process.poll() is not None:
                print("\n[CRITICAL] Backend process stopped unexpectedly.")
                break
            if ngrok_process.poll() is not None:
                print("\n[CRITICAL] Ngrok process stopped unexpectedly.")
                break
    except KeyboardInterrupt:
        pass
    finally:
        print("\nShutting down processes...")
        try:
            if os.name == 'nt':
                # On Windows, sending CTRL_BREAK_EVENT is cleaner for process trees
                backend_process.send_signal(signal.CTRL_BREAK_EVENT)
                ngrok_process.send_signal(signal.CTRL_BREAK_EVENT)
            else:
                backend_process.terminate()
                ngrok_process.terminate()
        except Exception:
            pass
        time.sleep(1)
        print("Shutdown complete.")

if __name__ == "__main__":
    main()
