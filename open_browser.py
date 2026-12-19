import time
import urllib.request
import webbrowser

for _ in range(120):
    try:
        with urllib.request.urlopen("http://127.0.0.1:8000/", timeout=1):
            pass
    except OSError:
        time.sleep(0.5)
    else:
        webbrowser.open("http://127.0.0.1:8000/")
        break
