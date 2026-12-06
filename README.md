# Reiki by Sean Henne: website

Static website for Reiki by Sean Henne, a Reiki practice in Sarasota, Florida.

Live site: https://reikibyseanhenne.com

Static HTML, CSS, and JavaScript hosted on Cloudflare Pages. Booking links go to Cal.com. Card payments use Stripe payment links.

## Features

- Service pages for in-person Reiki, distance Reiki, dog energy work, crystal grids, home and business energy clearing, private spiritual mentorship, and end-of-life companionship
- Location price finder for sessions away from the studio
- Online booking
- Payments, including Stripe payment links, plus Venmo, Zelle, cash, and check on the booking page
- Testimonials
- Privacy policy and a delete-account page

## How the price finder works

The live site runs on Cloudflare Pages in advanced mode. Production uses a generated worker that inlines the site files. The readable copy is `worker/_worker.js`, with those site files, headers, and redirects stubbed, and it is not named `_worker.js` at the repository root.

`/api/travel/suggest` asks Photon for address suggestions, and those requests are rate limited. `/api/travel` asks OSRM for the driving route. The studio origin comes from the worker environment, not from this file. Media is served from KV through a private worker. The media key is set at build time and is not in this repository.
