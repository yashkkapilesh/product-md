# Parcelpoint (beta)
Delivery slots, routing and proof of delivery for independent grocers with one to ten stores.
Owner: Group PM. Updated 2026-11-20. Source: product/ (product.md spec 0.1).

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

## Personas
### Operations manager (ops-manager)
Operations manager, 4 to 10 stores, 30% of users
Goals: One view of capacity across all stores for the week ahead.; Plan routes in minutes, not an hour every evening.; Settle delivery disputes with proof.
Pains: Copying orders from three shop admin panels into a spreadsheet.; No proof when a customer says the order never came.

### Independent store owner (store-owner)
Owner-operator, 1 to 3 stores, 55% of users
Goals: Take more online orders without hiring a dispatcher.; Stop refunding missed deliveries.; Know on Friday night that Saturday is under control.
Pains: Oversold Saturday slots that turn into apology calls.; Drivers paid by the hour while they cross town twice.; Tools built for chains, priced per seat.
Quotes: "I don't need another dashboard. I need Saturday to not be a disaster." (interview, Sept 2026) "We turned off evening slots because we couldn't trust them." (interview, Aug 2026)

## Strategy (2027-H1)

Every independent grocer can promise a delivery time as confidently as a supermarket chain, without hiring a
logistics team. By the end of 2027, Parcelpoint plans one in five independent grocery deliveries in the UK.

Bets:
- Self-serve onboarding: a store goes live in a day without a call with us, because sales-led onboarding caps us at 30 new stores a month. [moves activation-rate]
- Route quality as the moat: better routes mean more drops per run, which is the number owners feel in their wage bill. [moves drops-per-run]
- Saturday capacity: let stores borrow drivers from a nearby Parcelpoint store on peak days.
- Checkout everywhere: ship the Square Online plugin after Shopify and WooCommerce. [moves checkout-coverage]

Not doing: No courier marketplace this half, even though two investors keep asking.; No US launch before we pass 1,000 UK stores.

Principles: A promised slot is sacred: when in doubt, show less capacity, never oversell.; Drivers are users too. Anything that adds a tap to a drop needs a reason measured in minutes saved.

## Metrics (as of 2026-11-30)
North star: On-time deliveries per week (on-time-deliveries): 18,400 deliveries/week now, target 30,000 deliveries/week. Counts: Orders delivered inside the promised slot, Monday to Sunday, across all live stores.
- Store activation rate (activation-rate): 41% now, target 65%
- Drops per run (drops-per-run): 11.2 drops now, target 14 drops
- Slot oversell rate (slot-oversell-rate): 2.4% now, target 0.5% (lower is better)
- Checkout coverage (Checkout_Coverage): 78% now, no target

## Recent decisions
- 0004 (2026-11-14, accepted) No courier marketplace in 2027-H1
- 0003 (2026-08-21, accepted) Plan routes overnight, not in real time
- 0002 (2026-07-03, accepted) Shopify checkout integration first
- 0001 (2026-06-12, accepted) Charge per delivery, not per seat
