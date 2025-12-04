@echo off
echo Starting Flask YOLO Server...
cd /d "%~dp0"
call myenv\Scripts\activate.bat
python flask_yolo_server.py
pause

