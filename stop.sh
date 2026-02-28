#!/bin/bash

PORT=1953
PID_FILE="server.pid"

if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")
    echo "Stopping service with PID $PID..."
    kill $PID 2>/dev/null
    rm "$PID_FILE"
    echo "Service stopped."
else
    echo "PID file not found. Checking port $PORT..."
    # Fallback to kill by port
    fuser -k $PORT/tcp > /dev/null 2>&1
    if [ $? -eq 0 ]; then
        echo "Service on port $PORT stopped."
    else
        echo "No service running on port $PORT."
    fi
fi
