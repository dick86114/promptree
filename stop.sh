#!/bin/bash

PORT=1953
PID_FILE="server.pid"

if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")
    echo "Stopping service with PID $PID..."
    kill $PID 2>/dev/null || true
    rm -f "$PID_FILE"
fi

echo "Ensuring port $PORT is free..."
fuser -k $PORT/tcp > /dev/null 2>&1 || true

if ss -ltnp 2>/dev/null | grep -q ":$PORT"; then
    echo "Failed to stop service on port $PORT."
    exit 1
fi

echo "Service stopped."
