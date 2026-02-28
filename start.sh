#!/bin/bash

PORT=1953
PID_FILE="server.pid"
LOG_FILE="server.log"

# Check if PID file exists
if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")
    if ps -p $PID > /dev/null 2>&1; then
        echo "Service is already running with PID $PID."
        exit 0
    else
        echo "PID file exists but process is not running. Cleaning up."
        rm "$PID_FILE"
    fi
fi

echo "Starting service on port $PORT..."
nohup pnpm dev --port $PORT > "$LOG_FILE" 2>&1 &
NEW_PID=$!
echo $NEW_PID > "$PID_FILE"
echo "Service started with PID $NEW_PID. Logs are being written to $LOG_FILE."
