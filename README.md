# Dev Interview

## Meeting room booking API

The core implementation is a Laravel HTTP API backed by SQLite and run in Docker. The earlier TypeScript implementation is preserved in `backup/typescript/`.

Run the local testing app:

```bash
docker compose up --build
```

Requires Docker with Compose. The API listens on `http://localhost:3000`; its SQLite data persists in the `app-data` Docker volume. The container includes Composer development dependencies and PHPUnit. Run the suite with:

```bash
docker exec -it interview-app-1 php artisan test
```

Tests use the in-memory SQLite database configured in `phpunit.xml`, so they do not modify the persistent app database.

The database schema is created by a single migration. To add the example rooms and bookings, run:

```bash
docker compose exec app php artisan db:seed
```

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET` | `/rooms` | List rooms |
| `GET` | `/bookings?roomId=room-a` | List active bookings, optionally for a room |
| `POST` | `/bookings` | Create a confirmed booking |

`POST /bookings` requires an `Idempotency-Key` header and a JSON body with `roomId`, `requesterId`, `startUtc`, and `endUtc`. `startUtc` and `endUtc` are ISO UTC timestamps. Overlapping active bookings return `409` with `ROOM_TIME_CONFLICT`; back-to-back intervals are allowed.

Room records expose an auto-incrementing numeric `id` and their stable `slug` (for example, `room-a`). Users also have integer IDs and unique slugs. Booking requests use room and user slugs as `roomId` and `requesterId`; booking responses return the integer foreign keys in those fields and include `roomSlug` and `requesterSlug`. Booking IDs are auto-incrementing integers.

A way to interview developer candidates with AI-assisted design and implementation, while keeping a full log of every question and answer. You use the log to talk through the candidate's reasoning in person afterwards.

## Before you start

# install skills
```bash 
 npx skills@latest add mattpocock/skills

```

- The Copilot CLI skills `grill-with-docs`, `implement` and `code-review` must be installed.
- `EXERCISE.md` contains a public example: a meeting-room booking service with asynchronous behavior. The default stack is PHP/Laravel with PHPUnit, but the candidate may switch.
- The example and its topic list are public. Adapt or replace them if your interview requires an undisclosed exercise.

## Run a session

Use the `interview-log` skill (in `.github/skills/`) throughout. It tells the assistant to log every question, answer, implementation step and review finding.

1. **Scaffold.** Run `./new-session.sh`. It creates the next numbered session and prints its folder without collecting a name.
2. **Grill.** Start `/grill-with-docs`. The candidate answers each numbered question. Each round, append the questions, the assistant's recommended answers and the candidate's answers to the session's `LOG.md`.
3. **Capture the model.** As terms get settled, they go into the session's `GLOSSARY.md`. Hard-to-reverse, surprising trade-offs become ADRs.
4. **Implement.** Once the design is agreed, run `/implement` on the agreed slice only. It works test-first.
5. **Review.** `/implement` finishes with `code-review`. Note the findings in the log.

## For the candidate: how to start

You will design and build a small service together with an AI assistant. The interviewer will give you the exercise brief and has already created your session folder.

1. Open a terminal in this repo and start the Copilot CLI (`copilot`).
2. Type `/grill-with-docs` and say you are ready to begin the interview. The assistant then asks you numbered questions about the design, each with a recommended answer.
3. Answer each question in your own words. You may accept the recommendation ("yes") or disagree. Say why when you disagree, because your reasoning is what gets discussed afterwards.
4. Don't answer by pasting the recommendation without reading it. A bare "yes" is logged exactly as "yes".
5. When the assistant says the design is settled, confirm or correct its summary. Then type `/implement` to build the agreed slice test-first. Read the tests and code it produces, and say so if you want something changed.
6. Everything you say is recorded in your session's `LOG.md`. You can ask the assistant at any time what has been logged.

Tips: ask for clarification when a question is unclear, think aloud, and tell the assistant when you would choose another language or tool.

## Where things live

Each candidate gets their own folder, so one candidate's decisions never leak into another's:

```
sessions/candidate-NN/
  LOG.md         every question and answer, in order
  GLOSSARY.md    terms the candidate settled
  docs/adr/      decision records
```

Session folders and the legacy `names.local.md` file are gitignored. The script does not collect names or create a name mapping.

**Privacy:** Verbatim answers, code, glossary entries and ADRs can still contain personal or confidential information. Tell candidates what will be recorded and which AI services will receive it; follow your organization's consent, access, retention and deletion policies. Keep session data private, review it before sharing, and never force-add it to Git. Gitignore does not protect previously committed files or Git history.

## Log format

Append one block per question, grouped by round:

```
## Round N – <topic>
**Q<n> <title>** – question
- Recommended: …
- Candidate answer (verbatim): …
- Outcome: accepted | modified | rejected | unanswered
- Interviewer notes: …
```

Every question is logged in full, even when the candidate accepts all recommendations. A "yes to all" reply is repeated verbatim in each block, and Outcome records what it meant. The final design summary and the candidate's confirmation, plus the full text of glossary terms and ADRs, are logged too.

Record candidate answers word for word, even when they are vague or wrong. Put your own comments only under "Interviewer notes". Writing the log as you go means nothing is lost if the session stops early.

## After the interview

Open `LOG.md` next to the candidate's code. Compare each "Recommended" answer with what they actually said, and ask them to explain where they differed and why. Don't commit session data or `names.local.md`, and don't put candidate names in `LOG.md` or in commit messages.

---

# Nederlandse vertaling

# Dev Interview (NL)

Een manier om ontwikkelaarskandidaten te interviewen met AI-ondersteund ontwerp en implementatie, terwijl alle vragen en antwoorden volledig worden gelogd. Je gebruikt het logboek om achteraf persoonlijk het redeneren van de kandidaat te bespreken.

## Voordat je begint

- De Copilot CLI-skills `grill-with-docs`, `implement` en `code-review` moeten geïnstalleerd zijn.
- `EXERCISE.md` bevat een openbaar voorbeeld: een vergaderruimteboekingsservice met asynchroon gedrag. De standaardstack is PHP/Laravel met PHPUnit, maar de kandidaat mag wisselen.
- Het voorbeeld en de onderwerpenlijst zijn openbaar. Pas ze aan of vervang ze als je interview een niet-openbare opdracht vereist.

## Een sessie uitvoeren

Gebruik de `interview-log`-skill (in `.github/skills/`) gedurende de hele sessie. Deze instrueert de assistent om elke vraag, elk antwoord, elke implementatiestap en elke review-bevinding te loggen.

1. **Opzetten.** Voer `./new-session.sh` uit. Dit maakt de volgende genummerde sessie aan en toont de map, zonder een naam te verzamelen.
2. **Grill.** Start `/grill-with-docs`. De kandidaat beantwoordt elke genummerde vraag. Voeg elke ronde de vragen, de aanbevolen antwoorden van de assistent en de antwoorden van de kandidaat toe aan het `LOG.md` van de sessie.
3. **Het model vastleggen.** Zodra termen vaststaan, gaan ze in het `GLOSSARY.md` van de sessie. Moeilijk terug te draaien, verrassende afwegingen worden ADR's.
4. **Implementeren.** Zodra het ontwerp is afgesproken, voer je `/implement` uit op alleen het afgesproken deel. Dit werkt test-first.
5. **Review.** `/implement` eindigt met `code-review`. Noteer de bevindingen in het logboek.

## Voor de kandidaat: zo begin je

Je ontwerpt en bouwt samen met een AI-assistent een kleine service. De interviewer geeft je de opdracht en heeft je sessiemap al aangemaakt.

1. Open een terminal in deze repo en start de Copilot CLI (`copilot`).
2. Typ `/grill-with-docs` en zeg dat je klaar bent om het interview te beginnen. De assistent stelt je dan genummerde vragen over het ontwerp, elk met een aanbevolen antwoord.
3. Beantwoord elke vraag in je eigen woorden. Je mag de aanbeveling overnemen ("ja") of het er niet mee eens zijn. Leg uit waarom als je het oneens bent, want jouw redenering wordt achteraf besproken.
4. Beantwoord niet door de aanbeveling te plakken zonder die te lezen. Een kaal "ja" wordt precies zo gelogd als "ja".
5. Wanneer de assistent zegt dat het ontwerp vaststaat, bevestig of corrigeer dan de samenvatting. Typ vervolgens `/implement` om het afgesproken deel test-first te bouwen. Lees de tests en code die het oplevert en zeg het als je iets anders wilt.
6. Alles wat je zegt wordt vastgelegd in het `LOG.md` van je sessie. Je kunt de assistent op elk moment vragen wat er is gelogd.

Tips: vraag om uitleg als een vraag onduidelijk is, denk hardop mee en zeg het tegen de assistent als je een andere taal of tool zou kiezen.

## Waar dingen staan

Elke kandidaat krijgt een eigen map, zodat de beslissingen van de ene kandidaat nooit bij een andere terechtkomen:

```
sessions/candidate-NN/
  LOG.md         elke vraag en elk antwoord, op volgorde
  GLOSSARY.md    termen die de kandidaat heeft vastgesteld
  docs/adr/      beslissingsdocumenten
```

Sessiemappen en het oude bestand `names.local.md` staan in .gitignore. Het script verzamelt geen namen en maakt geen namenlijst aan.

**Privacy:** Letterlijke antwoorden, code, glossarytermen en ADR's kunnen nog steeds persoonsgegevens of vertrouwelijke informatie bevatten. Vertel kandidaten wat wordt vastgelegd en welke AI-diensten dit ontvangen; volg het beleid van je organisatie voor toestemming, toegang, bewaartermijnen en verwijdering. Houd sessiegegevens privé, controleer ze voordat je ze deelt en voeg ze nooit geforceerd toe aan Git. Gitignore beschermt geen eerder gecommitte bestanden of Git-geschiedenis.

## Logformaat

Voeg per vraag één blok toe, gegroepeerd per ronde:

```
## Round N – <onderwerp>
**Q<n> <titel>** – vraag
- Recommended: …
- Candidate answer (verbatim): …
- Outcome: accepted | modified | rejected | unanswered
- Interviewer notes: …
```

Elke vraag wordt volledig gelogd, ook als de kandidaat alle aanbevelingen accepteert. Een antwoord als "ja op alles" wordt woordelijk herhaald in elk blok, en Outcome legt vast wat dat betekende. De uiteindelijke ontwerpsamenvatting en de bevestiging van de kandidaat, plus de volledige tekst van glossarytermen en ADR's, worden ook gelogd.

Leg antwoorden van de kandidaat woordelijk vast, ook als ze vaag of fout zijn. Zet je eigen opmerkingen alleen onder "Interviewer notes". Door het logboek tijdens de sessie bij te houden gaat niets verloren als de sessie vroegtijdig stopt. (De veldnamen in het logformaat blijven in het Engels, zodat logs consistent blijven.)

## Na het interview

Open `LOG.md` naast de code van de kandidaat. Vergelijk elk "Recommended"-antwoord met wat de kandidaat daadwerkelijk zei, en vraag uit te leggen waar en waarom het verschilde. Commit geen sessiegegevens of `names.local.md`, en zet geen kandidaatnamen in `LOG.md` of in commitberichten.
