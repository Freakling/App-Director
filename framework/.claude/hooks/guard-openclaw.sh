#!/bin/bash
# App-Director guard for OpenCLAW commands

# Check if this is an OpenCLAW command
case "$1" in
    record-approval|record-watch|session-touched|guard-openclaw|guard-commands)
        exit 0
        ;;
    *)
        exit 1
        ;;
esac

exit 0
