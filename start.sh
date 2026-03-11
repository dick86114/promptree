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
if ss -ltnp 2>/dev/null | grep -q ":$PORT"; then
    echo "Port $PORT is already in use. Stop the existing service first."
    exit 1
fi

nohup pnpm dev --port $PORT > "$LOG_FILE" 2>&1 &
NEW_PID=$!
echo $NEW_PID > "$PID_FILE"

sleep 1
if ! ps -p $NEW_PID > /dev/null 2>&1; then
    echo "Service failed to start. Check $LOG_FILE for details."
    rm -f "$PID_FILE"
    exit 1
fi

if ! ss -ltnp 2>/dev/null | grep -q ":$PORT"; then
    echo "Service did not bind to port $PORT. Check $LOG_FILE for details."
    rm -f "$PID_FILE"
    exit 1
fi

echo "Service started with PID $NEW_PID. Logs are being written to $LOG_FILE."
