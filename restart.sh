#!/bin/bash

echo "Restarting service..."
./stop.sh
sleep 2
./start.sh
