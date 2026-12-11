# Slowdrop: Linear Vesting Payouts on Cardano (Frontend)

An organizer locks ADA or a native token for many recipients. The funds unlock gradually over time and recipients claim whatever has unlocked.
This build is frontend only. Chain actions are simulated behind one service file so real Cardano transactions can be added later without changing any screen.

## Who it's for
- **Organizers** (teams, DAOs, companies) who pay out rewards, salaries or grants over time.
- **Recipients** who want to watch their share unlock live and claim it.
- **Your teammate**, who will later swap the simulated chain actions for real transactions.

## Core features and experience
- **Home / Connect wallet** (matches screenshot 1): a large glowing Cardano logo that pulses slowly, 6 token coins linked to it by flowing light streams and drifting back and forth, the headline "Slow, steady payouts on Cardano", a tagline, Lace / Eternl / Vespr wallet buttons with a "Detected / Install" label, and the line "Running on the Cardano preprod test network". The header shows "Not connected · Preprod".
- **Create campaign** (screenshot 2): campaign name, schedule (Linear, or Linear plus cliff with an extra cliff date), asset (ADA or a native token), start and end dates, and recipients (address + amount, with add/remove rows or Upload CSV). Each recipient's share is shown as a %. A side panel shows three checks: "Schedule is valid", "Fully funded" and "No leftover funds". The "Lock N ₳" button works only when all three pass.
- **Receive** (screenshot 3): campaign name, organizer and end date, a "Live" badge, and a large unlocked counter that updates every second with 3 decimals. Below it are a progress bar, Total / Claimed / Claimable now, and a "Claim N ₳" button. A side panel describes the schedule.
- **Manage** (screenshot 4): "Your campaigns" lists each campaign with its recipient count, locked amount, % unlocked bar and a "Cancel · recover N ₳" button (with a confirmation step). A "New campaign" button is at the top. A Summary panel shows locked in contracts, unlocked so far and recoverable by you.
- **Header**: Slowdrop logo, Create / Receive / Manage tabs, and a wallet pill showing the short address, balance and a green dot. Clicking the pill opens a glass dropdown with Disconnect wallet, Log out and Account settings. It closes on an outside click or Escape. There is also a light/dark toggle, which is remembered.
- **Account settings** (a different layout from the other pages): a left sidebar with Profile, Connected accounts and Preferences, and a wide right panel.
  - **Profile:** the short wallet address with a copy button, the Preprod tag and a display name (saved in this browser).
  - **Connected accounts:** email account sign-in, and a Google row with "Connect Google" or "Connected as name@gmail.com · Disconnect". If that sign-in isn't configured, it shows "Not configured" and stays disabled.
  - **Preferences:** a light/dark toggle and a reduce-motion toggle.
  - **Danger area:** Disconnect wallet and Log out.
- **Optional account layer**: email + password and Google sign-in, used to save the profile and campaign names. If no sign-in keys are set, all sign-in controls are hidden or disabled, and the app works fully with the wallet only. Every chain action always needs the wallet.

## User flow
1. Open the app and pick Lace, Eternl or Vespr. A simulated wallet connects with a demo Preprod address and balance, then the app opens on Receive.
2. **Organizer:** go to Create, fill in the details and recipients (or upload a CSV), wait for the checks to pass, then Lock. The campaign appears in Manage, where it can be cancelled to recover the funds that haven't unlocked yet.
3. **Recipient:** go to Receive, watch the counter rise and press Claim. Claimed goes up and Claimable resets to 0, then keeps rising.
4. Use the profile menu to disconnect the wallet (returns to Home and keeps any sign-in), log out (ends the sign-in and disconnects the wallet) or open Account settings.

## UI/UX feel
- A cobalt Cardano look with glass cards (14px blur, glowing edge), soft blue glow coming from the top-right and bottom-left, Space Grotesk headings and Inter body text, using your exact dark and light colours.
- 7 faint Cardano icons drift slowly behind every page and stay fixed while scrolling.
- Page content pops in when the app first loads and on every tab change: a fade, a 16px rise and a slight scale-up, with cards following one another. The header doesn't animate.
- **Cards and panels:** on hover they slowly zoom to 1.05 and their glow brightens. They grow over 2s and return over 1s. Hovering a button inside a card doesn't make the card jump.
- **Buttons:** quick 200ms feedback, as in your spec:
  - Main buttons get a lift and a light sweep.
  - Outline buttons get a blue border and fill.
  - Tabs get a blue pill, stronger on the active tab.
  - Wallet buttons lift and glow.
  - Every button also has pressed, keyboard focus and disabled states.
- Hover effects only apply on devices with a mouse. Turning on reduced motion (the system setting or the in-app toggle) switches off the movement and keeps only colour changes.

## Implementation phases
- **Phase 1 (MVP, built now):** all screens above, the header and profile menu, Account settings, the theme and reduce-motion toggles, the background and Home animations, every hover/press/focus state, and simulated wallet and chain actions with realistic demo campaigns (ADA and one demo token). It also includes CSV upload and the checks before locking, the optional email/Google sign-in (hidden when not configured), `.env.example`, and a "Run the frontend" section in the README.
- **Phase 2:** your teammate replaces the simulated actions with real transactions on Preprod and real wallet connection, using your provider key.
- **Phase 3:** a mainnet switch, a claim history per recipient, and notifications when funds unlock.

## Assumptions
- Your four screenshots set the layouts. Light mode uses the same layouts with your light colours.
- The wallet is fully simulated, as you chose. With mocks on, all three wallet buttons connect a demo address and balance (e.g. 1,240 ₳), and "Detected / Install" labels are shown for the look. Lock, Claim and Cancel succeed after a short simulated wait and show a confirmation message.
- Demo data and anything you create are saved in this browser, so they survive a page refresh.
- **Linear plus cliff:** nothing unlocks before the cliff date. After it, funds unlock steadily from the start date to the end date, so the amount that has built up since the start becomes available at once on the cliff date. **Linear** uses your exact formula.
- **Native tokens:** the organizer picks from tokens in the simulated wallet. Amounts show with the token's ticker instead of ₳.
- **"No leftover funds":** the recipient amounts must add up exactly to the amount being locked.
- **Cancel and recover:** the organizer gets back everything that hasn't unlocked yet. Recipients keep what has already unlocked, which is the "recover 159 ₳" shown in your screenshot.
- **CSV format:** one `address,amount` line per recipient. Rows with a bad address or amount are flagged and left out.
- **Sign-in without a backend:** email + password needs a hosted sign-in service, set up with one public key in the environment. Google connect uses `VITE_GOOGLE_CLIENT_ID`. Neither stores any secrets in the code, and both are hidden or disabled when their key isn't set.
- The two hover speeds you gave (2s and 1s) are used as 2s on the way in and 1s on the way out.
- **Repo folder:** everything goes in `frontend/`, with no git commands run. The README says `npm install` and `npm run dev`, as you asked.
- `.env.example` contains `VITE_CARDANO_NETWORK=preprod`, `VITE_PROVIDER_KEY=`, `VITE_USE_MOCKS=true`, `VITE_GOOGLE_CLIENT_ID=` and the public sign-in key.
