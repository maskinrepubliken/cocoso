# Hemma i Tranemo – genomförandet

Vad som faktiskt byggdes när designmålet (`mal-hemma-i-tranemo.html`)
togs in i koden, oktober 2026, och var besluten bor. Läs det här innan
du rör utseendet; målsidan säger *vart*, det här säger *hur*.

## Var saker bor

| Vad | Fil |
| --- | --- |
| Material och årstider (CSS-variabler) | `imports/ui/utils/globalStylesManager.ts` |
| Årstid från datum, `?season=` som förhandsvisning | `imports/api/_utils/season.ts`, `serverRenderer.js`, `WrapperHybrid.tsx` |
| Header, hero, ortkort, stämplar, sidfot, 3D-ikoner, chips | `client/main.css` (sektioner märkta `=== … ===`) |
| Kärnkomponenter | `imports/ui/core/*` |
| Ortens färgvärld | `imports/ui/utils/locationPalette.ts` |
| Stämpel, orttag, 3D-ikon | `imports/ui/generic/Stamp.tsx`, `PlaceTag.tsx`, `ThreeDIcon.tsx` |
| Evenemangskort, anslagstavla, veckan | `imports/ui/listing/SexyThumb.tsx`, `RecurringOverview.tsx` |
| Startsidans välkomstband | `imports/ui/pages/locations/HomeHero.tsx` |
| Föreningskort, kortrutnät | `imports/ui/listing/GroupCard.tsx`, `.card-grid` i `client/main.css` |
| Kalendern (färger, listvy, toolbar) | `imports/ui/pages/calendar/CalendarView.tsx`, `CalendarHandler.tsx`, sektionen `=== Calendar ===` i `client/main.css` |
| Kontosidornas ark | `imports/ui/pages/auth/AuthPanel.tsx` |
| Adminpanelens sidomeny | `imports/ui/pages/admin/AdminMenu.tsx`, `AdminContainer.tsx` |
| Favicon, delningsbild, sidhuvudets meta | `public/icons/`, `public/images/og-default.jpg`, `imports/ui/layout/HelmetHybrid.tsx`, `PageHeading.tsx`, `TablyCentered.tsx` |

## Variabler

Temats nyans-skala (`--cocoso-colors-theme-50 … 900`) finns kvar och
räknas som förut från adminpanelens nyans/mättnad. Sajten står på
nyans 85/45 och accent 118/48, så att `theme-700` blir kommungrönt.
Utöver skalan finns fasta material i samma `:root`:

- `--cocoso-papper` öarna, `--cocoso-mylla` text, `--cocoso-mylla-soft`
  sekundär text, `--cocoso-linje` kanter
- `--cocoso-tegel` (+ `-600`, `-100`) varm accent för det som är nära i
  tid: etiketter i paneler, nålen på lappen, datumetikettens månad,
  dagens veckokort. `--cocoso-lingon` bara för fel och räknare.
- `--cocoso-skugga`, `--cocoso-skugga-kort`, `--cocoso-skugga-meny`
- `--cocoso-radius-kort` 12, `--cocoso-radius-falt` 10, `--cocoso-radius-meny` 14
- `--cocoso-font-display` Fraunces, `--cocoso-font-ui` Raleway. Brödtext
  följer temats `body.fontFamily`.

### Årstid

`getSeason(date)` ger `var | sommar | host | vinter` efter månad
(mars–maj, juni–augusti, september–november, december–februari).
Servern räknar per request och bakar in årstidens färger i `:root`;
klienten räknar om från sin egen klocka vid boot. `?season=vinter`
på vilken URL som helst visar en annan årstid, för granskning.
`data-season` ligger på wrappern och på `<html>`.

Varje årstid har en egen färgvärld (`SEASON_COLORS` i
`globalStylesManager.ts`): vår med ljusgrönt och blom, sommar med
solblekt äng, sol och sjö, höst med björkguld och rönn, vinter med frost
och lingon. Variablerna: `--cocoso-season-golv` (sidans bakgrund via
temats `body.backgroundColor`), `--cocoso-season-vav` (vävens linjer,
blandad till 3–7 %), `--cocoso-linje`, `--cocoso-season-glod-a/b` (hero),
`--cocoso-season-tavla` (Idag-rutan) och `--cocoso-season-accent`.
Temats ljusa toner (`theme-50`–`400`) tar årstidens nyans; de mörka
(`500`–`900`) är kommungrönt som lutar lite med årstiden (oliv på
hösten, gran på vintern). Accenterna klarar 4.5:1 mot papper och sitt
golv, och `500` bär vit text.
Klustret av 3D-ikoner i hero byts per årstid i `HomeHero.tsx`.

## Avsteg från målsidan, och varför

- **Brödtext stannar i Arial/Helvetica.** Målsidan antydde Raleway för
  mer, men de långa texterna läser bättre i en neutral grotesk och
  tranemo.se gör likadant.
- **Veckans dagfärger följer årstiden.** Jordfärgerna (sand, lera, ockra…)
  är höstens; vår, sommar och vinter har egna sju toner
  (`--cocoso-season-dag-0…6`, söndag först).
- **Kalendern** tar händelsefärgerna från orternas färgvärldar
  (`--ev-ink`/`--ev-tint` per händelse). Veckovisa aktiviteter ritas
  konturerade med ett upprepningsmärke, engångshändelser fyllda. På
  smal skärm öppnas kalendern som lista; månadsrutnätet visar varje
  händelse som en färgad stapel. Dag- och veckovyn börjar klockan sju.
- **Föreningar** ritas som papperskort i ett rutnät (`GroupCard`,
  `.card-grid`), inte längre som cirklar: namnen var svårlästa ovanpå
  bild och cirklarna överlappade på mobil. Ortsidan använder samma
  rutnät för evenemang och platser.
- **Platshållarbilder** (`PlaceholderImage`) kan ta en palett; platskort
  utan foto använder ortens färgvärld (`worldShapeColors`).
- **Kontosidorna** (logga in, registrera, glömt/återställ lösenord) är ett
  pappersark mitt på sidan (`AuthPanel`) i stället för en modal över en
  tom sida.
- **Favicon och delningsbild.** Ikonerna i `public/icons` (SVG plus
  PNG renderade från den) används när inställningarna inte pekar på
  en CDN (`iconsBaseUrl`). Delningsbilden är ritad en gång; vill ni
  byta den, rendera om `public/images/og-default.jpg` (1200×630).
- **Kärnkomponenternas kortprops** (`mb`, `maxW` …) strippas innan de
  sprids på DOM-element (`omitStyleProps`), så de aldrig blir attribut
  och aldrig skiljer sig mellan server och klient.
- **SSR och språk.** i18next-klonen per request initieras med
  `initImmediate: false`, annars byter den språk först i nästa tick och
  sidor utan asynkron loader (login, 404) renderades på engelska och
  föll i hydreringen.
- **Orternas färgvärld** bestäms av ordningen admin gett orterna
  (`worldForIndex`), om inte orten fått ett `colorKey` i adminpanelen
  (fältet "Färg" på orten; `worldForPlace` i `locationPalette.ts`).
- **Antalet arrangörer** i hero räknas med `getOrganizerCount` på
  klienten efter hydrering, så serverns HTML saknar meningen. Det är
  avsiktligt för att slippa en mismatch.
- **Adminsidorna** har sidomenyn och panelerna på papper med sajtens
  tokens (grönt för vald sida, Raleway, Fraunces i rubriker), men
  sidornas egna formulär är i stort sett orörda.
- **Mörkt läge** finns inte i appen; målsidans mörka palett gäller bara
  dokumentet.

## Regler att hålla

- Sidans mått är ett: innehållet är högst `--cocoso-page` (1180 px)
  brett och håller `--cocoso-gutter` (24 px, 16 på mobil) från kanten.
  Lägg varje block i `.page-wrap`; hero, anslagstavla, listor, ortsida,
  kalender och sidfot gör det. Rader som ska svepas i kant drar ut sig
  med `margin: 0 calc(-1 * var(--cocoso-gutter))`.
- Sidfoten står alltid i botten: `.wrapper` är en flex-kolumn med
  `min-height: 100vh` och `<main>` växer.

- Lägg innehåll på papper mot årstidens golv. Inga linjer för att skilja
  ytor åt.
- Kommungrönt (`theme-700`) för exakt en sak per vy: det som är valt.
- Alla knappar är piller (`Button`). `colorScheme="tegel"` för högst en
  handling per sida.
- Rubriker i Fraunces via `Heading` eller `var(--cocoso-font-display)`
  med `font-variation-settings: "SOFT" 60`, aldrig under 17 px.
- 3D-ikoner (`ThreeDIcon`) aldrig under 30 px, högst ett kluster per
  sida och en ikon per rubrik. Streckikoner i knappar och menyer.
- Rörelse: kort tonar in (`card-in`), hero-ikoner svävar, hover lyfter
  2–3 px. Allt stängs av vid `prefers-reduced-motion`.

## Gjort från listan

- Kategorichips för evenemang: `category.key` på aktiviteten, slagen i
  `imports/ui/pages/activities/eventKinds.ts` med varsin 3D-ikon, chips
  under rubriken på `/activities` (`?kind=`), chip på kortet.
- Årstid kan låsas under Inställningar → Info (`settings.season`);
  `?season=` vinner fortfarande.
- Kalenderns dagvy är egen (`DayView.tsx`), rader på papper.
- Dalstorp och Länghem är orter (`scripts/seed/tranemo-orter.mongosh.js`).
- Användarvillkoren är kommunens egna, i tre språk
  (`pages.terms` i `help.yml`).
- Arrangörer har hjärtat som ikon.

## Att göra härnäst

1. Adminpanelens formulär (medlemmar, e-post, menyordning) sitter på
   papper via `Boxling` men har kvar sin gamla struktur; en genomgång
   med samma rubriker och fältavstånd som resten av sajten.
2. Veckovyn i kalendern är fortfarande react-big-calendars tidsrutnät;
   dagvyn visar hur en egen vy kan se ut.
3. Bilder till Dalstorp och Länghem (ortsidorna har bara färgvärld).
