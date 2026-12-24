# Tuya Temperature Dashboard

A simple one-glance web dashboard for Tuya / Smart Life thermostats and TRVs.
All room temperatures on one screen: current temperature on an arc,
setpoint as a dot, adjustment only with − and + buttons.

Built because Alexa, Google Home and SmartThings do not show current
temperatures for many Tuya thermostats.

![Dashboard screenshot](screenshot.jpg)

## Features

- Live current + setpoint temperature per room, two tiles per row
- Floor filter (All / Floor 1 / Floor 2)
- Average house temperature and outdoor temperature in the top bar
- Setpoint adjustment with discrete − / + buttons only
  (no dials or sliders, so scrolling never changes a temperature)
- Optional tiles for a robot vacuum and a temperature/humidity sensor

## How it works

A tiny Vercel serverless backend talks to the Tuya Cloud API with your
own Tuya IoT project keys. Keys live only in Vercel Environment
Variables, never in the code.

## Setup

1. Create a Smart Home cloud project at platform.tuya.com and link
   your Smart Life app account (Devices → Link App Account).
2. Subscribe the project to the IoT Core API service.
3. Deploy this repo to Vercel.
4. In Vercel → Settings → Environment Variables add:
   - `TUYA_ACCESS_ID` — from your Tuya project Overview
   - `TUYA_ACCESS_SECRET` — from your Tuya project Overview
   - `TUYA_BASE_URL` — optional, defaults to `https://openapi.tuyaeu.com`
     (use the endpoint for your data center)
   - `TUYA_EXTRA_DEVICE_IDS` — optional, comma-separated device IDs
     that the project device list does not return (e.g. sub-devices)
5. Edit the room list in `public/index.html` (`FLOORS`) to match your
   device names in Smart Life.
6. Redeploy.

## Security note

The dashboard opens without a login. Anyone with the link can see the
temperatures and change setpoints. Keep the link private, or add your
own protection before sharing it.

## Feedback welcome

Issues and ideas are welcome — especially from people whose thermostats
also hide their current temperature in Alexa / Google Home.
