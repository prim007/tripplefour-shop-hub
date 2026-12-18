# Security architecture

- Retrieve wholesale banking details through a caller-authenticated function and existing partner membership policies; never bundle account or branch numbers in browser code, because client redirects do not protect bundled data.

# Box Variety

- Boxes, box items, add-ons, their prices and stock live in the `variety_boxes` and `box_items` tables, never in code, because the owner edits them in the admin dashboard.
- Price and stock rules for a built box live only in `supabase/functions/_shared/box-pricing.ts`; the website imports that file and `create-order` re-prices from the database, because browser-sent names and prices are untrusted.
