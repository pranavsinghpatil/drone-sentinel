

# SentryAI — Autonomous Security Intelligence System

## Overview
A dark-themed, professional drone surveillance command center UI with real-time simulated feeds, event logging, AI query interface, and alert system.

## Layout Structure

### Top Header Bar
- "SentryAI Control Center" branding with subtle glow
- Pulsing green "System Active" status indicator
- Live clock updating every second
- Drone status badges (Online/Offline)

### Left Panel — Live Feed (60% width)
- Large video container with HUD-style grid overlay
- Simulated feed using a looping canvas animation with scan lines
- Bounding box overlays that appear/disappear (mock detections)
- Caption overlay bar: "Vehicle detected at gate" etc.
- Corner markers and crosshair elements for realism

### Right Panel — Event Stream (40% width)
- Scrollable real-time log feed with auto-scroll
- Color-coded entries: INFO (gray), EVENT (blue), ALERT (red with glow)
- Timestamps on each entry
- New events fade/slide in every few seconds from mock data
- Alert entries have red left border and subtle pulse

### Bottom Panel — Query & Intelligence
- Dark input field: "Ask SentryAI… (e.g., show all suspicious activity)"
- Submit button with subtle animation
- Response area showing structured AI-like answers with typing effect

### Summary Stats Bar
- Compact row of metric cards: Vehicles Detected, People Detected, Suspicious Activities, Active Drones
- Numbers animate/count up on change

## Alert System
- Floating toast-style notifications for ALERT events
- Red border glow + slight shake animation
- Auto-dismiss after 5 seconds
- Stacks if multiple alerts fire

## Simulated Real-Time Behavior
- Mock event generator fires new log entries every 3-8 seconds
- Detection overlays cycle through predefined scenarios
- Stats counters increment with events
- Alerts trigger randomly every 20-30 seconds

## Design System
- Background: near-black (#0a0a0f) with subtle blue-tinted gradients
- Borders: dark gray with slight opacity
- Accent colors: Green (#00ff88), Red (#ff3333), Blue (#3388ff), Yellow (#ffaa00)
- Font: system monospace for data, sans-serif for headings
- All panels have subtle glass-morphism borders

## File Structure
- `pages/Index.tsx` — Main command center layout
- `components/sentry/HeaderBar.tsx` — Top status bar with clock
- `components/sentry/LiveFeed.tsx` — Video feed with HUD overlay
- `components/sentry/EventStream.tsx` — Real-time log panel
- `components/sentry/QueryPanel.tsx` — AI query interface
- `components/sentry/StatsBar.tsx` — Summary metrics
- `components/sentry/AlertNotification.tsx` — Floating alert popups
- `hooks/useMockEvents.ts` — Mock event generator hook
- `lib/mockData.ts` — Event templates and scenarios

