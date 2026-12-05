---
name: Parcelpoint
one_liner: Delivery slots, routing and proof of delivery for independent grocers with one to ten stores.
stage: beta
owner: Group PM
updated: 2026-11-20
personas: [store-owner, ops-manager, driver]
category: Last-mile delivery software
links: [https://parcelpoint.example, https://docs.parcelpoint.example]
spec: "0.1"
---

# Parcelpoint

## Problem

Independent grocers lose online orders because they cannot promise a delivery time. Most run deliveries from
a spreadsheet and a group chat: slots are oversold on Saturdays, drivers zig-zag across town, and a missed
delivery costs the store the basket plus a refund. The big chains solved this with in-house routing teams that
a three-store grocer cannot afford.

## Solution

Parcelpoint gives the store a slot calendar that never oversells (capacity is computed from drivers and vans),
plans each driver's route the evening before, and collects photo proof of delivery in a driver app. It plugs
into Shopify and WooCommerce checkouts, so customers pick a slot when they pay.

## Users

- **Buyers**: store owners and operations managers at independent grocers, 1 to 10 stores, UK and Ireland.
- **Daily users**: dispatchers who plan routes, and drivers who use the app on the road.
- **End customers** see Parcelpoint only as the slot picker at checkout and the delivery text messages.

## Non-goals

- Running our own driver fleet or marketplace of couriers.
- Restaurant and takeaway delivery (minutes, not slots).
- Warehouse picking and inventory.

## Glossary

- **Slot**: a two-hour delivery window with a capacity in orders.
- **Run**: one van's planned route for one slot.
- **POD**: proof of delivery (photo, timestamp, GPS point).
