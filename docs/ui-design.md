# Interface design

The redesign changes pages, shared interface components and styles only. APIs, data, pricing, conversation logic, storage and shared types are unchanged.

## Where things are

| File | Role |
|---|---|
| `web/app/globals.css` | Design tokens (colours, font, shadows, motion). Screens use the names, never raw colours |
| `web/lib/ui/kit.tsx` | Buttons, fields, badges, notices, loading / empty / error states, sections, timeline |
| `web/lib/ui/Nav.tsx` | Navigation: folding side rail (desktop), top links (tablet), one menu button (phone) |
| `web/lib/ui/VoiceOrb.tsx` | State of the spoken report |

## Rules

- Status always has a word, never colour alone.
- Indigo `#4F46E5` is the only action colour. Emerald, amber and red always carry a status or a subject, never decoration. Text on a soft surface uses the darker `-ink` shade, to meet WCAG AA contrast.
- Secondary text is `#64748B` on white cards and slightly darker on the page background and tinted surfaces, where `#64748B` falls below WCAG AA.
- `IconTile` gives each subject its colour: Lundi amber, Interventions indigo, Technicien violet, Documents emerald.
- The only gradients are the assistant's indigo-to-violet sphere and its pale halo.
- The listening animation appears only after the browser reports that the microphone has started (`onstart`).
- Screens display amounts and counts from the API. They never calculate an amount.
- A failed request shows the error and a retry button, never substitute data.
- Motion marks a change of state and is switched off when the device asks for reduced motion.

## Credits

These 21st.dev components were used as **design references only**. Their source was not copied: the registry requires an account, and some entries have no licence. Everything in this repository is our own implementation.

| Reference | Author | Used for |
|---|---|---|
| Rail Panel Sidebar | dhxwhy | Side navigation that folds to icons |
| Data Grid Table | sean0205 | Interventions table |
| Timeline | robertlib | Evidence and history |
| Voice Orb, AI Voice Input | aadixc0de, kokonutd | Voice states |
| Card Frame Table (v-table-3) | cnippet-dev | Document queue |
| Stats cards with links | ephraimduncan | Lundi figures |
| Fernly project dashboard | codeandchill | Spacing and hierarchy |

Packages added: Tailwind CSS (MIT), Lucide icons (ISC), Geist font through Fontsource (OFL-1.1).
